import type { ResourceOverride } from './types'

/**
 * Mapping from the internal resource keys used by Workers & Resources save
 * files to the ids used in this app. Keys that are not listed here are still
 * parsed and reported, but cannot be applied to a resource.
 */
export const SAVE_KEY_TO_RESOURCE: Readonly<Record<string, string>> = {
  steel: 'steel',
  aluminium: 'aluminium',
  eletronics: 'electronics',
  ecomponents: 'electro_components',
  mcomponents: 'mechanical_components',
  prefabpanels: 'prefab_panels',
  bricks: 'bricks',
  wood: 'wood',
  boards: 'boards',
  gravel: 'gravel',
  rawgravel: 'quarried_stone',
  plants: 'crops',
  oil: 'oil',
  chemicals: 'chemicals',
  bitumen: 'bitumen',
  cement: 'cement',
  concrete: 'concrete',
  asphalt: 'asphalt',
  plastics: 'plastics',
  explosives: 'explosives',
  fertiliser: 'fertilizer',
  fertiliser_liquid: 'liquid_fertilizer',
  water: 'water',
  usagewater: 'sewage',
  food: 'food',
  meat: 'meat',
  livestock: 'livestock',
  clothes: 'clothes',
  fabric: 'fabric',
  alcohol: 'alcohol',
  fuel: 'fuel',
  kerosene: 'kerosene',
  udmh: 'udmh',
  n2o4: 'nto',
  lox: 'liquid_oxygen',
  alumina: 'aluminium_oxide',
  uranium: 'uranium_ore',
  yellowcake: 'uranium_oxide',
  uf6: 'uf6',
  nuclearfuel: 'nuclear_fuel',
  coal: 'coal',
  rawcoal: 'coal_ore',
  iron: 'iron',
  rawiron: 'iron_ore',
  bauxite: 'bauxite',
  rawbauxite: 'raw_bauxite',
  waste_gravel: 'rubble',
  waste_steel: 'metal_scrap',
  waste_aluminium: 'aluminium_scrap',
  waste_plastic: 'plastic_waste',
  waste_bio: 'organic_waste',
  waste_burnable: 'combustible_waste',
  waste_toxic: 'hazardous_waste',
  waste_other: 'other_waste',
  waste_ash: 'ashes',
}

/** Resource keys that exist in the save but are handled outside the material model. */
export const SAVE_KEYS_OUTSIDE_MODEL = ['eletric', 'heat', 'vehicles', 'trains'] as const

export interface SavePriceRow {
  key: string
  resourceId: string | null
  buyRub: number | null
  buyUsd: number | null
  sellRub: number | null
  sellUsd: number | null
}

export interface ParsedSavePrices {
  /** Last record index found in the file (`$STAT_RECORD`). */
  recordIndex: number | null
  day: number | null
  year: number | null
  prices: SavePriceRow[]
}

export interface SaveImportResult {
  parsed: ParsedSavePrices
  matched: SavePriceRow[]
  unmatched: SavePriceRow[]
  overrides: Record<string, ResourceOverride>
}

type PriceMap = Map<string, number>

function parseSection(lines: string[], name: string): PriceMap {
  const prices: PriceMap = new Map()
  const start = lines.findIndex((line) => line.trim() === name)
  if (start === -1) return prices

  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index].trim()
    if (line.startsWith('$')) break
    if (!line || line.startsWith('-') || line.startsWith('=')) continue
    const [key, rawValue] = line.split(/\s+/)
    if (!key || rawValue == null) continue
    const value = Number(rawValue)
    if (Number.isFinite(value)) prices.set(key, value)
  }

  return prices
}

function parseDate(lines: string[], name: string): number | null {
  const prefix = `${name} `
  const line = lines.find((entry) => entry.trim().startsWith(prefix))
  if (!line) return null
  const value = Number(line.trim().slice(prefix.length).split(/\s+/)[0])
  return Number.isFinite(value) ? value : null
}

function round(value: number | null): number | null {
  return value == null ? null : Math.round(value * 10000) / 10000
}

/**
 * Read the last `$STAT_RECORD` of a `stats.ini` save file and return the
 * buying and selling prices for every key found.
 *
 * The first numeric column is already the final price; the second column is a
 * multiplier the game has already applied, so it is intentionally ignored.
 */
export function parseStatsIni(text: string): ParsedSavePrices | null {
  if (!text || !text.includes('$STAT_RECORD')) return null

  const lastRecord = text.lastIndexOf('$STAT_RECORD')
  const headerLine = text.slice(lastRecord, text.indexOf('\n', lastRecord))
  const recordMatch = headerLine.match(/\$STAT_RECORD\s+(\d+)/)
  const recordIndex = recordMatch ? Number(recordMatch[1]) : null
  const record = text.slice(lastRecord)
  const lines = record.split(/\r?\n/)

  const buyRub = parseSection(lines, '$Economy_PurchaseCostRUB')
  const buyUsd = parseSection(lines, '$Economy_PurchaseCostUSD')
  const sellRub = parseSection(lines, '$Economy_SellCostRUB')
  const sellUsd = parseSection(lines, '$Economy_SellCostUSD')

  const keys = new Set<string>([
    ...buyRub.keys(),
    ...buyUsd.keys(),
    ...sellRub.keys(),
    ...sellUsd.keys(),
  ])
  if (keys.size === 0) return null

  const prices: SavePriceRow[] = [...keys].map((key) => ({
    key,
    resourceId: SAVE_KEY_TO_RESOURCE[key] ?? null,
    buyRub: round(buyRub.get(key) ?? null),
    buyUsd: round(buyUsd.get(key) ?? null),
    sellRub: round(sellRub.get(key) ?? null),
    sellUsd: round(sellUsd.get(key) ?? null),
  }))

  return {
    recordIndex,
    day: parseDate(lines, '$DATE_DAY'),
    year: parseDate(lines, '$DATE_YEAR'),
    prices,
  }
}

export function savePricesToOverrides(parsed: ParsedSavePrices): SaveImportResult {
  const matched = parsed.prices.filter((row) => row.resourceId != null)
  const unmatched = parsed.prices.filter((row) => row.resourceId == null)
  const overrides: Record<string, ResourceOverride> = {}

  for (const row of matched) {
    if (!row.resourceId) continue
    const patch: ResourceOverride = {}
    if (row.buyRub != null) patch.buyRub = row.buyRub
    if (row.buyUsd != null) patch.buyUsd = row.buyUsd
    if (row.sellRub != null) patch.sellRub = row.sellRub
    if (row.sellUsd != null) patch.sellUsd = row.sellUsd
    if (Object.keys(patch).length > 0) overrides[row.resourceId] = patch
  }

  return { parsed, matched, unmatched, overrides }
}

export function importSavePrices(text: string): SaveImportResult | null {
  const parsed = parseStatsIni(text)
  return parsed ? savePricesToOverrides(parsed) : null
}
