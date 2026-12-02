import type { Building, Currency, PriceMode, Resource } from './types'
import { priceFor, sellPrice } from './prices'

export type TransformMode = 'output' | 'buildings'

export type TransformWarningCode =
  | 'invalidAmount'
  | 'missingOutputSelection'
  | 'missingOutputRate'
  | 'missingInputRate'
  | 'missingOutputPrice'
  | 'missingInputPrice'
  | 'negativePrice'
  | 'missingWorkers'
  | 'missingPower'
  | 'missingWater'
  | 'steelRatio'

export interface TransformWarning {
  code: TransformWarningCode
  resourceId?: string
}

export interface FlowLine {
  resourceId: string
  resource: Resource | undefined
  rate: number | null
  unitPrice: number | null
  value: number | null
}

export interface TransformOptions {
  building: Building
  resourceById: Map<string, Resource>
  currency: Currency
  priceMode: PriceMode
  buyMultiplier: number
  mode: TransformMode
  amount: number
  outputResourceId?: string | null
}

export interface TransformResult {
  building: Building
  buildingCount: number | null
  outputResourceId: string | null
  outputs: FlowLine[]
  inputs: FlowLine[]
  totalRevenue: number
  totalCost: number
  margin: number
  marginPct: number | null
  marginPerBuilding: number | null
  marginPerWorker: number | null
  marginPerTon: number | null
  workers: number | null
  power: number | null
  water: number | null
  incomplete: boolean
  warnings: TransformWarning[]
}

export function computeTransform(options: TransformOptions): TransformResult {
  const {
    building,
    resourceById,
    currency,
    priceMode,
    buyMultiplier,
    mode,
    amount,
    outputResourceId,
  } = options

  const warnings: TransformWarning[] = []
  const addWarning = (code: TransformWarningCode, resourceId?: string) => {
    if (!warnings.some((w) => w.code === code && w.resourceId === resourceId)) {
      warnings.push({ code, resourceId })
    }
  }

  let buildingCount: number | null = null
  if (!Number.isFinite(amount) || amount <= 0) {
    addWarning('invalidAmount')
  } else if (mode === 'buildings') {
    buildingCount = amount
  } else {
    const rate = outputResourceId ? building.outputs[outputResourceId] : null
    if (!outputResourceId) {
      addWarning('missingOutputSelection')
    } else if (rate == null || rate <= 0) {
      addWarning('missingOutputRate', outputResourceId)
    } else {
      buildingCount = amount / rate
    }
  }

  if (building.id === 'steel_mill') addWarning('steelRatio')

  const inputs: FlowLine[] = Object.entries(building.inputs).map(
    ([resourceId, ratePerBuilding]) => {
      const resource = resourceById.get(resourceId)
      const rate =
        ratePerBuilding == null || buildingCount == null
          ? null
          : ratePerBuilding * buildingCount
      if (ratePerBuilding == null) addWarning('missingInputRate', resourceId)
      const unitPrice = resource
        ? priceFor(resource, currency, priceMode, buyMultiplier)
        : null
      if (!resource || unitPrice == null) addWarning('missingInputPrice', resourceId)
      if (unitPrice != null && unitPrice < 0) addWarning('negativePrice', resourceId)
      const value = rate != null && unitPrice != null ? rate * unitPrice : null
      return { resourceId, resource, rate, unitPrice, value }
    },
  )

  const outputs: FlowLine[] = Object.entries(building.outputs).map(
    ([resourceId, ratePerBuilding]) => {
      const resource = resourceById.get(resourceId)
      const rate =
        ratePerBuilding == null || buildingCount == null
          ? null
          : ratePerBuilding * buildingCount
      if (ratePerBuilding == null) addWarning('missingOutputRate', resourceId)
      const unitPrice = resource ? sellPrice(resource, currency) : null
      if (!resource || unitPrice == null) addWarning('missingOutputPrice', resourceId)
      if (unitPrice != null && unitPrice < 0) addWarning('negativePrice', resourceId)
      const value = rate != null && unitPrice != null ? rate * unitPrice : null
      return { resourceId, resource, rate, unitPrice, value }
    },
  )

  const workers =
    building.workers == null || buildingCount == null
      ? null
      : building.workers * buildingCount
  const power =
    building.power == null || buildingCount == null
      ? null
      : building.power * buildingCount
  const water =
    building.water == null || buildingCount == null
      ? null
      : building.water * buildingCount

  if (building.workers == null) addWarning('missingWorkers')
  if (building.power == null) addWarning('missingPower')
  if (building.water == null) addWarning('missingWater')

  const totalRevenue = outputs.reduce((sum, line) => sum + (line.value ?? 0), 0)
  const totalCost = inputs.reduce((sum, line) => sum + (line.value ?? 0), 0)
  const margin = totalRevenue - totalCost
  const incomplete =
    buildingCount == null ||
    inputs.some((line) => line.value == null) ||
    outputs.some((line) => line.value == null)

  const marginPct = totalRevenue !== 0 ? margin / totalRevenue : null
  const marginPerBuilding =
    buildingCount != null && buildingCount > 0 ? margin / buildingCount : null
  const marginPerWorker =
    workers != null && workers > 0 ? margin / workers : null
  const mainOutput = outputs.find((line) => line.resourceId === outputResourceId)
  const marginPerTon =
    mainOutput?.rate != null && mainOutput.rate > 0
      ? margin / mainOutput.rate
      : null

  return {
    building,
    buildingCount,
    outputResourceId: outputResourceId ?? null,
    outputs,
    inputs,
    totalRevenue,
    totalCost,
    margin,
    marginPct,
    marginPerBuilding,
    marginPerWorker,
    marginPerTon,
    workers,
    power,
    water,
    incomplete,
    warnings,
  }
}
