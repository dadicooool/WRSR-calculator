#!/usr/bin/env python3
"""Découpe les planches d'icônes WRSR et retire le fond blanc.

Sortie : public/icons/icon-01.png … icon-NN.png (RGBA, 256×256),
plus une planche de contrôle numérotée et un manifeste CSV.

Dépendances : Pillow, numpy.
"""

from __future__ import annotations

import csv
import math
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

SRC_DIR = Path("data/source")
OUT_DIR = Path("public/icons")
REPORT_DIR = Path("data/icons")
SOURCES = ["icones1.jpg", "icones2.jpg"]

BG_THRESHOLD = 242  # blanc / bruit JPEG considéré comme fond
CONTENT_THRESHOLD = 245  # seuil de détection du contenu d'une case
OUTPUT_SIZE = 256
ICON_PADDING = 12


def find_bands(projection: np.ndarray, threshold: float = 0.005) -> list[tuple[int, int]]:
    """Retourne les intervalles [début, fin] où la projection dépasse le seuil."""
    active = projection > threshold
    bands: list[tuple[int, int]] = []
    start: int | None = None
    for index, value in enumerate(active):
        if value and start is None:
            start = index
        elif not value and start is not None:
            bands.append((start, index - 1))
            start = None
    if start is not None:
        bands.append((start, len(active) - 1))
    return bands


def grid_limits(bands: list[tuple[int, int]], total: int) -> list[int]:
    """Transforme les bandes de contenu en limites de cases (milieu des gouttières)."""
    if not bands:
        return [0, total]
    limits = [0]
    for previous, current in zip(bands, bands[1:]):
        limits.append((previous[1] + current[0]) // 2)
    limits.append(total)
    return limits


def flood_background(near_white: np.ndarray, seed: tuple[int, int]) -> np.ndarray:
    """Remplissage 4-connexe du fond blanc depuis un point de départ."""
    height, width = near_white.shape
    background = np.zeros_like(near_white, dtype=bool)
    queue: deque[tuple[int, int]] = deque([seed])
    while queue:
        y, x = queue.pop()
        if y < 0 or y >= height or x < 0 or x >= width:
            continue
        if background[y, x] or not near_white[y, x]:
            continue
        background[y, x] = True
        queue.append((y - 1, x))
        queue.append((y + 1, x))
        queue.append((y, x - 1))
        queue.append((y, x + 1))
    return background


def erode(mask: np.ndarray) -> np.ndarray:
    """Érosion 4-connexe d'un masque booléen."""
    result = mask.copy()
    result[1:, :] &= mask[:-1, :]
    result[:-1, :] &= mask[1:, :]
    result[:, 1:] &= mask[:, :-1]
    result[:, :-1] &= mask[:, 1:]
    return result


def estimated_colors(
    rgb: np.ndarray, foreground: np.ndarray, core: np.ndarray
) -> tuple[np.ndarray, np.ndarray]:
    """Estime la couleur du premier plan et l'alpha des pixels de bord.

    Les pixels du bord sont un mélange icône + blanc. On estime la couleur
    réelle à partir du pixel de cœur le plus proche, puis on retrouve l'alpha
    par projection sur l'axe blanc -> couleur.
    """
    height, width = foreground.shape
    colors = rgb.astype(np.float64).copy()
    alpha = np.ones((height, width), dtype=np.float64)
    alpha[~foreground] = 0.0

    boundary = foreground & ~core
    ys, xs = np.where(boundary)
    core_pixels = np.argwhere(core)
    if len(core_pixels) == 0:
        return colors, alpha

    for y, x in zip(ys.tolist(), xs.tolist()):
        nearest = None
        best = 9.0
        for radius in (1, 2, 3):
            y0, y1 = max(0, y - radius), min(height, y + radius + 1)
            x0, x1 = max(0, x - radius), min(width, x + radius + 1)
            candidates = core_pixels[
                (core_pixels[:, 0] >= y0)
                & (core_pixels[:, 0] < y1)
                & (core_pixels[:, 1] >= x0)
                & (core_pixels[:, 1] < x1)
            ]
            if len(candidates):
                distances = (candidates[:, 0] - y) ** 2 + (candidates[:, 1] - x) ** 2
                nearest = core_pixels[int(np.argmin(distances))]
                break
        if nearest is None:
            continue

        reference = rgb[nearest[0], nearest[1]].astype(np.float64)
        pixel = rgb[y, x].astype(np.float64)
        direction = 255.0 - reference
        denominator = float(np.dot(direction, direction))
        if denominator < 1.0:
            colors[y, x] = pixel
            alpha[y, x] = 1.0
            continue

        value = float(np.dot(255.0 - pixel, direction) / denominator)
        value = min(1.0, max(0.0, value))
        alpha[y, x] = value
        colors[y, x] = reference

    return colors, alpha


def cut_icon(cell: Image.Image) -> tuple[Image.Image | None, tuple[int, int, int, int]]:
    """Détoure une case et renvoie l'icône RGBA, ou None si la case est vide."""
    rgb = np.asarray(cell.convert("RGB"))
    content = (
        (rgb[:, :, 0] < CONTENT_THRESHOLD)
        | (rgb[:, :, 1] < CONTENT_THRESHOLD)
        | (rgb[:, :, 2] < CONTENT_THRESHOLD)
    )
    if int(content.sum()) < 150:
        return None, (0, 0, 0, 0)

    # Marge blanche pour garantir un fond connexe autour de l'icône.
    padded = ImageOps.expand(cell.convert("RGB"), border=4, fill=(255, 255, 255))
    array = np.asarray(padded).astype(np.int16)
    near_white = np.min(array, axis=2) >= BG_THRESHOLD
    background = flood_background(near_white, (0, 0))
    foreground = ~background

    core = erode(foreground)
    if not core.any():
        core = foreground
    colors, alpha = estimated_colors(np.asarray(padded), foreground, core)

    rgba = np.zeros((*foreground.shape, 4), dtype=np.uint8)
    rgba[:, :, :3] = np.clip(colors, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)

    # Détoure sur la zone réellement visible, puis ajoute une petite marge.
    visible = rgba[:, :, 3] > 8
    ys, xs = np.where(visible)
    if len(xs) == 0:
        return None, (0, 0, 0, 0)
    left, right = int(xs.min()), int(xs.max()) + 1
    top, bottom = int(ys.min()), int(ys.max()) + 1
    margin = 3
    left, top = max(0, left - margin), max(0, top - margin)
    right = min(rgba.shape[1], right + margin)
    bottom = min(rgba.shape[0], bottom + margin)
    icon = Image.fromarray(rgba[top:bottom, left:right], mode="RGBA")

    # Normalise sur un carré transparent, sans déformer l'icône.
    side = max(icon.width, icon.height)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.alpha_composite(icon, ((side - icon.width) // 2, (side - icon.height) // 2))
    inner = OUTPUT_SIZE - ICON_PADDING * 2
    # Redimensionnement prémultiplié : évite les halos sombres autour des bords.
    square = square.convert("RGBa").resize(
        (inner, inner), Image.Resampling.LANCZOS
    ).convert("RGBA")
    canvas = Image.new("RGBA", (OUTPUT_SIZE, OUTPUT_SIZE), (0, 0, 0, 0))
    canvas.alpha_composite(square, (ICON_PADDING, ICON_PADDING))
    return canvas, (left, top, right, bottom)


def checkerboard(size: int, square: int = 16) -> Image.Image:
    board = Image.new("RGB", (size, size), (238, 238, 238))
    draw = ImageDraw.Draw(board)
    dark = (220, 220, 220)
    for y in range(0, size, square):
        for x in range(0, size, square):
            if ((x // square) + (y // square)) % 2 == 0:
                draw.rectangle([x, y, x + square - 1, y + square - 1], fill=dark)
    return board


def build_contact_sheet(entries: list[dict], path: Path) -> None:
    columns = 8
    cell_width, cell_height = 170, 196
    icon_box = 132
    rows = math.ceil(len(entries) / columns)
    sheet = Image.new("RGB", (columns * cell_width, rows * cell_height), (250, 250, 250))
    draw = ImageDraw.Draw(sheet)

    font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    try:
        font = ImageFont.truetype(font_path, 20)
    except OSError:
        font = ImageFont.load_default()

    for index, entry in enumerate(entries):
        column, row = index % columns, index // columns
        x0, y0 = column * cell_width, row * cell_height
        icon = Image.open(entry["path"]).convert("RGBA")
        scale = min(icon_box / icon.width, icon_box / icon.height)
        icon = icon.convert("RGBa").resize(
            (max(1, int(icon.width * scale)), max(1, int(icon.height * scale))),
            Image.Resampling.LANCZOS,
        ).convert("RGBA")
        board = checkerboard(icon_box)
        board.paste(icon, ((icon_box - icon.width) // 2, (icon_box - icon.height) // 2), icon)
        sheet.paste(board, (x0 + (cell_width - icon_box) // 2, y0 + 8))
        label = entry["number"]
        box = draw.textbbox((0, 0), label, font=font)
        draw.text(
            (x0 + (cell_width - (box[2] - box[0])) / 2, y0 + 148),
            label,
            fill=(30, 30, 30),
            font=font,
        )
        draw.text(
            (x0 + (cell_width - (box[2] - box[0])) / 2, y0 + 170),
            entry["origin"],
            fill=(120, 120, 120),
            font=ImageFont.load_default(),
        )
    sheet.save(path)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("icon-*.png"):
        old.unlink()

    entries: list[dict] = []
    counter = 0
    for source in SOURCES:
        image = Image.open(SRC_DIR / source).convert("RGB")
        array = np.asarray(image)
        content = (
            (array[:, :, 0] < CONTENT_THRESHOLD)
            | (array[:, :, 1] < CONTENT_THRESHOLD)
            | (array[:, :, 2] < CONTENT_THRESHOLD)
        )
        rows = grid_limits(find_bands(content.mean(axis=1)), image.height)
        columns = grid_limits(find_bands(content.mean(axis=0)), image.width)

        for row in range(len(rows) - 1):
            for column in range(len(columns) - 1):
                cell = image.crop(
                    (columns[column], rows[row], columns[column + 1], rows[row + 1])
                )
                icon, box = cut_icon(cell)
                if icon is None:
                    continue
                counter += 1
                label = f"{counter:02d}"
                path = OUT_DIR / f"icon-{label}.png"
                icon.save(path)
                entries.append(
                    {
                        "number": label,
                        "origin": f"{source[6]}·{row + 1}·{column + 1}",
                        "path": path,
                        "source": source,
                        "row": row + 1,
                        "column": column + 1,
                        "box": box,
                    }
                )

    build_contact_sheet(entries, REPORT_DIR / "_preview.png")

    with (REPORT_DIR / "_manifest.csv").open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle, delimiter=";")
        writer.writerow(["fichier", "planche", "ligne", "colonne", "x0", "y0", "x1", "y1"])
        for entry in entries:
            writer.writerow(
                [
                    f"icon-{entry['number']}.png",
                    entry["source"],
                    entry["row"],
                    entry["column"],
                    *entry["box"],
                ]
            )

    print(f"{len(entries)} icônes écrites dans {OUT_DIR}/")
    print(f"Planche de contrôle : {REPORT_DIR / '_preview.png'}")
    print(f"Manifeste : {REPORT_DIR / '_manifest.csv'}")


if __name__ == "__main__":
    main()
