import type { Building, Currency, PriceMode, Resource } from './types'
import { priceFor, sellPrice } from './prices'

const EPSILON = 1e-9
const MAX_ITERATIONS = 60

/** Game months are 30 days long: used to project daily margins onto a month. */
export const DAYS_PER_MONTH = 30

export type ChainResourceRole = 'import' | 'export' | 'byproduct' | 'intermediate'

export type ChainWarningCode =
  | 'missingRate'
  | 'missingPrice'
  | 'cycle'
  | 'noProducer'

export interface ChainWarning {
  code: ChainWarningCode
  resourceId?: string
}

export interface ChainContext {
  buildings: Building[]
  resourceById: Map<string, Resource>
  currency: Currency
  priceMode: PriceMode
  buyMultiplier: number
}

export interface ChainOptions {
  /**
   * When set, only these buildings can produce. Resources whose producers are
   * all locked are imported at the buy price, without a warning: the data is
   * known, the building is simply not available yet.
   */
  allowedBuildings?: ReadonlySet<string>
}

function selectBuildings(context: ChainContext, options?: ChainOptions): Building[] {
  const allowed = options?.allowedBuildings
  if (!allowed) return context.buildings
  return context.buildings.filter((building) => allowed.has(building.id))
}

export interface ChainResourceNode {
  kind: 'resource'
  key: string
  resourceId: string
  resource: Resource | undefined
  amount: number | null
  unitPrice: number | null
  value: number | null
  role: ChainResourceRole
  column: number
}

export interface ChainBuildingNode {
  kind: 'building'
  key: string
  buildingId: string
  building: Building
  count: number
  column: number
}

export type ChainNode = ChainResourceNode | ChainBuildingNode

export interface ChainEdge {
  id: string
  from: string
  to: string
  resourceId: string
  rate: number | null
}

export interface ChainResult {
  productId: string
  producerId: string
  producer: Building
  productRate: number | null
  nodes: ChainNode[]
  edges: ChainEdge[]
  imports: ChainResourceNode[]
  exports: ChainResourceNode[]
  importCost: number | null
  exportRevenue: number | null
  margin: number | null
  marginPct: number | null
  productMargin: number | null
  productMarginPct: number | null
  productMarginPerTon: number | null
  totalBuildings: number
  incomplete: boolean
  warnings: ChainWarning[]
}

export interface ProductRankingRow {
  productId: string
  resource: Resource
  producer: Building
  outputRate: number | null
  /** Chain margin (exports − imports) divided by the total number of buildings, per day. */
  marginPerBuilding: number | null
  /** marginPerBuilding projected over a 30-day month. */
  marginPerMonth: number | null
  /** Margin attributed to this product for one final building. */
  productMargin: number | null
  marginPct: number | null
  marginPerTon: number | null
  totalBuildings: number
  incomplete: boolean
}

function buildProducerMap(buildings: Building[]): Map<string, Building[]> {
  const producers = new Map<string, Building[]>()
  for (const building of buildings) {
    for (const resourceId of Object.keys(building.outputs)) {
      const list = producers.get(resourceId) ?? []
      list.push(building)
      producers.set(resourceId, list)
    }
  }
  return producers
}

function computeRawResources(
  contextualResources: Map<string, Resource>,
  producers: Map<string, Building[]>,
): Set<string> {
  const raw = new Set<string>()
  for (const resource of contextualResources.values()) {
    const list = producers.get(resource.id) ?? []
    if (list.length === 0 || list.every((building) => Object.keys(building.inputs).length === 0)) {
      raw.add(resource.id)
    }
  }
  return raw
}

export function rawResourceIds(
  context: ChainContext,
  options?: ChainOptions,
): Set<string> {
  const producers = buildProducerMap(selectBuildings(context, options))
  return computeRawResources(context.resourceById, producers)
}

interface CostModel {
  raw: Set<string>
  chooseProducer: (resourceId: string) => Building | null
}

function createCostModel(
  context: ChainContext,
  producers: Map<string, Building[]>,
): CostModel {
  const raw = computeRawResources(context.resourceById, producers)
  const unitCostMemo = new Map<string, number | null>()
  const visiting = new Set<string>()

  const importUnitCost = (resourceId: string): number | null => {
    const resource = context.resourceById.get(resourceId)
    if (!resource) return null
    return priceFor(resource, context.currency, context.priceMode, context.buyMultiplier)
  }

  function unitCost(resourceId: string): number | null {
    if (unitCostMemo.has(resourceId)) return unitCostMemo.get(resourceId) ?? null

    if (raw.has(resourceId) || (producers.get(resourceId)?.length ?? 0) === 0) {
      const price = importUnitCost(resourceId)
      unitCostMemo.set(resourceId, price)
      return price
    }

    if (visiting.has(resourceId)) return null
    visiting.add(resourceId)

    let best: number | null = null
    for (const building of producers.get(resourceId) ?? []) {
      const cost = buildingUnitCost(building, resourceId)
      if (cost == null || !Number.isFinite(cost)) continue
      if (best == null || cost < best) best = cost
    }

    visiting.delete(resourceId)
    if (best == null) best = importUnitCost(resourceId)
    unitCostMemo.set(resourceId, best)
    return best
  }

  function buildingUnitCost(building: Building, targetId: string): number | null {
    const targetRate = building.outputs[targetId]
    if (targetRate == null || targetRate <= 0) return null

    let inputCost = 0
    for (const [resourceId, rate] of Object.entries(building.inputs)) {
      if (rate == null) return null
      const cost = unitCost(resourceId)
      if (cost == null) return null
      inputCost += rate * cost
    }

    let totalRevenue = 0
    let targetRevenue = 0
    let totalOutputRate = 0
    for (const [outputId, rate] of Object.entries(building.outputs)) {
      if (rate == null || rate <= 0) continue
      totalOutputRate += rate
      const resource = context.resourceById.get(outputId)
      const price = resource ? sellPrice(resource, context.currency) : null
      if (price != null) totalRevenue += rate * price
      if (outputId === targetId) targetRevenue = price != null ? rate * price : 0
    }

    const share =
      totalRevenue > 0
        ? targetRevenue / totalRevenue
        : totalOutputRate > 0
          ? targetRate / totalOutputRate
          : null
    if (share == null || !Number.isFinite(share)) return null

    return (inputCost * share) / targetRate
  }

  function chooseProducer(resourceId: string): Building | null {
    if (raw.has(resourceId)) return null

    let best: Building | null = null
    let bestCost = Infinity
    for (const building of producers.get(resourceId) ?? []) {
      const rate = building.outputs[resourceId]
      if (rate == null || rate <= 0) continue
      const cost = buildingUnitCost(building, resourceId)
      if (cost == null || !Number.isFinite(cost)) continue

      if (best == null || cost < bestCost - EPSILON) {
        best = building
        bestCost = cost
      } else if (
        Math.abs(cost - bestCost) <= EPSILON &&
        rate > (best.outputs[resourceId] ?? 0)
      ) {
        best = building
      }
    }
    return best
  }

  return { raw, chooseProducer }
}

function hasOutput(building: Building, resourceId: string): boolean {
  return Object.prototype.hasOwnProperty.call(building.outputs, resourceId)
}

export function computeChain(
  context: ChainContext,
  productId: string,
  producerId: string,
  options?: ChainOptions,
): ChainResult | null {
  const availableBuildings = selectBuildings(context, options)
  const producers = buildProducerMap(availableBuildings)
  const buildingById = new Map(
    availableBuildings.map((building) => [building.id, building]),
  )
  const producer = buildingById.get(producerId)
  if (!producer || !hasOutput(producer, productId)) return null

  const { raw, chooseProducer } = createCostModel(context, producers)
  const warnings: ChainWarning[] = []
  const addWarning = (code: ChainWarningCode, resourceId?: string) => {
    if (!warnings.some((w) => w.code === code && w.resourceId === resourceId)) {
      warnings.push({ code, resourceId })
    }
  }

  const chosenProducers = new Map<string, Building | null>()
  const getProducer = (resourceId: string): Building | null => {
    if (chosenProducers.has(resourceId)) return chosenProducers.get(resourceId) ?? null
    const chosen = chooseProducer(resourceId)
    chosenProducers.set(resourceId, chosen)
    return chosen
  }

  // Fixed point: start with one final building and add upstream capacity until
  // every consumed resource has a producer. Counts only grow, so this converges
  // for a DAG. MAX_ITERATIONS guards against cyclic data.
  const counts = new Map<string, number>([[producer.id, 1]])
  let converged = false
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration += 1) {
    const consumed = new Map<string, number>()
    for (const [buildingId, count] of counts) {
      const building = buildingById.get(buildingId)
      if (!building) continue
      for (const [resourceId, rate] of Object.entries(building.inputs)) {
        if (rate == null) {
          addWarning('missingRate', resourceId)
          continue
        }
        if (rate <= 0) continue
        consumed.set(resourceId, (consumed.get(resourceId) ?? 0) + rate * count)
      }
    }

    let changed = false
    for (const [resourceId, amount] of consumed) {
      if (raw.has(resourceId)) continue
      const upstream = getProducer(resourceId)
      if (!upstream) continue
      const outputRate = upstream.outputs[resourceId]
      if (outputRate == null || outputRate <= 0) {
        addWarning('missingRate', resourceId)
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
  if (!converged) addWarning('cycle')

  const consumedAmounts = new Map<string, number>()
  const producedAmounts = new Map<string, number>()
  for (const [buildingId, count] of counts) {
    if (count <= EPSILON) continue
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
        addWarning('missingRate', resourceId)
        continue
      }
      if (rate <= 0) continue
      producedAmounts.set(
        resourceId,
        (producedAmounts.get(resourceId) ?? 0) + rate * count,
      )
    }
  }

  const importIds = new Set<string>()
  for (const [resourceId, amount] of consumedAmounts) {
    if (amount <= EPSILON) continue
    if (raw.has(resourceId)) {
      importIds.add(resourceId)
      continue
    }
    const upstream = getProducer(resourceId)
    if (!upstream) {
      importIds.add(resourceId)
      addWarning('noProducer', resourceId)
      continue
    }
    const outputRate = upstream.outputs[resourceId]
    if (outputRate == null || outputRate <= 0) {
      importIds.add(resourceId)
      addWarning('missingRate', resourceId)
    }
  }

  const columnMemo = new Map<string, number>()
  const columnVisiting = new Set<string>()

  function resourceColumn(resourceId: string): number {
    if (importIds.has(resourceId)) return 0
    const key = `res:${resourceId}`
    const cached = columnMemo.get(key)
    if (cached != null) return cached
    if (columnVisiting.has(key)) {
      addWarning('cycle', resourceId)
      return 0
    }
    const upstream = getProducer(resourceId)
    if (!upstream) return 0
    columnVisiting.add(key)
    const column = buildingColumn(upstream) + 1
    columnVisiting.delete(key)
    columnMemo.set(key, column)
    return column
  }

  function buildingColumn(building: Building): number {
    const key = `bld:${building.id}`
    const cached = columnMemo.get(key)
    if (cached != null) return cached
    if (columnVisiting.has(key)) {
      addWarning('cycle')
      return 0
    }
    columnVisiting.add(key)
    let inputColumn = 0
    for (const [resourceId, rate] of Object.entries(building.inputs)) {
      if (rate == null) continue
      inputColumn = Math.max(inputColumn, resourceColumn(resourceId))
    }
    columnVisiting.delete(key)
    const column = inputColumn + 1
    columnMemo.set(key, column)
    return column
  }

  const resourceNodes = new Map<string, ChainResourceNode>()
  const importNodes: ChainResourceNode[] = []
  const exportNodes: ChainResourceNode[] = []
  const resourceIds = new Set<string>([
    ...consumedAmounts.keys(),
    ...producedAmounts.keys(),
  ])

  for (const resourceId of resourceIds) {
    const consumed = consumedAmounts.get(resourceId) ?? 0
    const produced = producedAmounts.get(resourceId) ?? 0
    if (consumed <= EPSILON && produced <= EPSILON) continue

    const resource = context.resourceById.get(resourceId)
    let role: ChainResourceRole
    let amount: number
    let unitPrice: number | null = null
    let value: number | null = null

    if (importIds.has(resourceId)) {
      role = 'import'
      amount = consumed
      unitPrice = resource
        ? priceFor(resource, context.currency, context.priceMode, context.buyMultiplier)
        : null
      if (unitPrice == null) {
        addWarning('missingPrice', resourceId)
      } else {
        value = amount * unitPrice
      }
    } else if (produced - consumed > EPSILON) {
      role = resourceId === productId ? 'export' : 'byproduct'
      amount = produced - consumed
      unitPrice = resource ? sellPrice(resource, context.currency) : null
      if (unitPrice == null) {
        addWarning('missingPrice', resourceId)
      } else {
        value = amount * unitPrice
      }
    } else {
      role = 'intermediate'
      amount = produced
    }

    const node: ChainResourceNode = {
      kind: 'resource',
      key: `res:${resourceId}`,
      resourceId,
      resource,
      amount,
      unitPrice,
      value,
      role,
      column: resourceColumn(resourceId),
    }
    resourceNodes.set(resourceId, node)
    if (role === 'import') importNodes.push(node)
    if (role === 'export' || role === 'byproduct') exportNodes.push(node)
  }

  const buildingNodes: ChainBuildingNode[] = []
  for (const [buildingId, count] of counts) {
    if (count <= EPSILON) continue
    const building = buildingById.get(buildingId)
    if (!building) continue
    buildingNodes.push({
      kind: 'building',
      key: `bld:${buildingId}`,
      buildingId,
      building,
      count,
      column: buildingColumn(building),
    })
  }

  // Imports are laid out right before their first consumer so that arrows stay
  // short instead of crossing the whole diagram from the first column.
  const buildingColumns = new Map(
    buildingNodes.map((node) => [node.buildingId, node.column]),
  )
  const importColumns = new Map<string, number>()
  for (const [buildingId, count] of counts) {
    if (count <= EPSILON) continue
    const building = buildingById.get(buildingId)
    if (!building) continue
    const buildingColumnValue = buildingColumns.get(buildingId) ?? 0
    for (const [resourceId, rate] of Object.entries(building.inputs)) {
      if (rate == null || rate <= 0) continue
      if (!importIds.has(resourceId)) continue
      const column = Math.max(0, buildingColumnValue - 1)
      const current = importColumns.get(resourceId)
      if (current == null || column < current) importColumns.set(resourceId, column)
    }
  }
  for (const node of importNodes) {
    const column = importColumns.get(node.resourceId)
    if (column != null) node.column = column
  }

  const edges: ChainEdge[] = []
  for (const [buildingId, count] of counts) {
    if (count <= EPSILON) continue
    const building = buildingById.get(buildingId)
    if (!building) continue

    for (const [resourceId, rate] of Object.entries(building.inputs)) {
      if (rate == null || rate <= 0) continue
      edges.push({
        id: `in:${buildingId}:${resourceId}`,
        from: `res:${resourceId}`,
        to: `bld:${buildingId}`,
        resourceId,
        rate: rate * count,
      })
    }
    for (const [resourceId, rate] of Object.entries(building.outputs)) {
      if (rate == null || rate <= 0) continue
      edges.push({
        id: `out:${buildingId}:${resourceId}`,
        from: `bld:${buildingId}`,
        to: `res:${resourceId}`,
        resourceId,
        rate: rate * count,
      })
    }
  }

  const importCost =
    importNodes.length === 0
      ? 0
      : importNodes.some((node) => node.value == null)
        ? null
        : importNodes.reduce((sum, node) => sum + (node.value ?? 0), 0)
  const exportRevenue =
    exportNodes.length === 0
      ? null
      : exportNodes.some((node) => node.value == null)
        ? null
        : exportNodes.reduce((sum, node) => sum + (node.value ?? 0), 0)

  const margin =
    importCost != null && exportRevenue != null ? exportRevenue - importCost : null
  const marginPct =
    margin != null && exportRevenue != null && exportRevenue > 0
      ? margin / exportRevenue
      : null

  const productNode = resourceNodes.get(productId)
  const productAmount =
    productNode && productNode.role !== 'intermediate' ? productNode.amount : null
  const productRevenue =
    productNode && productNode.role === 'export' && productNode.value != null
      ? productNode.value
      : null
  const productMargin =
    productRevenue != null &&
    importCost != null &&
    exportRevenue != null &&
    exportRevenue > 0
      ? productRevenue - importCost * (productRevenue / exportRevenue)
      : null
  const productMarginPct =
    productMargin != null && productRevenue != null && productRevenue > 0
      ? productMargin / productRevenue
      : null
  const productMarginPerTon =
    productMargin != null && productAmount != null && productAmount > 0
      ? productMargin / productAmount
      : null

  const totalBuildings = Array.from(counts.values()).reduce(
    (sum, count) => sum + count,
    0,
  )

  return {
    productId,
    producerId,
    producer,
    productRate: productAmount,
    nodes: [...resourceNodes.values(), ...buildingNodes],
    edges,
    imports: importNodes,
    exports: exportNodes,
    importCost,
    exportRevenue,
    margin,
    marginPct,
    productMargin,
    productMarginPct,
    productMarginPerTon,
    totalBuildings,
    incomplete: margin == null || productAmount == null || warnings.length > 0,
    warnings,
  }
}

export function rankProducts(
  context: ChainContext,
  options?: ChainOptions,
): ProductRankingRow[] {
  const availableBuildings = selectBuildings(context, options)
  const producers = buildProducerMap(availableBuildings)
  const raw = computeRawResources(context.resourceById, producers)
  const productIds = new Set<string>()
  for (const building of availableBuildings) {
    for (const resourceId of Object.keys(building.outputs)) {
      productIds.add(resourceId)
    }
  }

  const rows: ProductRankingRow[] = []
  for (const productId of productIds) {
    if (raw.has(productId)) continue
    const resource = context.resourceById.get(productId)
    if (!resource) continue

    const variants = producers.get(productId) ?? []
    if (variants.length === 0) continue

    let bestChain: ChainResult | null = null
    let bestProducer: Building | null = null

    for (const variant of variants) {
      const chain = computeChain(context, productId, variant.id, options)
      if (!chain) continue
      if (!bestChain || !bestProducer) {
        bestChain = chain
        bestProducer = variant
        continue
      }

      const candidateMargin = perBuildingMargin(chain)
      const currentMargin = perBuildingMargin(bestChain)
      if (
        candidateMargin != null &&
        (currentMargin == null || candidateMargin > currentMargin)
      ) {
        bestChain = chain
        bestProducer = variant
      } else if (candidateMargin == null && currentMargin == null) {
        if (chain.warnings.length < bestChain.warnings.length) {
          bestChain = chain
          bestProducer = variant
        }
      }
    }

    if (!bestChain || !bestProducer) continue

    const marginPerBuilding = perBuildingMargin(bestChain)
    rows.push({
      productId,
      resource,
      producer: bestProducer,
      outputRate: bestProducer.outputs[productId] ?? null,
      marginPerBuilding,
      marginPerMonth:
        marginPerBuilding != null ? marginPerBuilding * DAYS_PER_MONTH : null,
      productMargin: bestChain.productMargin,
      marginPct: bestChain.productMarginPct,
      marginPerTon: bestChain.productMarginPerTon,
      totalBuildings: bestChain.totalBuildings,
      incomplete: bestChain.incomplete,
    })
  }

  return rows
}

function perBuildingMargin(chain: ChainResult): number | null {
  if (chain.margin == null || !Number.isFinite(chain.margin)) return null
  if (chain.totalBuildings <= 0) return null
  return chain.margin / chain.totalBuildings
}
