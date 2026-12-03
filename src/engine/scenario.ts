import type {
  Building,
  Currency,
  PriceMode,
  Resource,
} from './types'
import { buyPrice, sellPrice } from './prices'
import {
  computeTransform,
  type TransformMode,
  type TransformResult,
} from './trade'

export interface TransformScenarioLine {
  id: string
  kind: 'transform'
  buildingId: string
  mode: TransformMode
  outputResourceId: string | null
  amount: number
  currency: Currency
  priceMode: PriceMode
}

export interface TradeScenarioLine {
  id: string
  kind: 'import' | 'export'
  resourceId: string
  amount: number
  currency: Currency
}

export type ScenarioLine = TransformScenarioLine | TradeScenarioLine

export interface Scenario {
  id: string
  name: string
  lines: ScenarioLine[]
  createdAt: string
}

export interface LineResult {
  line: ScenarioLine
  currency: Currency
  revenue: number
  cost: number
  net: number
  workers: number
  power: number
  water: number
  incomplete: boolean
  transform?: TransformResult
}

export interface CurrencyTotals {
  revenue: number
  cost: number
  net: number
}

export interface ScenarioTotals {
  rub: CurrencyTotals
  usd: CurrencyTotals
  workers: number
  power: number
  water: number
  incomplete: boolean
  lineCount: number
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function emptyScenario(lang: 'fr' | 'en' = 'en'): Scenario {
  return {
    id: createId(),
    name: lang === 'fr' ? 'Nouveau scénario' : 'New scenario',
    lines: [],
    createdAt: new Date().toISOString(),
  }
}

export function computeScenarioLine(
  line: ScenarioLine,
  resourceById: Map<string, Resource>,
  buildingById: Map<string, Building>,
  buyMultiplier: number,
): LineResult {
  if (line.kind === 'transform') {
    const building = buildingById.get(line.buildingId)
    if (!building) {
      return {
        line,
        currency: line.currency,
        revenue: 0,
        cost: 0,
        net: 0,
        workers: 0,
        power: 0,
        water: 0,
        incomplete: true,
      }
    }
    const transform = computeTransform({
      building,
      resourceById,
      currency: line.currency,
      priceMode: line.priceMode,
      buyMultiplier,
      mode: line.mode,
      amount: line.amount,
      outputResourceId: line.outputResourceId,
    })
    return {
      line,
      currency: line.currency,
      revenue: transform.totalRevenue,
      cost: transform.totalCost,
      net: transform.margin,
      workers: transform.workers ?? 0,
      power: transform.power ?? 0,
      water: transform.water ?? 0,
      incomplete: transform.incomplete,
      transform,
    }
  }

  const resource = resourceById.get(line.resourceId)
  const amountValid = Number.isFinite(line.amount) && line.amount > 0
  if (!resource || !amountValid) {
    return {
      line,
      currency: line.currency,
      revenue: 0,
      cost: 0,
      net: 0,
      workers: 0,
      power: 0,
      water: 0,
      incomplete: true,
    }
  }

  if (line.kind === 'import') {
    const unit = buyPrice(resource, line.currency, buyMultiplier)
    const cost = unit == null ? 0 : unit * line.amount
    return {
      line,
      currency: line.currency,
      revenue: 0,
      cost,
      net: -cost,
      workers: 0,
      power: 0,
      water: 0,
      incomplete: unit == null,
    }
  }

  const unit = sellPrice(resource, line.currency)
  const revenue = unit == null ? 0 : unit * line.amount
  return {
    line,
    currency: line.currency,
    revenue,
    cost: 0,
    net: revenue,
    workers: 0,
    power: 0,
    water: 0,
    incomplete: unit == null,
  }
}

export function computeScenarioTotals(results: LineResult[]): ScenarioTotals {
  const totals: ScenarioTotals = {
    rub: { revenue: 0, cost: 0, net: 0 },
    usd: { revenue: 0, cost: 0, net: 0 },
    workers: 0,
    power: 0,
    water: 0,
    incomplete: false,
    lineCount: results.length,
  }

  for (const result of results) {
    const bucket = result.currency === 'RUB' ? totals.rub : totals.usd
    bucket.revenue += result.revenue
    bucket.cost += result.cost
    bucket.net += result.net
    totals.workers += result.workers
    totals.power += result.power
    totals.water += result.water
    if (result.incomplete) totals.incomplete = true
  }

  return totals
}
