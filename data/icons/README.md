# Icônes découpées

Les planches `data/source/icones1.jpg` et `icones2.jpg` ont été découpées en
**52 icônes PNG 256×256 avec fond transparent**, numérotées dans l'ordre de
lecture (de gauche à droite, de haut en bas) :

- `public/icons/icon-01.png` à `icon-27.png` : planche 1
- `public/icons/icon-28.png` à `icon-52.png` : planche 2

Trois cases de la planche 1 sont vides : ligne 1 colonne 6, et ligne 5
colonnes 5 et 6.

## Repérer les icônes

- Planche de contrôle numérotée : `data/icons/_preview.png`
- Correspondance numéro / position d'origine : `data/icons/_manifest.csv`

## Renommer

Remplacer `icon-NN.png` par l'identifiant de la ressource correspondante, par
exemple `steel.png`, `crops.png`, `nuclear_fuel.png`. Les identifiants valides
sont dans `src/data/resources.json` (champ `id`).

## Régénérer

```bash
python3 scripts/slice-icons.py
```

Le script utilise Pillow et numpy. Il supprime le fond blanc par remplissage
depuis les bords (les blancs internes à l'icône sont conservés), puis
redimensionne avec un alpha prémultiplié pour éviter les halos.
