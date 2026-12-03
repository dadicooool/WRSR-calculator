import type { Currency, Resource } from './types'
import { buyPrice, sellPrice } from './prices'
import type { CityBuildingRow, CityPlan, CityResourceRow } from './city'
import cityJson from '../data/city.json'

const EPSILON = 1e-9
const MAX_ITERATIONS = 60
const POPULATION_TOLERANCE = 0.01

export type CityUtilityKind = 'power' | 'water' | 'heat' | 'sewage' | 'waste'
export type CityBuildingKind = 'housing' | 'utility' | 'service'

export interface CityAssumptions {
  employmentRate: number
  sewageRatio: number
  citizenNeeds: Record<string, number>
}

export interface CityHousingType {
  id: string
  nameFr: string
  nameEn: string
  capacity: number
  workers: number | null
  power: number | null
  water: number | null
  note?: string
  noteEn?: string
}

export interface CityUtilityType {
  id: string
  kind: CityUtilityKind
  nameFr: string
  nameEn: string
  capacity: number
  unit: string
  workers: number | null
  power: number | null
  water: number | null
  heat?: number | null
  note?: string
  noteEn?: string
}

export interface CityServiceType {
  id: string
  nameFr: string
  nameEn: string
  citizensPerBuilding: number
  workers: number | null
  power: number | null
  water: number | null
  heat?: number | null
  note?: string
  noteEn?: string
}

export interface CityData {
  meta: {
    confidence: string
    updatedAt: string
    note: string
    noteFr: string
  }
  assumptions: CityAssumptions
  housing: CityHousingType
  utilities: CityUtilityType[]
  services: CityServiceType[]
}

export const CITY_DATA = cityJson as unknown as CityData

export type CityNeedsWarningCode =
  | 'missingWorkers'
  | 'missingPower'
  | 'missingWater'
  | 'missingPrice'
  | 'notConverged'
  | 'missingUtility'

export interface CityNeedsWarning {
  code: CityNeedsWarningCode
  resourceId?: string
  buildingId?: string
}

export interface CityBuildingRequirement {
  id: string
  kind: CityBuildingKind
  category: CityUtilityKind | 'housing' | 'service'
  nameFr: string
  nameEn: string
  required: number
  installed: number
  utilization: number | null
  capacity: number
  unit: string
  workers: number | null
  power: number | null
  water: number | null
  heat: number | null
  note?: string
  noteEn?: string
}

export interface CityResourceNeed {
  resourceId: string
  resource: Resource | undefined
  amount: number
  unit: string
  unitBuy: number | null
  unitSell: number | null
  cost: number | null
  kind: 'citizen'
}

export interface CityPhysicalNeed {
  production: number
  citizens: number
  services: number
  utilities: number
  housing: number
  total: number
  missing: boolean
}

export interface CityWorkers {
  production: number
  productionMissing: boolean
  services: number
  utilities: number
  housing: number
  total: number
}

export interface CityNeedsOptions {
  /** Force the population instead of deriving it from the jobs / employment rate. */
  population?: number | null
  employmentRate?: number
  data?: CityData
}

export interface CityNeedsResult {
  population: number
  populationMode: 'workers' | 'manual'
  employmentRate: number
  workers: CityWorkers
  housing: CityBuildingRequirement
  utilities: CityBuildingRequirement[]
  services: CityBuildingRequirement[]
  resourceNeeds: CityResourceNeed[]
  physical: {
    power: CityPhysicalNeed
    water: CityPhysicalNeed
    heat: CityPhysicalNeed
    sewage: CityPhysicalNeed
    waste: CityPhysicalNeed
  }
  needCost: number | null
  warnings: CityNeedsWarning[]
  iterations: number
  converged: boolean
  assumptions: CityAssumptions
}

interface KnownTotal {
  value: number
  missing: boolean
}

function sumKnown(
  rows: CityBuildingRow[],
  field: 'workers' | 'power' | 'water',
): KnownTotal {
  let value = 0
  let missing = false
  for (const row of rows) {
    const amount = row[field]
    if (amount == null) missing = true
    else value += amount
  }
  return { value, missing }
}

function ceilCount(value: number): number {
  if (!Number.isFinite(value) || value <= EPSILON) return 0
  return Math.max(1, Math.ceil(value - EPSILON))
}

function addWarning(
  warnings: CityNeedsWarning[],
  warning: CityNeedsWarning,
): void {
  if (
    !warnings.some(
      (entry) =>
        entry.code === warning.code &&
        entry.resourceId === warning.resourceId &&
        entry.buildingId === warning.buildingId,
    )
  ) {
    warnings.push(warning)
  }
}

function requirementRow(
  base: {
    id: string
    kind: CityBuildingKind
    category: CityUtilityKind | 'housing' | 'service'
    nameFr: string
    nameEn: string
    capacity: number
    unit?: string
    workers: number | null
    power: number | null
    water: number | null
    heat?: number | null
    note?: string
    noteEn?: string
  },
  required: number,
): CityBuildingRequirement {
  const installed = ceilCount(required)
  return {
    id: base.id,
    kind: base.kind,
    category: base.category,
    nameFr: base.nameFr,
    nameEn: base.nameEn,
    required,
    installed,
    utilization: installed > 0 ? required / installed : null,
    capacity: base.capacity,
    unit: base.unit ?? 'bâtiments',
    workers: base.workers == null ? null : base.workers * installed,
    power: base.power == null ? null : base.power * installed,
    water: base.water == null ? null : base.water * installed,
    heat: base.heat == null ? null : base.heat * installed,
    note: base.note,
    noteEn: base.noteEn,
  }
}

function sumRows(
  rows: CityBuildingRequirement[],
  field: 'workers' | 'power' | 'water',
): number {
  return rows.reduce((sum, row) => sum + (row[field] ?? 0), 0)
}

function computeUtilityRows(
  data: CityData,
  demands: Record<CityUtilityKind, number>,
): { rows: CityBuildingRequirement[]; requiredByKind: Record<CityUtilityKind, number> } {
  const requiredByKind: Record<CityUtilityKind, number> = {
    power: 0,
    water: 0,
    heat: 0,
    sewage: 0,
    waste: 0,
  }
  const rows = data.utilities.map((utility) => {
    const demand = demands[utility.kind] ?? 0
    const required = utility.capacity > 0 ? demand / utility.capacity : 0
    requiredByKind[utility.kind] = required
    return requirementRow(
      {
        id: utility.id,
        kind: 'utility',
        category: utility.kind,
        nameFr: utility.nameFr,
        nameEn: utility.nameEn,
        capacity: utility.capacity,
        unit: utility.unit,
        workers: utility.workers,
        power: utility.power,
        water: utility.water,
        heat: utility.heat,
        note: utility.note,
        noteEn: utility.noteEn,
      },
      required,
    )
  })
  return { rows, requiredByKind }
}

function sumPhysicalRows(
  rows: CityBuildingRequirement[],
  field: 'power' | 'water' | 'heat',
): number {
  return rows.reduce((sum, row) => sum + (row[field] ?? 0), 0)
}

function buildServiceRows(
  data: CityData,
  population: number,
): CityBuildingRequirement[] {
  return data.services.map((service) =>
    requirementRow(
      {
        id: service.id,
        kind: 'service',
        category: 'service',
        nameFr: service.nameFr,
        nameEn: service.nameEn,
        capacity: service.citizensPerBuilding,
        unit: 'citoyens',
        workers: service.workers,
        power: service.power,
        water: service.water,
        heat: service.heat,
        note: service.note,
        noteEn: service.noteEn,
      },
      service.citizensPerBuilding > 0
        ? population / service.citizensPerBuilding
        : 0,
    ),
  )
}

function buildHousingRow(
  data: CityData,
  population: number,
): CityBuildingRequirement {
  return requirementRow(
    {
      id: data.housing.id,
      kind: 'housing',
      category: 'housing',
      nameFr: data.housing.nameFr,
      nameEn: data.housing.nameEn,
      capacity: data.housing.capacity,
      unit: 'citoyens',
      workers: data.housing.workers,
      power: data.housing.power,
      water: data.housing.water,
      heat: null,
      note: data.housing.note,
      noteEn: data.housing.noteEn,
    },
    data.housing.capacity > 0 ? population / data.housing.capacity : 0,
  )
}

interface CityDemands {
  power: number
  water: number
  heat: number
  sewage: number
  waste: number
}

function computeDemands(
  data: CityData,
  production: { power: number; water: number },
  population: number,
  serviceRows: CityBuildingRequirement[],
  utilityRows: CityBuildingRequirement[],
  housing: CityBuildingRequirement,
): CityDemands {
  const needs = data.assumptions.citizenNeeds
  const citizenPower = population * (needs.power ?? 0)
  const citizenWater = population * (needs.water ?? 0)
  const citizenHeat = population * (needs.heat ?? 0)
  const servicePower = sumPhysicalRows(serviceRows, 'power')
  const serviceWater = sumPhysicalRows(serviceRows, 'water')
  const serviceHeat = sumPhysicalRows(serviceRows, 'heat')
  const utilityPower = sumPhysicalRows(utilityRows, 'power')
  const utilityWater = sumPhysicalRows(utilityRows, 'water')
  const utilityHeat = sumPhysicalRows(utilityRows, 'heat')
  const housingPower = housing.power ?? 0
  const housingWater = housing.water ?? 0
  const housingHeat = housing.heat ?? 0

  const waterDemand =
    production.water +
    citizenWater +
    serviceWater +
    utilityWater +
    housingWater
  const powerDemand =
    production.power + citizenPower + servicePower + utilityPower + housingPower
  const heatDemand =
    citizenHeat + serviceHeat + utilityHeat + housingHeat

  return {
    power: powerDemand,
    water: waterDemand,
    heat: heatDemand,
    sewage: waterDemand * data.assumptions.sewageRatio,
    waste: population * (needs.waste ?? 0),
  }
}

function utilityCountsStable(
  previous: CityBuildingRequirement[],
  next: CityBuildingRequirement[],
): boolean {
  return (
    previous.length === next.length &&
    previous.every((row, index) => row.installed === next[index]?.installed)
  )
}

/**
 * Derive a complete city programme from a production plan:
 * population, housing, utilities, services and citizen consumption.
 *
 * All infrastructure values come from `data/city.json` and are explicit manual
 * estimates. The function is a fixed-point: service and utility staff increase
 * the population, which in turn requires more services.
 */
export function computeCityNeeds(
  plan: CityPlan,
  context: { resourceById: Map<string, Resource>; currency: Currency },
  options?: CityNeedsOptions,
): CityNeedsResult {
  const data = options?.data ?? CITY_DATA
  const employmentRate =
    options?.employmentRate != null &&
    Number.isFinite(options.employmentRate) &&
    options.employmentRate > 0
      ? options.employmentRate
      : data.assumptions.employmentRate
  const manualPopulation =
    options?.population != null &&
    Number.isFinite(options.population) &&
    options.population >= 0
      ? options.population
      : null
  const warnings: CityNeedsWarning[] = []

  const productionWorkers = sumKnown(plan.buildings, 'workers')
  const productionPower = sumKnown(plan.buildings, 'power')
  const productionWater = sumKnown(plan.buildings, 'water')

  if (productionWorkers.missing) addWarning(warnings, { code: 'missingWorkers' })
  if (productionPower.missing) addWarning(warnings, { code: 'missingPower' })
  if (productionWater.missing) addWarning(warnings, { code: 'missingWater' })

  const needs = data.assumptions.citizenNeeds
  const sewageRatio = data.assumptions.sewageRatio

  let population =
    manualPopulation ?? productionWorkers.value / Math.max(employmentRate, EPSILON)
  let serviceRows: CityBuildingRequirement[] = buildServiceRows(data, population)
  let utilityRows: CityBuildingRequirement[] = []
  let housing = buildHousingRow(data, population)
  let converged = false
  let iterations = 0

  for (iterations = 0; iterations < MAX_ITERATIONS; iterations += 1) {
    serviceRows = buildServiceRows(data, population)
    const nextHousing = buildHousingRow(data, population)
    const demands = computeDemands(
      data,
      { power: productionPower.value, water: productionWater.value },
      population,
      serviceRows,
      utilityRows,
      nextHousing,
    )
    const nextUtilities = computeUtilityRows(data, demands)

    const serviceWorkers = sumRows(serviceRows, 'workers')
    const utilityWorkers = sumRows(nextUtilities.rows, 'workers')
    const housingWorkers = nextHousing.workers ?? 0
    const totalWorkers =
      productionWorkers.value + serviceWorkers + utilityWorkers + housingWorkers
    const nextPopulation =
      manualPopulation ?? totalWorkers / Math.max(employmentRate, EPSILON)

    const stable =
      utilityCountsStable(utilityRows, nextUtilities.rows) &&
      nextHousing.installed === housing.installed &&
      Math.abs(nextPopulation - population) <= POPULATION_TOLERANCE

    utilityRows = nextUtilities.rows
    housing = nextHousing
    population = nextPopulation
    if (stable) {
      converged = true
      break
    }
  }

  if (!converged) addWarning(warnings, { code: 'notConverged' })

  // Final snapshot: rebuild from the converged population so every reported
  // total uses the same building counts.
  serviceRows = buildServiceRows(data, population)
  housing = buildHousingRow(data, population)
  const demands = computeDemands(
    data,
    { power: productionPower.value, water: productionWater.value },
    population,
    serviceRows,
    utilityRows,
    housing,
  )
  utilityRows = computeUtilityRows(data, demands).rows

  const serviceWorkers = sumRows(serviceRows, 'workers')
  const utilityWorkers = sumRows(utilityRows, 'workers')
  const housingWorkers = housing.workers ?? 0

  const citizenPower = population * (needs.power ?? 0)
  const citizenWater = population * (needs.water ?? 0)
  const citizenHeat = population * (needs.heat ?? 0)
  const servicePower = sumPhysicalRows(serviceRows, 'power')
  const serviceWater = sumPhysicalRows(serviceRows, 'water')
  const serviceHeat = sumPhysicalRows(serviceRows, 'heat')
  const utilityPower = sumPhysicalRows(utilityRows, 'power')
  const utilityWater = sumPhysicalRows(utilityRows, 'water')
  const utilityHeat = sumPhysicalRows(utilityRows, 'heat')
  const housingPower = housing.power ?? 0
  const housingWater = housing.water ?? 0
  const housingHeat = housing.heat ?? 0

  const waterTotal =
    productionWater.value +
    citizenWater +
    serviceWater +
    utilityWater +
    housingWater
  const powerTotal =
    productionPower.value + citizenPower + servicePower + utilityPower + housingPower
  const heatTotal = citizenHeat + serviceHeat + utilityHeat + housingHeat
  const sewageTotal = waterTotal * sewageRatio
  const wasteTotal = population * (needs.waste ?? 0)

  const physical = {
    power: {
      production: productionPower.value,
      citizens: citizenPower,
      services: servicePower,
      utilities: utilityPower,
      housing: housingPower,
      total: powerTotal,
      missing: productionPower.missing,
    },
    water: {
      production: productionWater.value,
      citizens: citizenWater,
      services: serviceWater,
      utilities: utilityWater,
      housing: housingWater,
      total: waterTotal,
      missing: productionWater.missing,
    },
    heat: {
      production: 0,
      citizens: citizenHeat,
      services: serviceHeat,
      utilities: utilityHeat,
      housing: housingHeat,
      total: heatTotal,
      missing: false,
    },
    sewage: {
      production: productionWater.value * sewageRatio,
      citizens: citizenWater * sewageRatio,
      services: serviceWater * sewageRatio,
      utilities: utilityWater * sewageRatio,
      housing: housingWater * sewageRatio,
      total: sewageTotal,
      missing: productionWater.missing,
    },
    waste: {
      production: 0,
      citizens: wasteTotal,
      services: 0,
      utilities: 0,
      housing: 0,
      total: wasteTotal,
      missing: false,
    },
  }

  // Only the city-side water demand is exposed here: the production water is
  // already part of the material plan and must not be charged twice.
  const additionalWater = citizenWater + serviceWater + utilityWater + housingWater
  const citizenNeedIds: { id: string; amount: number }[] = [
    { id: 'food', amount: population * (needs.food ?? 0) },
    { id: 'meat', amount: population * (needs.meat ?? 0) },
    { id: 'clothes', amount: population * (needs.clothes ?? 0) },
    { id: 'alcohol', amount: population * (needs.alcohol ?? 0) },
    { id: 'electronics', amount: population * (needs.electronics ?? 0) },
    { id: 'water', amount: additionalWater },
  ]

  const resourceNeeds: CityResourceNeed[] = []
  for (const need of citizenNeedIds) {
    if (need.amount <= EPSILON) continue
    const resource = context.resourceById.get(need.id)
    const unitBuy = resource ? buyPrice(resource, context.currency) : null
    if (!resource || unitBuy == null) {
      addWarning(warnings, { code: 'missingPrice', resourceId: need.id })
    }
    resourceNeeds.push({
      resourceId: need.id,
      resource,
      amount: need.amount,
      unit: resource?.unit || 't',
      unitBuy,
      unitSell: resource ? sellPrice(resource, context.currency) : null,
      cost: unitBuy == null ? null : need.amount * unitBuy,
      kind: 'citizen',
    })
  }

  const needCost = resourceNeeds.some((need) => need.cost == null)
    ? null
    : resourceNeeds.reduce((sum, need) => sum + (need.cost ?? 0), 0)

  return {
    population,
    populationMode: manualPopulation != null ? 'manual' : 'workers',
    employmentRate,
    workers: {
      production: productionWorkers.value,
      productionMissing: productionWorkers.missing,
      services: serviceWorkers,
      utilities: utilityWorkers,
      housing: housingWorkers,
      total:
        productionWorkers.value +
        serviceWorkers +
        utilityWorkers +
        housingWorkers,
    },
    housing,
    utilities: utilityRows,
    services: serviceRows,
    resourceNeeds,
    physical,
    needCost,
    warnings,
    iterations,
    converged,
    assumptions: {
      ...data.assumptions,
      employmentRate,
    },
  }
}

export interface CityNeedCoverage {
  resourceId: string
  resource: Resource | undefined
  need: number
  coveredByPlan: number
  imported: number
  unitBuy: number | null
  unitSell: number | null
  importCost: number | null
  lostRevenue: number | null
}

export interface CityCombinedBudget {
  baseImportCost: number | null
  baseExportRevenue: number | null
  extraImportCost: number | null
  lostRevenue: number | null
  importCost: number | null
  exportRevenue: number | null
  margin: number | null
  marginPct: number | null
  coverages: CityNeedCoverage[]
  incomplete: boolean
}

/**
 * Combine production-plan imports/exports with citizen consumption.
 *
 * Surplus from the plan is used first, so a city that produces its own food does
 * not pay for it twice. Only the uncovered remainder becomes an extra import.
 */
export function combineWithCityNeeds(
  plan: CityPlan,
  needs: CityNeedsResult,
  context: { resourceById: Map<string, Resource>; currency: Currency },
): CityCombinedBudget {
  const rowByResource = new Map<string, CityResourceRow>(
    plan.resources.map((row) => [row.resourceId, row]),
  )
  const coverages: CityNeedCoverage[] = []

  let extraImportCost = 0
  let lostRevenue = 0
  let incomplete = false

  for (const need of needs.resourceNeeds) {
    const row = rowByResource.get(need.resourceId)
    const resource = need.resource ?? context.resourceById.get(need.resourceId)
    const unitBuy = resource ? buyPrice(resource, context.currency) : null
    const unitSell = resource
      ? sellPrice(resource, context.currency)
      : null

    const available = row?.exported ?? 0
    const coveredByPlan = Math.min(need.amount, available)
    const imported = Math.max(0, need.amount - coveredByPlan)

    const importCost = unitBuy == null ? null : imported * unitBuy
    const lost = unitSell == null ? null : coveredByPlan * unitSell

    if (importCost == null || (coveredByPlan > EPSILON && lost == null)) {
      incomplete = true
    }
    if (importCost != null) extraImportCost += importCost
    if (lost != null) lostRevenue += lost

    coverages.push({
      resourceId: need.resourceId,
      resource,
      need: need.amount,
      coveredByPlan,
      imported,
      unitBuy,
      unitSell,
      importCost,
      lostRevenue: lost,
    })
  }

  const baseImportCost = plan.importCost
  const baseExportRevenue = plan.exportRevenue
  const importCost =
    baseImportCost == null || incomplete ? null : baseImportCost + extraImportCost
  const exportRevenue =
    baseExportRevenue == null || incomplete ? null : baseExportRevenue - lostRevenue
  const margin =
    importCost != null && exportRevenue != null ? exportRevenue - importCost : null
  const marginPct =
    margin != null && exportRevenue != null && exportRevenue > 0
      ? margin / exportRevenue
      : null

  return {
    baseImportCost,
    baseExportRevenue,
    extraImportCost,
    lostRevenue,
    importCost,
    exportRevenue,
    margin,
    marginPct,
    coverages,
    incomplete: incomplete || plan.incomplete,
  }
}
