import type { Building, Resource } from './types'
import { buyPrice, sellPrice } from './prices'
import {
  buildProducerMap,
  computeRawResources,
  createCostModel,
  type ChainContext,
} from './chain'

const EPSILON = 1e-9
const MAX_ITERATIONS = 60

export type CityContext = ChainContext

export type CityTargetMode = 'output' | 'buildings'

export interface CityTarget {
  id: string
  productId: string
  producerId: string
  mode: CityTargetMode
  /** Output tonnes/day in `output` mode, building count in `buildings` mode. */
  amount: number
}

export type CityWarningCode =
  | 'missingRate'
  | 'missingPrice'
  | 'cycle'
  | 'noProducer'
  | 'invalidTarget'

export interface CityWarning {
  code: CityWarningCode
  resourceId?: string
  buildingId?: string
  targetId?: string
}

export type CityResourceRole = 'import' | 'export' | 'byproduct' | 'intermediate'

export interface CityBuildingRow {
  buildingId: string
  building: Building
  /** Fractional requirement before rounding to whole buildings. */
  required: number
  /** Whole buildings actually built. */
  installed: number
  utilization: number | null
  workers: number | null
  power: number | null
  water: number | null
  isTarget: boolean
}

export interface CityResourceRow {
  resourceId: string
  resource: Resource | undefined
  consumed: number
  produced: number
  net: number
  imported: number
  exported: number
  unitBuy: number | null
  unitSell: number | null
  importCost: number | null
  exportRevenue: number | null
  role: CityResourceRole
}

export interface CityPlan {
  targets: CityTarget[]
  buildings: CityBuildingRow[]
  resources: CityResourceRow[]
  imports: CityResourceRow[]
  exports: CityResourceRow[]
  totalBuildings: number
  workers: number | null
  power: number | null
  water: number | null
  importCost: number | null
  exportRevenue: number | null
  margin: number | null
  marginPct: number | null
  incomplete: boolean
  warnings: CityWarning[]
}

export interface CityOptions {
  allowedBuildings?: ReadonlySet<string>
  /** Round every building type up to a whole building (default true). */
  integerBuildings?: boolean
  /** Build farms/mines for zero-input resources instead of importing them. */
  buildRaw?: boolean
}

export interface CityProject {
  name: string
  targets: CityTarget[]
  populationMode: 'workers' | 'manual'
  population: number | null
  employmentRate: number
  /** When true, farms and mines are planned instead of imported. */
  buildRaw?: boolean
}

export function createCityTargetId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `target-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function emptyCityProject(lang: 'fr' | 'en' = 'en'): CityProject {
  return {
    name: lang === 'fr' ? 'Ma ville' : 'My city',
    targets: [],
    populationMode: 'workers',
    population: null,
    employmentRate: 0.5,
    buildRaw: false,
  }
}

export function isCityProject(value: unknown): value is CityProject {
  if (!value || typeof value !== 'object') return false
  const project = value as Partial<CityProject>
  if (typeof project.name !== 'string') return false
  if (!Array.isArray(project.targets)) return false
  if (project.populationMode !== 'workers' && project.populationMode !== 'manual') {
    return false
  }
  if (
    project.population != null &&
    (!Number.isFinite(project.population) || project.population < 0)
  ) {
    return false
  }
  if (
    project.employmentRate != null &&
    (!Number.isFinite(project.employmentRate) || project.employmentRate <= 0)
  ) {
    return false
  }
  if (project.buildRaw != null && typeof project.buildRaw !== 'boolean') {
    return false
  }
  return project.targets.every((target) => {
    if (!target || typeof target !== 'object') return false
    const entry = target as Partial<CityTarget>
    return (
      typeof entry.id === 'string' &&
      typeof entry.productId === 'string' &&
      typeof entry.producerId === 'string' &&
      (entry.mode === 'output' || entry.mode === 'buildings') &&
      typeof entry.amount === 'number' &&
      Number.isFinite(entry.amount) &&
      entry.amount > 0
    )
  })
}

function selectBuildings(context: CityContext, options?: CityOptions): Building[] {
  const allowed = options?.allowedBuildings
  if (!allowed) return context.buildings
  return context.buildings.filter((building) => allowed.has(building.id))
}

function addWarning(
  warnings: CityWarning[],
  warning: CityWarning,
): void {
  if (
    !warnings.some(
      (entry) =>
        entry.code === warning.code &&
        entry.resourceId === warning.resourceId &&
        entry.buildingId === warning.buildingId &&
        entry.targetId === warning.targetId,
    )
  ) {
    warnings.push(warning)
  }
}

function sumNullable(
  rows: CityBuildingRow[],
  field: 'workers' | 'power' | 'water',
): number | null {
  let total = 0
  for (const row of rows) {
    const value = row[field]
    if (value == null) return null
    total += value
  }
  return total
}

/**
 * Aggregate several production targets into one city-wide plan.
 *
 * Every resource is produced by a single chosen building type, and building
 * counts are stored once per type. Two chains that share an upstream steel mill
 * therefore require one mill sized for the combined consumption, not two mills:
 * that is what makes this different from summing independent chains.
 */
export function computeCityPlan(
  context: CityContext,
  targets: CityTarget[],
  options?: CityOptions,
): CityPlan {
  const availableBuildings = selectBuildings(context, options)
  const producers = buildProducerMap(availableBuildings)
  const buildingById = new Map(
    availableBuildings.map((building) => [building.id, building]),
  )
  const { raw, chooseProducer } = createCostModel(context, producers)
  const warnings: CityWarning[] = []

  const counts = new Map<string, number>()
  const targetBuildingIds = new Set<string>()
  const targetProductIds = new Set<string>()

  // Upstream selection normally follows the cheapest producer. Zero-input
  // extractors and farms are "raw" for the chain calculator, so the city plan
  // imports them unless the user explicitly asks to build them.
  const chooseUpstream = (resourceId: string): Building | null => {
    const chosen = chooseProducer(resourceId)
    if (chosen) return chosen
    if (!options?.buildRaw || !raw.has(resourceId)) return null
    let best: Building | null = null
    let bestRate = 0
    for (const building of producers.get(resourceId) ?? []) {
      const rate = building.outputs[resourceId]
      if (rate == null || rate <= 0) continue
      if (best == null || rate > bestRate) {
        best = building
        bestRate = rate
      }
    }
    return best
  }

  for (const target of targets) {
    const producer = buildingById.get(target.producerId)
    if (!producer) {
      addWarning(warnings, { code: 'invalidTarget', targetId: target.id })
      continue
    }
    const outputRate = producer.outputs[target.productId]
    if (outputRate == null || outputRate <= 0) {
      addWarning(warnings, {
        code: 'invalidTarget',
        targetId: target.id,
        resourceId: target.productId,
        buildingId: target.producerId,
      })
      continue
    }
    if (!Number.isFinite(target.amount) || target.amount <= 0) {
      addWarning(warnings, { code: 'invalidTarget', targetId: target.id })
      continue
    }

    const required =
      target.mode === 'buildings' ? target.amount : target.amount / outputRate
    if (!Number.isFinite(required) || required <= 0) {
      addWarning(warnings, { code: 'invalidTarget', targetId: target.id })
      continue
    }

    counts.set(producer.id, (counts.get(producer.id) ?? 0) + required)
    targetBuildingIds.add(producer.id)
    targetProductIds.add(target.productId)
  }

  // Fixed point: consuming a resource adds enough upstream capacity to make it,
  // which in turn consumes more resources. Counts only grow, so it converges for
  // a DAG; MAX_ITERATIONS guards against cyclic building data.
  let converged = false
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration += 1) {
    const consumed = new Map<string, number>()
    for (const [buildingId, count] of counts) {
      const building = buildingById.get(buildingId)
      if (!building) continue
      for (const [resourceId, rate] of Object.entries(building.inputs)) {
        if (rate == null) {
          addWarning(warnings, { code: 'missingRate', resourceId, buildingId })
          continue
        }
        if (rate <= 0) continue
        consumed.set(resourceId, (consumed.get(resourceId) ?? 0) + rate * count)
      }
    }

    let changed = false
    for (const [resourceId, amount] of consumed) {
      if (raw.has(resourceId) && !options?.buildRaw) continue
      const upstream = chooseUpstream(resourceId)
      if (!upstream) {
        addWarning(warnings, { code: 'noProducer', resourceId })
        continue
      }
      const outputRate = upstream.outputs[resourceId]
      if (outputRate == null || outputRate <= 0) {
        addWarning(warnings, { code: 'missingRate', resourceId, buildingId: upstream.id })
        continue
      }
      const required = amount / outputRate
      const current = counts.get(upstream.id) ?? 0
      if (required > current + EPSILON) {
        counts.set(upstream.id, required)
        changed = true
      }
    }

    if (!changed) {
      converged = true
      break
    }
  }
  if (!converged) addWarning(warnings, { code: 'cycle' })

  const installedCounts = new Map<string, number>()
  const integerBuildings = options?.integerBuildings !== false
  for (const [buildingId, count] of counts) {
    if (count <= EPSILON) continue
    installedCounts.set(
      buildingId,
      integerBuildings ? Math.max(1, Math.ceil(count - EPSILON)) : count,
    )
  }

  const consumedAmounts = new Map<string, number>()
  const producedAmounts = new Map<string, number>()
  for (const [buildingId, count] of installedCounts) {
    const building = buildingById.get(buildingId)
    if (!building) continue
    for (const [resourceId, rate] of Object.entries(building.inputs)) {
      if (rate == null) continue
      if (rate <= 0) continue
      consumedAmounts.set(
        resourceId,
        (consumedAmounts.get(resourceId) ?? 0) + rate * count,
      )
    }
    for (const [resourceId, rate] of Object.entries(building.outputs)) {
      if (rate == null) {
        addWarning(warnings, { code: 'missingRate', resourceId, buildingId })
        continue
      }
      if (rate <= 0) continue
      producedAmounts.set(
        resourceId,
        (producedAmounts.get(resourceId) ?? 0) + rate * count,
      )
    }
  }

  const buildingRows: CityBuildingRow[] = []
  for (const [buildingId, count] of counts) {
    if (count <= EPSILON) continue
    const building = buildingById.get(buildingId)
    if (!building) continue
    const installed = installedCounts.get(buildingId) ?? count
    buildingRows.push({
      buildingId,
      building,
      required: count,
      installed,
      utilization: installed > 0 ? count / installed : null,
      workers: building.workers == null ? null : building.workers * installed,
      power: building.power == null ? null : building.power * installed,
      water: building.water == null ? null : building.water * installed,
      isTarget: targetBuildingIds.has(buildingId),
    })
  }
  buildingRows.sort((a, b) => {
    if (a.isTarget !== b.isTarget) return a.isTarget ? -1 : 1
    return b.installed - a.installed
  })

  const resourceIds = new Set<string>([
    ...consumedAmounts.keys(),
    ...producedAmounts.keys(),
  ])
  const rows: CityResourceRow[] = []
  for (const resourceId of resourceIds) {
    const consumed = consumedAmounts.get(resourceId) ?? 0
    const produced = producedAmounts.get(resourceId) ?? 0
    if (consumed <= EPSILON && produced <= EPSILON) continue

    const resource = context.resourceById.get(resourceId)
    const net = produced - consumed
    const imported = net < -EPSILON ? -net : 0
    const exported = net > EPSILON ? net : 0
    const unitBuy = resource ? buyPrice(resource, context.currency) : null
    const unitSell = resource ? sellPrice(resource, context.currency) : null

    let importCost: number | null = null
    let exportRevenue: number | null = null
    let role: CityResourceRole = 'intermediate'

    if (imported > EPSILON) {
      role = 'import'
      if (unitBuy == null) {
        addWarning(warnings, { code: 'missingPrice', resourceId })
      } else {
        importCost = imported * unitBuy
      }
    } else if (exported > EPSILON) {
      role = targetProductIds.has(resourceId) ? 'export' : 'byproduct'
      if (unitSell == null) {
        addWarning(warnings, { code: 'missingPrice', resourceId })
      } else {
        exportRevenue = exported * unitSell
      }
    }

    rows.push({
      resourceId,
      resource,
      consumed,
      produced,
      net,
      imported,
      exported,
      unitBuy,
      unitSell,
      importCost,
      exportRevenue,
      role,
    })
  }
  rows.sort((a, b) => Math.abs(b.net) - Math.abs(a.net))

  const imports = rows.filter((row) => row.role === 'import')
  const exports = rows.filter(
    (row) => row.role === 'export' || row.role === 'byproduct',
  )

  const importCost = imports.some((row) => row.importCost == null)
    ? null
    : imports.reduce((sum, row) => sum + (row.importCost ?? 0), 0)
  const exportRevenue = exports.some((row) => row.exportRevenue == null)
    ? null
    : exports.reduce((sum, row) => sum + (row.exportRevenue ?? 0), 0)
  const margin =
    importCost != null && exportRevenue != null
      ? exportRevenue - importCost
      : null
  const marginPct =
    margin != null && exportRevenue != null && exportRevenue > 0
      ? margin / exportRevenue
      : null

  const totalBuildings = buildingRows.reduce(
    (sum, row) => sum + row.installed,
    0,
  )
  const workers = sumNullable(buildingRows, 'workers')
  const power = sumNullable(buildingRows, 'power')
  const water = sumNullable(buildingRows, 'water')

  return {
    targets,
    buildings: buildingRows,
    resources: rows,
    imports,
    exports,
    totalBuildings,
    workers,
    power,
    water,
    importCost,
    exportRevenue,
    margin,
    marginPct,
    incomplete:
      warnings.length > 0 ||
      margin == null ||
      workers == null ||
      power == null ||
      water == null,
    warnings,
  }
}

/** Convenience helper: quantity of a produced resource in the plan. */
export function producedAmount(plan: CityPlan, resourceId: string): number {
  return plan.resources.find((row) => row.resourceId === resourceId)?.produced ?? 0
}
