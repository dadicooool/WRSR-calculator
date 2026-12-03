import { describe, expect, it } from 'vitest'
import type { Building, Resource } from '../src/engine/types'
import {
  computeCityPlan,
  emptyCityProject,
  isCityProject,
  type CityTarget,
} from '../src/engine/city'
import {
  CITY_DATA,
  combineWithCityNeeds,
  computeCityNeeds,
} from '../src/engine/cityNeeds'
import type { ChainContext } from '../src/engine/chain'

function resource(
  id: string,
  sellRub: number,
  buyRub: number,
  unit = 't',
): Resource {
  return {
    id,
    nameFr: id,
    nameEn: id,
    category: 'other',
    sellRub,
    sellUsd: sellRub / 2,
    buyRub,
    buyUsd: buyRub / 2,
    tradeable: true,
    unit,
  }
}

function building(
  id: string,
  outputs: Record<string, number>,
  inputs: Record<string, number> = {},
  overrides: Partial<Building> = {},
): Building {
  return {
    id,
    nameFr: id,
    nameEn: id,
    category: 'construction',
    workers: 10,
    power: 1,
    water: 1,
    inputs,
    outputs,
    dlc: '',
    ...overrides,
  }
}

const RESOURCES = [
  resource('ore', 10, 12),
  resource('steel', 90, 100),
  resource('widget_a', 200, 220),
  resource('widget_b', 200, 220),
  resource('food', 50, 60),
  resource('crops', 10, 12),
  resource('water', 1, 1.2, 'm³'),
  resource('meat', 80, 90),
  resource('clothes', 120, 140),
  resource('alcohol', 70, 80),
  resource('electronics', 300, 330),
]

const BUILDINGS = [
  building('mill', { steel: 10 }, { ore: 5 }),
  building('factory_a', { widget_a: 5 }, { steel: 5 }),
  building('factory_b', { widget_b: 5 }, { steel: 5 }),
  building('farm', { crops: 10 }),
  building('food_factory', { food: 20 }, { crops: 42 }, {
    workers: 170,
    power: 7.6,
    water: 3.4,
  }),
]

const RESOURCE_BY_ID = new Map(RESOURCES.map((entry) => [entry.id, entry]))
const CONTEXT: ChainContext = {
  buildings: BUILDINGS,
  resourceById: RESOURCE_BY_ID,
  currency: 'RUB',
}

function target(
  productId: string,
  producerId: string,
  amount: number,
  mode: CityTarget['mode'] = 'output',
): CityTarget {
  return {
    id: `${producerId}-${productId}`,
    productId,
    producerId,
    mode,
    amount,
  }
}

describe('computeCityPlan', () => {
  it('merges a shared upstream building instead of counting it twice', () => {
    const plan = computeCityPlan(CONTEXT, [
      target('widget_a', 'factory_a', 5),
      target('widget_b', 'factory_b', 5),
    ])

    const mill = plan.buildings.find((row) => row.buildingId === 'mill')
    expect(mill?.required).toBeCloseTo(1, 9)
    expect(mill?.installed).toBe(1)

    expect(plan.totalBuildings).toBe(3)
    // 10 t steel produced and fully consumed by the two factories.
    const steel = plan.resources.find((row) => row.resourceId === 'steel')
    expect(steel?.consumed).toBeCloseTo(10, 9)
    expect(steel?.produced).toBeCloseTo(10, 9)
    expect(steel?.net).toBeCloseTo(0, 9)
    expect(steel?.role).toBe('intermediate')

    const ore = plan.resources.find((row) => row.resourceId === 'ore')
    expect(ore?.imported).toBeCloseTo(5, 9)
    expect(plan.importCost).toBeCloseTo(60, 9)
    expect(plan.exportRevenue).toBeCloseTo(2000, 9)
    expect(plan.margin).toBeCloseTo(1940, 9)
  })

  it('rounds installed buildings up and reports their utilization', () => {
    const plan = computeCityPlan(CONTEXT, [
      target('widget_a', 'factory_a', 2.5),
    ])

    const factory = plan.buildings.find((row) => row.buildingId === 'factory_a')
    expect(factory?.required).toBeCloseTo(0.5, 9)
    expect(factory?.installed).toBe(1)
    expect(factory?.utilization).toBeCloseTo(0.5, 9)

    const mill = plan.buildings.find((row) => row.buildingId === 'mill')
    expect(mill?.required).toBeCloseTo(0.25, 9)
    expect(mill?.installed).toBe(1)
  })

  it('rejects a target whose producer does not make the product', () => {
    const plan = computeCityPlan(CONTEXT, [
      target('widget_a', 'factory_b', 5),
    ])
    expect(plan.buildings).toHaveLength(0)
    expect(plan.warnings.some((warning) => warning.code === 'invalidTarget')).toBe(
      true,
    )
  })

  it('imports zero-input farms by default and builds them on request', () => {
    const imported = computeCityPlan(CONTEXT, [
      target('food', 'food_factory', 20),
    ])
    expect(imported.buildings.some((row) => row.buildingId === 'farm')).toBe(
      false,
    )
    const importedCrops = imported.resources.find(
      (row) => row.resourceId === 'crops',
    )
    expect(importedCrops?.imported).toBeCloseTo(42, 9)

    const built = computeCityPlan(
      CONTEXT,
      [target('food', 'food_factory', 20)],
      { buildRaw: true },
    )
    const farm = built.buildings.find((row) => row.buildingId === 'farm')
    expect(farm?.required).toBeCloseTo(4.2, 9)
    expect(farm?.installed).toBe(5)
    const builtCrops = built.resources.find(
      (row) => row.resourceId === 'crops',
    )
    expect(builtCrops?.imported).toBeCloseTo(0, 9)
  })
})

describe('computeCityNeeds', () => {
  it('derives population, housing, utilities and services from the plan', () => {
    const plan = computeCityPlan(CONTEXT, [
      target('widget_a', 'factory_a', 5),
      target('widget_b', 'factory_b', 5),
    ])
    const needs = computeCityNeeds(plan, CONTEXT)

    expect(needs.population).toBeGreaterThan(0)
    expect(needs.workers.production).toBe(30)
    expect(needs.housing.installed).toBeGreaterThan(0)
    expect(needs.utilities).toHaveLength(CITY_DATA.utilities.length)
    expect(needs.services.length).toBe(CITY_DATA.services.length)
    expect(needs.converged).toBe(true)
    expect(needs.warnings.some((warning) => warning.code === 'notConverged')).toBe(
      false,
    )

    const food = needs.resourceNeeds.find((need) => need.resourceId === 'food')
    expect(food?.amount).toBeGreaterThan(0)
    const water = needs.resourceNeeds.find((need) => need.resourceId === 'water')
    expect(water?.amount).toBeGreaterThan(0)

    // Utilities are sized from production + citizens + services + own use.
    expect(needs.physical.power.total).toBeGreaterThan(
      needs.physical.power.production,
    )
    expect(needs.physical.water.total).toBeGreaterThan(
      needs.physical.water.production,
    )
  })

  it('accepts a fixed population', () => {
    const plan = computeCityPlan(CONTEXT, [
      target('widget_a', 'factory_a', 5),
    ])
    const needs = computeCityNeeds(plan, CONTEXT, {
      population: 1200,
      employmentRate: 0.5,
    })

    expect(needs.population).toBe(1200)
    expect(needs.populationMode).toBe('manual')
    expect(needs.workers.total).toBeGreaterThan(needs.workers.production)
  })
})

describe('combineWithCityNeeds', () => {
  it('uses plan surplus before charging extra imports', () => {
    const plan = computeCityPlan(CONTEXT, [
      target('food', 'food_factory', 20),
    ])
    const needs = computeCityNeeds(plan, CONTEXT, { population: 30 })
    const budget = combineWithCityNeeds(plan, needs, CONTEXT)
    const food = budget.coverages.find((row) => row.resourceId === 'food')
    expect(food?.coveredByPlan).toBeGreaterThan(0)
    expect(food?.imported).toBeCloseTo(0, 9)
    expect(food?.lostRevenue).toBeGreaterThan(0)
    expect(budget.exportRevenue).toBeLessThan(
      budget.baseExportRevenue ?? Infinity,
    )
    expect(budget.incomplete).toBe(false)
  })

  it('adds an import for needs that the plan does not produce', () => {
    const plan = computeCityPlan(CONTEXT, [
      target('widget_a', 'factory_a', 5),
    ])
    const needs = computeCityNeeds(plan, CONTEXT, { population: 100 })
    const budget = combineWithCityNeeds(plan, needs, CONTEXT)

    expect(budget.extraImportCost).toBeGreaterThan(0)
    expect(budget.importCost).toBeGreaterThan(budget.baseImportCost ?? 0)
  })
})

describe('city project persistence', () => {
  it('validates a project and rejects malformed targets', () => {
    const project = emptyCityProject('en')
    project.targets.push(target('widget_a', 'factory_a', 5))
    expect(isCityProject(project)).toBe(true)
    expect(
      isCityProject({
        ...project,
        targets: [{ ...project.targets[0], amount: 0 }],
      }),
    ).toBe(false)
  })
})
