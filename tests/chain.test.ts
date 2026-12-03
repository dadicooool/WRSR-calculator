import { describe, expect, it } from 'vitest'
import type { Building, Resource } from '../src/engine/types'
import {
  computeChain,
  rankProducts,
  rawResourceIds,
  DAYS_PER_MONTH,
  type ChainContext,
} from '../src/engine/chain'
import { START_BUILDINGS } from '../src/engine/startBuildings'
import buildingsJson from '../src/data/buildings.json'
import resourcesJson from '../src/data/resources.json'

const BUILDINGS = buildingsJson as unknown as Building[]
const RESOURCES = resourcesJson as unknown as Resource[]
const RESOURCE_BY_ID = new Map(RESOURCES.map((resource) => [resource.id, resource]))

function makeContext(overrides: Partial<ChainContext> = {}): ChainContext {
  return {
    buildings: BUILDINGS,
    resourceById: RESOURCE_BY_ID,
    currency: 'RUB',
    priceMode: 'buy',
    buyMultiplier: 1.1,
    ...overrides,
  }
}

function resource(id: string): Resource {
  const found = RESOURCE_BY_ID.get(id)
  if (!found) throw new Error(`Unknown resource ${id}`)
  return found
}

function importOf(chain: ReturnType<typeof computeChain>, id: string) {
  return chain?.imports.find((node) => node.resourceId === id) ?? null
}

function exportOf(chain: ReturnType<typeof computeChain>, id: string) {
  return chain?.exports.find((node) => node.resourceId === id) ?? null
}

describe('computeChain', () => {
  it('calcule la chaîne alimentaire depuis les cultures importées', () => {
    const chain = computeChain(makeContext(), 'food', 'food_factory')
    expect(chain).not.toBeNull()
    if (!chain) return

    const crops = importOf(chain, 'crops')
    const food = exportOf(chain, 'food')
    expect(crops?.amount).toBeCloseTo(42, 6)
    expect(food?.amount).toBeCloseTo(20, 6)
    expect(chain.importCost).toBeCloseTo(42 * resource('crops').buyRub!, 6)
    expect(chain.exportRevenue).toBeCloseTo(20 * resource('food').sellRub!, 6)
    expect(chain.margin).toBeCloseTo(
      20 * resource('food').sellRub! - 42 * resource('crops').buyRub!,
      6,
    )
    expect(chain.incomplete).toBe(false)
  })

  it('remonte le minerai de fer et de charbon pour l’acier', () => {
    const chain = computeChain(makeContext(), 'steel', 'steel_mill')
    expect(chain).not.toBeNull()
    if (!chain) return

    const ironOre = importOf(chain, 'iron_ore')
    const coalOre = importOf(chain, 'coal_ore')
    expect(ironOre?.amount).toBeCloseTo(225 * (200 / 105), 6)
    expect(coalOre?.amount).toBeCloseTo(210 * (357 / 120), 6)
    expect(chain.imports).toHaveLength(2)
    expect(exportOf(chain, 'steel')?.amount).toBeCloseTo(43, 6)

    const expectedCost =
      225 * (200 / 105) * resource('iron_ore').buyRub! +
      210 * (357 / 120) * resource('coal_ore').buyRub!
    expect(chain.importCost).toBeCloseTo(expectedCost, 6)
    expect(chain.margin).toBeCloseTo(43 * resource('steel').sellRub! - expectedCost, 6)
  })

  it('ne compte qu’une fois l’aciérie partagée de la chaîne électronique', () => {
    const chain = computeChain(makeContext(), 'electronics', 'electronics_assembly')
    expect(chain).not.toBeNull()
    if (!chain) return

    const steelMill = chain.nodes.filter(
      (node) => node.kind === 'building' && node.buildingId === 'steel_mill',
    )
    expect(steelMill).toHaveLength(1)
    expect(chain.margin).not.toBeNull()
    expect(chain.warnings).toHaveLength(0)
    expect(chain.incomplete).toBe(false)
  })

  it('répartit la marge entre les coproduits de la raffinerie', () => {
    const fuelChain = computeChain(makeContext(), 'fuel', 'oil_refinery')
    const bitumenChain = computeChain(makeContext(), 'bitumen', 'oil_refinery')
    expect(fuelChain).not.toBeNull()
    expect(bitumenChain).not.toBeNull()
    if (!fuelChain || !bitumenChain) return

    expect(importOf(fuelChain, 'oil')?.amount).toBeCloseTo(250, 6)
    expect(exportOf(fuelChain, 'fuel')?.amount).toBeCloseTo(125, 6)
    expect(exportOf(fuelChain, 'bitumen')?.amount).toBeCloseTo(75, 6)
    expect(fuelChain.margin).toBeCloseTo(bitumenChain.margin!, 6)

    expect(fuelChain.productMargin).not.toBeNull()
    expect(bitumenChain.productMargin).not.toBeNull()
    expect(fuelChain.productMargin! + bitumenChain.productMargin!).toBeCloseTo(
      fuelChain.margin!,
      6,
    )
    expect(fuelChain.productMargin).not.toBeCloseTo(bitumenChain.productMargin!, 6)
  })

  it('crédite le carburant coproduit dans la chaîne de l’asphalte', () => {
    const chain = computeChain(makeContext(), 'asphalt', 'asphalt_plant')
    expect(chain).not.toBeNull()
    if (!chain) return

    expect(importOf(chain, 'oil')).not.toBeNull()
    expect(importOf(chain, 'quarried_stone')).not.toBeNull()
    expect(exportOf(chain, 'asphalt')).not.toBeNull()
    expect(exportOf(chain, 'fuel')).not.toBeNull()
    // L'asphalte n'a pas de prix dans les données : la marge est indéterminée.
    expect(chain.exportRevenue).toBeNull()
    expect(chain.margin).toBeNull()
    expect(chain.incomplete).toBe(true)
  })

  it('gère les données incomplètes sans NaN', () => {
    const chain = computeChain(makeContext(), 'meat', 'slaughterhouse')
    expect(chain).not.toBeNull()
    if (!chain) return

    expect(chain.productRate).toBeNull()
    expect(chain.productMargin).toBeNull()
    expect(chain.incomplete).toBe(true)
    expect(Number.isNaN(chain.totalBuildings)).toBe(false)
    expect(chain.warnings.some((warning) => warning.code === 'missingRate')).toBe(true)
  })
})

describe('rankProducts', () => {
  it('classe les produits transformés et exclut les matières premières', () => {
    const rows = rankProducts(makeContext())
    const raw = rawResourceIds(makeContext())
    expect(rows).toHaveLength(30)
    expect(rows.every((row) => !raw.has(row.productId))).toBe(true)
    expect(new Set(rows.map((row) => row.productId)).size).toBe(rows.length)
    expect(rows.some((row) => row.productId === 'crops')).toBe(false)
    expect(rows.some((row) => row.productId === 'fuel')).toBe(true)
    expect(rows.some((row) => row.productId === 'bitumen')).toBe(true)
    expect(rows.find((row) => row.productId === 'meat')?.incomplete).toBe(true)
  })

  it('choisit le producteur le plus rentable pour le gravier', () => {
    const row = rankProducts(makeContext()).find((entry) => entry.productId === 'gravel')
    expect(row?.producer.id).toBe('gravel_plant')
    expect(row?.marginPerBuilding).not.toBeNull()
  })

  it('divise la marge de chaîne par le nombre total de bâtiments', () => {
    const context = makeContext()
    const chain = computeChain(context, 'food', 'food_factory')
    expect(chain).not.toBeNull()
    if (!chain) return

    const row = rankProducts(context).find((entry) => entry.productId === 'food')
    expect(row).toBeDefined()
    if (!row) return

    expect(row.totalBuildings).toBeCloseTo(chain.totalBuildings, 6)
    expect(row.marginPerBuilding).toBeCloseTo(chain.margin! / chain.totalBuildings, 6)
    expect(row.marginPerMonth).toBeCloseTo(
      (chain.margin! / chain.totalBuildings) * DAYS_PER_MONTH,
      6,
    )
    expect(row.productMargin).toBeCloseTo(chain.margin!, 6)
  })

  it('classe le carburant devant la nourriture', () => {
    const rows = rankProducts(makeContext())
    const fuel = rows.find((entry) => entry.productId === 'fuel')
    const food = rows.find((entry) => entry.productId === 'food')
    expect(fuel?.marginPerBuilding).not.toBeNull()
    expect(food?.marginPerBuilding).not.toBeNull()
    expect(fuel!.marginPerBuilding!).toBeGreaterThan(food!.marginPerBuilding!)
  })

  it('ne modifie pas les données source', () => {
    const before = JSON.stringify({ buildings: BUILDINGS, resources: RESOURCES })
    rankProducts(makeContext())
    computeChain(makeContext(), 'electronics', 'electronics_assembly')
    expect(JSON.stringify({ buildings: BUILDINGS, resources: RESOURCES })).toBe(before)
  })
})

describe('rankProducts avec bâtiments de départ', () => {
  const options = { allowedBuildings: START_BUILDINGS }

  it('exclut les produits dont la chaîne dépend d’un bâtiment verrouillé', () => {
    const rows = rankProducts(makeContext(), options)
    for (const productId of ['steel', 'fuel', 'bitumen', 'electronics', 'plastics']) {
      expect(rows.some((row) => row.productId === productId)).toBe(false)
    }
    expect(rows.some((row) => row.productId === 'food')).toBe(true)
  })

  it('ne garde que les producteurs et bâtiments autorisés', () => {
    const context = makeContext()
    const rows = rankProducts(context, options)
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((row) => START_BUILDINGS.has(row.producer.id))).toBe(true)

    for (const row of rows) {
      const chain = computeChain(context, row.productId, row.producer.id, options)
      expect(chain).not.toBeNull()
      if (!chain) continue
      for (const node of chain.nodes) {
        if (node.kind === 'building') {
          expect(START_BUILDINGS.has(node.buildingId)).toBe(true)
        }
      }
    }
  })

  it('importe la chimie des explosifs sans avertissement', () => {
    const chain = computeChain(
      makeContext(),
      'explosives',
      'explosives_factory',
      options,
    )
    expect(chain).not.toBeNull()
    if (!chain) return

    expect(importOf(chain, 'chemicals')).not.toBeNull()
    expect(exportOf(chain, 'explosives')).not.toBeNull()
    expect(
      chain.nodes.some(
        (node) => node.kind === 'building' && node.buildingId === 'chemical_plant',
      ),
    ).toBe(false)
    expect(chain.warnings).toHaveLength(0)
    expect(chain.incomplete).toBe(false)
  })

  it('importe le bitume de l’asphalte sans raffinerie', () => {
    const chain = computeChain(makeContext(), 'asphalt', 'asphalt_plant', options)
    expect(chain).not.toBeNull()
    if (!chain) return

    expect(importOf(chain, 'bitumen')).not.toBeNull()
    expect(
      chain.nodes.some(
        (node) => node.kind === 'building' && node.buildingId === 'oil_refinery',
      ),
    ).toBe(false)
    // L'asphalte n'a pas de prix dans les données : la marge reste indéterminée.
    expect(chain.margin).toBeNull()
  })
})
