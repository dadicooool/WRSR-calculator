import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const sourceDir = path.join(root, 'data', 'source')
const outDir = path.join(root, 'src', 'data')
const BUY_MULTIPLIER = 1.1

const RESOURCE_DEFS = [
  { csv: 'Acier', id: 'steel', en: 'Steel', category: 'metal' },
  { csv: 'Alcool', id: 'alcohol', en: 'Alcohol', category: 'food' },
  { csv: 'Aluminium', id: 'aluminium', en: 'Aluminium', category: 'metal' },
  { csv: 'Appareils élec.', id: 'electronics', en: 'Electronics', category: 'metal' },
  { csv: 'Autres déchets', id: 'other_waste', en: 'Other waste', category: 'waste' },
  { csv: 'Bauxite', id: 'bauxite', en: 'Bauxite', category: 'metal' },
  { csv: 'Bauxite brute', id: 'raw_bauxite', en: 'Raw bauxite', category: 'metal' },
  { csv: 'Bitume', id: 'bitumen', en: 'Bitumen', category: 'construction' },
  { csv: 'Bois', id: 'wood', en: 'Wood', category: 'construction' },
  { csv: 'Briques', id: 'bricks', en: 'Bricks', category: 'construction' },
  { csv: 'Bétail', id: 'livestock', en: 'Livestock', category: 'food' },
  { csv: 'Carburant', id: 'fuel', en: 'Fuel', category: 'energy' },
  { csv: 'Cendres', id: 'ashes', en: 'Ash', category: 'waste' },
  { csv: 'Charbon', id: 'coal', en: 'Coal', category: 'energy' },
  { csv: 'Ciment', id: 'cement', en: 'Cement', category: 'construction' },
  { csv: 'Composants méca.', id: 'mechanical_components', en: 'Mechanical components', category: 'metal' },
  { csv: 'Composants élec.', id: 'electro_components', en: 'Electrical components', category: 'metal' },
  { csv: 'Cultures', id: 'crops', en: 'Crops', category: 'food' },
  { csv: 'Déchets combustibles', id: 'combustible_waste', en: 'Combustible waste', category: 'waste' },
  { csv: 'Déchets dangereux', id: 'hazardous_waste', en: 'Hazardous waste', category: 'waste' },
  { csv: 'Déchets organiques', id: 'organic_waste', en: 'Organic waste', category: 'waste' },
  { csv: 'Déchets plastiques', id: 'plastic_waste', en: 'Plastic waste', category: 'waste' },
  { csv: 'Eau', id: 'water', en: 'Water', category: 'utility' },
  { csv: 'Eaux usées', id: 'sewage', en: 'Sewage', category: 'utility' },
  { csv: 'Engrais', id: 'fertilizer', en: 'Fertilizer', category: 'chemicals' },
  { csv: 'Engrais liquide', id: 'liquid_fertilizer', en: 'Liquid fertilizer', category: 'chemicals' },
  { csv: 'Explosifs', id: 'explosives', en: 'Explosives', category: 'construction' },
  { csv: 'Fer', id: 'iron', en: 'Iron', category: 'metal' },
  { csv: 'Gravats', id: 'rubble', en: 'Rubble', category: 'construction' },
  { csv: 'Gravier', id: 'gravel', en: 'Gravel', category: 'construction' },
  { csv: 'Kérosène', id: 'kerosene', en: 'Kerosene', category: 'energy' },
  { csv: "Minerai d'uranium", id: 'uranium_ore', en: 'Uranium ore', category: 'nuclear' },
  { csv: 'Minerai de charbon', id: 'coal_ore', en: 'Coal ore', category: 'energy' },
  { csv: 'Minerai de fer', id: 'iron_ore', en: 'Iron ore', category: 'metal' },
  { csv: 'Nourriture', id: 'food', en: 'Food', category: 'food' },
  { csv: 'NTO', id: 'nto', en: 'NTO', category: 'rocket' },
  { csv: "Oxyde d'aluminium", id: 'aluminium_oxide', en: 'Aluminium oxide', category: 'metal' },
  { csv: "Oxyde d'uranium", id: 'uranium_oxide', en: 'Uranium oxide', category: 'nuclear' },
  { csv: 'Oxygène liquide', id: 'liquid_oxygen', en: 'Liquid oxygen', category: 'rocket' },
  { csv: 'Panneaux préfabriqués', id: 'prefab_panels', en: 'Prefab panels', category: 'construction' },
  { csv: 'Pierre', id: 'quarried_stone', en: 'Stone', category: 'construction' },
  { csv: 'Planches', id: 'boards', en: 'Boards', category: 'construction' },
  { csv: 'Plastique', id: 'plastics', en: 'Plastics', category: 'chemicals' },
  { csv: 'Produits chimiques', id: 'chemicals', en: 'Chemicals', category: 'chemicals' },
  { csv: 'Pétrole', id: 'oil', en: 'Oil', category: 'energy' },
  { csv: "Rebuts d'aluminium", id: 'aluminium_scrap', en: 'Aluminium scrap', category: 'metal' },
  { csv: 'Rebuts de métal', id: 'metal_scrap', en: 'Metal scrap', category: 'metal' },
  { csv: 'Tissu', id: 'fabric', en: 'Fabric', category: 'consumer' },
  { csv: 'UDMH', id: 'udmh', en: 'UDMH', category: 'rocket' },
  { csv: 'Viande', id: 'meat', en: 'Meat', category: 'food' },
  { csv: 'Vêtements', id: 'clothes', en: 'Clothes', category: 'consumer' },
]

const EXTRA_RESOURCES = [
  { id: 'concrete', fr: 'Béton', en: 'Concrete', category: 'construction', tradeable: false },
  { id: 'asphalt', fr: 'Asphalte', en: 'Asphalt', category: 'construction', tradeable: false },
  { id: 'uf6', fr: 'UF6', en: 'UF6', category: 'nuclear', tradeable: false },
  { id: 'nuclear_fuel', fr: 'Combustible nucléaire', en: 'Nuclear fuel', category: 'nuclear', tradeable: false },
]

const BUILDING_EN = {
  livestock_farm: 'Livestock farm',
  small_field: 'Small field',
  medium_field: 'Medium field',
  big_field: 'Big field',
  food_factory: 'Food factory',
  distillery: 'Distillery',
  fabric_factory: 'Fabric factory',
  clothing_factory: 'Clothing factory',
  slaughterhouse: 'Slaughterhouse',
  woodcutting_post: 'Woodcutting post',
  sawmill: 'Sawmill',
  gravel_quarry_40: 'Gravel quarry (40 workers)',
  gravel_quarry_100: 'Gravel quarry (100 workers)',
  gravel_plant: 'Gravel processing plant',
  gravel_plant_small: 'Small gravel processing plant',
  cement_plant: 'Cement plant',
  cement_plant_large: 'Large cement plant',
  concrete_plant: 'Concrete plant',
  prefab_factory: 'Prefab panel factory',
  asphalt_plant: 'Asphalt plant',
  brick_factory: 'Brick factory',
  explosives_factory: 'Explosives factory',
  chemical_plant: 'Chemical plant',
  chemical_plant_large: 'Large chemical plant',
  pumpjack: 'Pumpjack',
  oil_refinery: 'Oil refinery',
  plastics_factory: 'Plastics factory',
  coal_mine: 'Coal mine',
  coal_processing: 'Coal processing plant',
  iron_mine: 'Iron mine',
  iron_processing: 'Iron processing plant',
  steel_mill: 'Steel mill',
  mechanical_components_factory: 'Mechanical components factory',
  bauxite_mine: 'Bauxite mine',
  bauxite_processing: 'Bauxite processing plant',
  alumina_plant: 'Alumina plant',
  aluminium_plant: 'Aluminium plant',
  electro_components_factory: 'Electrical components factory',
  electronics_assembly: 'Electronics assembly workshop',
  uranium_mine: 'Uranium mine',
  uranium_processing: 'Uranium processing plant',
  uranium_conversion: 'Uranium conversion plant',
  nuclear_fuel_fabrication: 'Nuclear fuel fabrication',
}

const BUILDING_FR = {
  livestock_farm: "Ferme d'élevage",
  gravel_quarry_40: 'Carrière de gravier (40 employés)',
  gravel_quarry_100: 'Carrière de gravier (100 employés)',
}

function parseNumber(value) {
  if (value == null) return null
  const normalized = String(value).trim().replace(',', '.')
  if (normalized === '') return null
  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '')
  const lines = clean.split(/\r?\n/).filter((line) => line.trim() !== '')
  const header = lines.shift().split(';')
  return lines.map((line) => {
    const cells = line.split(';')
    const row = {}
    header.forEach((key, index) => {
      row[key.trim()] = cells[index]?.trim() ?? ''
    })
    return row
  })
}

function round(value) {
  return value == null ? null : Math.round(value * 10000) / 10000
}

const csvPath = path.join(sourceDir, 'prix_ressources.csv')
const buildingsPath = path.join(sourceDir, 'wr_buildings.json')

if (!fs.existsSync(csvPath)) throw new Error(`Fichier introuvable : ${csvPath}`)
if (!fs.existsSync(buildingsPath)) throw new Error(`Fichier introuvable : ${buildingsPath}`)

const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'))
const rawBuildings = JSON.parse(fs.readFileSync(buildingsPath, 'utf8')).buildings

const byCsvName = new Map(RESOURCE_DEFS.map((def) => [def.csv, def]))
const resources = []
const errors = []

for (const row of rows) {
  const name = row['Ressource']
  const def = byCsvName.get(name)
  if (!def) {
    errors.push(`Ressource CSV sans mapping : ${name}`)
    continue
  }
  const sellRub = parseNumber(row['Prix en roubles (1t)'])
  const sellUsd = parseNumber(row['Prix en dollars (1t)'])
  resources.push({
    id: def.id,
    nameFr: name,
    nameEn: def.en,
    category: def.category,
    sellRub,
    sellUsd,
    buyRub: round(sellRub == null ? null : sellRub * BUY_MULTIPLIER),
    buyUsd: round(sellUsd == null ? null : sellUsd * BUY_MULTIPLIER),
    tradeable: true,
    unit: 't',
  })
}

for (const extra of EXTRA_RESOURCES) {
  resources.push({
    id: extra.id,
    nameFr: extra.fr,
    nameEn: extra.en,
    category: extra.category,
    sellRub: null,
    sellUsd: null,
    buyRub: null,
    buyUsd: null,
    tradeable: extra.tradeable,
    unit: 't',
  })
}

const resourceById = new Map(resources.map((r) => [r.id, r]))
const usedResources = new Set()
const nullFields = []

const buildings = rawBuildings.map((building) => {
  const nameFr = BUILDING_FR[building.id] ?? building.name.replace(/\s*\([^)]*\)\s*$/, '').trim()
  const nameEn = BUILDING_EN[building.id] ?? nameFr
  const inputs = building.inputs ?? {}
  const outputs = building.outputs ?? {}

  for (const [id, value] of Object.entries(inputs)) {
    usedResources.add(id)
    if (value == null) nullFields.push({ buildingId: building.id, field: 'input', resourceId: id })
  }
  for (const [id, value] of Object.entries(outputs)) {
    usedResources.add(id)
    if (value == null) nullFields.push({ buildingId: building.id, field: 'output', resourceId: id })
  }
  if (building.workers == null) nullFields.push({ buildingId: building.id, field: 'workers' })
  if (building.power == null) nullFields.push({ buildingId: building.id, field: 'power' })
  if (building.water == null) nullFields.push({ buildingId: building.id, field: 'water' })

  return {
    id: building.id,
    nameFr,
    nameEn,
    category: building.category,
    workers: building.workers ?? null,
    power: building.power ?? null,
    water: building.water ?? null,
    inputs,
    outputs,
    dlc: building.dlc ?? 'base',
    note: building.note,
    confidence: building.confidence,
  }
})

const unknownResources = [...usedResources].filter((id) => !resourceById.has(id))
const missingPrices = [...usedResources].filter((id) => {
  const resource = resourceById.get(id)
  return resource && (resource.sellRub == null || resource.sellUsd == null)
})
const negativePrices = resources
  .filter((r) => (r.sellRub != null && r.sellRub < 0) || (r.sellUsd != null && r.sellUsd < 0))
  .map((r) => r.id)

const warnings = [
  {
    id: 'steel_mill_ratio',
    message:
      "Aciérie : 200 t de fer + 357 t de charbon pour 43 t d'acier. Ratio inhabituel, à vérifier en jeu.",
  },
]

const meta = {
  generatedAt: new Date().toISOString(),
  game: 'Workers & Resources: Soviet Republic',
  dataVersion: '2026-12-02',
  buyMultiplier: BUY_MULTIPLIER,
  resourceCount: resources.length,
  buildingCount: buildings.length,
  validation: {
    errors,
    unknownResources,
    missingPrices,
    negativePrices,
    nullFields,
    warnings,
  },
}

fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, 'resources.json'), JSON.stringify(resources, null, 2) + '\n')
fs.writeFileSync(path.join(outDir, 'buildings.json'), JSON.stringify(buildings, null, 2) + '\n')
fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n')

console.log(`Ressources : ${resources.length}`)
console.log(`Bâtiments  : ${buildings.length}`)
console.log(`Erreurs    : ${errors.length}`)
console.log(`Ressources sans prix : ${missingPrices.join(', ') || 'aucune'}`)
console.log(`Champs null : ${nullFields.length}`)
console.log(`Fichiers écrits dans src/data/`)
