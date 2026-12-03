import { describe, expect, it } from 'vitest'
import {
  SAVE_KEY_TO_RESOURCE,
  importSavePrices,
  parseStatsIni,
  savePricesToOverrides,
} from '../src/engine/saveImport'
import type { Resource } from '../src/engine/types'
import resourcesJson from '../src/data/resources.json'

const SAMPLE = `$STAT_RECORD 0
$DATE_DAY 1
$DATE_YEAR 1980
$Economy_PurchaseCostRUB
-------------
 steel 100.0 1.050000
 eletric 0.4 1.050000

$Economy_PurchaseCostUSD
-------------
 steel 120.0 1.050000

$Economy_SellCostRUB
-------------
 steel 90.0 0.950000
 rawgravel 5.0 0.950000

$Economy_SellCostUSD
-------------
 steel 110.0 0.950000

$STAT_RECORD 1
$DATE_DAY 25
$DATE_YEAR 1981
$Economy_PurchaseCostRUB
-------------
 steel 318.928253 1.050000
 usagewater -8.55 1.050000
 heat 1.05 1.050000

$Economy_PurchaseCostUSD
-------------
 steel 380.982697 1.050000

$Economy_SellCostRUB
-------------
 steel 288.554138 0.950000

$Economy_SellCostUSD
-------------
 steel 344.698639 0.950000

`

describe('parseStatsIni', () => {
  it('reads the last record and the first numeric column', () => {
    const parsed = parseStatsIni(SAMPLE)
    expect(parsed).not.toBeNull()
    if (!parsed) return

    expect(parsed.recordIndex).toBe(1)
    expect(parsed.day).toBe(25)
    expect(parsed.year).toBe(1981)

    const steel = parsed.prices.find((row) => row.key === 'steel')
    expect(steel?.resourceId).toBe('steel')
    expect(steel?.buyRub).toBeCloseTo(318.9283, 4)
    expect(steel?.buyUsd).toBeCloseTo(380.9827, 4)
    expect(steel?.sellRub).toBeCloseTo(288.5541, 4)
    expect(steel?.sellUsd).toBeCloseTo(344.6986, 4)

    // `usagewater` is the game key for sewage.
    expect(parsed.prices.find((row) => row.key === 'usagewater')?.resourceId).toBe(
      'sewage',
    )
  })

  it('keeps unknown keys but does not assign a resource id', () => {
    const parsed = parseStatsIni(SAMPLE)
    expect(parsed).not.toBeNull()
    if (!parsed) return
    expect(parsed.prices.find((row) => row.key === 'heat')?.resourceId).toBeNull()
  })

  it('returns null for text without price sections', () => {
    expect(parseStatsIni('hello')).toBeNull()
    expect(parseStatsIni('$STAT_RECORD 0\n$DATE_DAY 1\n')).toBeNull()
  })
})

describe('savePricesToOverrides', () => {
  it('builds overrides for mapped resources only', () => {
    const parsed = parseStatsIni(SAMPLE)
    expect(parsed).not.toBeNull()
    if (!parsed) return

    const result = savePricesToOverrides(parsed)
    expect(result.overrides.steel).toEqual({
      buyRub: 318.9283,
      buyUsd: 380.9827,
      sellRub: 288.5541,
      sellUsd: 344.6986,
    })
    expect(result.overrides.sewage).toEqual({ buyRub: -8.55 })
    expect(result.matched.some((row) => row.key === 'heat')).toBe(false)
    expect(result.unmatched.some((row) => row.key === 'heat')).toBe(true)
  })

  it('returns null when nothing can be imported', () => {
    expect(importSavePrices('not a save')).toBeNull()
  })
})

describe('mapping', () => {
  it('only targets resources that exist in the app data', () => {
    const resources = resourcesJson as unknown as Resource[]
    const ids = new Set(resources.map((resource) => resource.id))
    for (const [key, id] of Object.entries(SAVE_KEY_TO_RESOURCE)) {
      expect(ids.has(id), `${key} -> ${id}`).toBe(true)
    }
  })
})
