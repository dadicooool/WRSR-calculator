import { useEffect, useMemo, useState } from 'react'
import type {
  Building,
  Currency,
  Lang,
  PriceMode,
  Resource,
} from '../engine/types'
import {
  formatMoney,
  formatNumber,
  formatPercent,
  formatRate,
  resourceName,
} from '../engine/prices'
import { computeTransform, type TransformResult, type TransformWarning } from '../engine/trade'
import type { TransformScenarioLine } from '../engine/scenario'
import type { TranslationKey } from '../i18n'
import { ProductRanking } from './ProductRanking'
import { ResourceBadge } from './ResourceBadge'

const BUILDING_CATEGORY_ORDER = [
  'farming',
  'food_goods',
  'construction',
  'chemicals_oil',
  'mining_metal',
  'nuclear',
]

interface Props {
  buildings: Building[]
  resources: Resource[]
  resourceById: Map<string, Resource>
  buildingById: Map<string, Building>
  lang: Lang
  currency: Currency
  buyMultiplier: number
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
  onAddToScenario: (line: TransformScenarioLine) => void
}

function buildingName(building: Building, lang: Lang): string {
  return lang === 'fr' ? building.nameFr : building.nameEn
}

function warningText(
  warning: TransformWarning,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
  resourceById: Map<string, Resource>,
  lang: Lang,
): string {
  const key = `transform.warning.${warning.code}` as TranslationKey
  const resource = warning.resourceId ? resourceById.get(warning.resourceId) : null
  return t(key, {
    resource: resource ? resourceName(resource, lang) : warning.resourceId ?? '?',
  })
}

export function TransformCalculator({
  buildings,
  resources,
  resourceById,
  buildingById,
  lang,
  currency,
  buyMultiplier,
  t,
  onAddToScenario,
}: Props) {
  const [buildingId, setBuildingId] = useState('food_factory')
  const [mode, setMode] = useState<'output' | 'buildings'>('buildings')
  const [amount, setAmount] = useState('1')
  const [outputResourceId, setOutputResourceId] = useState<string | null>('food')
  const [priceMode, setPriceMode] = useState<PriceMode>('buy')
  const [justAdded, setJustAdded] = useState(false)

  const building = buildingById.get(buildingId)
  const outputEntries = building ? Object.entries(building.outputs) : []
  const selectedOutputRate = outputResourceId
    ? building?.outputs[outputResourceId] ?? null
    : null

  const chooseBuilding = (id: string) => {
    const next = buildingById.get(id)
    setBuildingId(id)
    const firstOutput =
      next && Object.entries(next.outputs).find(([, value]) => value != null)?.[0]
    setOutputResourceId(firstOutput ?? null)
    setAmount('1')
  }

  const chooseMode = (nextMode: 'output' | 'buildings') => {
    setMode(nextMode)
    if (nextMode === 'buildings') {
      setAmount('1')
    } else {
      setAmount(String(selectedOutputRate ?? 1))
    }
  }

  const chooseOutput = (id: string) => {
    setOutputResourceId(id)
    if (mode === 'output') {
      const rate = building?.outputs[id]
      setAmount(String(rate ?? 1))
    }
  }

  const amountNumber = Number(amount.replace(',', '.'))
  const result: TransformResult | null = useMemo(() => {
    if (!building) return null
    return computeTransform({
      building,
      resourceById,
      currency,
      priceMode,
      buyMultiplier,
      mode,
      amount: Number.isFinite(amountNumber) ? amountNumber : 0,
      outputResourceId,
    })
  }, [building, resourceById, currency, priceMode, buyMultiplier, mode, amountNumber, outputResourceId])

  useEffect(() => {
    if (!justAdded) return
    const timer = window.setTimeout(() => setJustAdded(false), 2500)
    return () => window.clearTimeout(timer)
  }, [justAdded])

  const canAdd =
    !!result &&
    result.buildingCount != null &&
    result.buildingCount > 0 &&
    Number.isFinite(amountNumber) &&
    amountNumber > 0

  const addToScenario = () => {
    if (!building || !canAdd) return
    onAddToScenario({
      id: crypto.randomUUID(),
      kind: 'transform',
      buildingId: building.id,
      mode,
      outputResourceId,
      amount: amountNumber,
      currency,
      priceMode,
    })
    setJustAdded(true)
  }

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h2>{t('transform.title')}</h2>
          <p className="muted">{t('transform.subtitle')}</p>
        </div>
        <span className={`pill pill--currency pill--${currency.toLowerCase()}`}>{currency}</span>
      </header>

      <ProductRanking
        buildings={buildings}
        resourceById={resourceById}
        lang={lang}
        currency={currency}
        buyMultiplier={buyMultiplier}
        priceMode={priceMode}
        t={t}
      />

      <div className="panel form-panel">
        <div className="form-grid">
          <label className="field field--wide">
            <span>{t('transform.building')}</span>
            <select value={buildingId} onChange={(event) => chooseBuilding(event.target.value)}>
              <option value="">{t('transform.selectBuilding')}</option>
              {BUILDING_CATEGORY_ORDER.map((category) => {
                const items = buildings.filter((item) => item.category === category)
                if (items.length === 0) return null
                return (
                  <optgroup
                    key={category}
                    label={t(`bcat.${category}` as TranslationKey)}
                  >
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {buildingName(item, lang)}
                      </option>
                    ))}
                  </optgroup>
                )
              })}
            </select>
          </label>

          <label className="field">
            <span>{t('transform.mode')}</span>
            <div className="segmented">
              <button
                type="button"
                className={mode === 'buildings' ? 'is-active' : undefined}
                onClick={() => chooseMode('buildings')}
              >
                {t('transform.modeBuildings')}
              </button>
              <button
                type="button"
                className={mode === 'output' ? 'is-active' : undefined}
                onClick={() => chooseMode('output')}
              >
                {t('transform.modeOutput')}
              </button>
            </div>
          </label>

          <label className="field">
            <span>
              {mode === 'output' ? t('transform.amountOutput') : t('transform.amountBuildings')}
            </span>
            <input
              type="number"
              min="0"
              step={mode === 'output' ? '0.1' : '0.1'}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>

          <label className="field">
            <span>{t('transform.outputResource')}</span>
            <select
              value={outputResourceId ?? ''}
              onChange={(event) => chooseOutput(event.target.value)}
              disabled={outputEntries.length <= 1}
            >
              {outputEntries.map(([id, rate]) => {
                const resource = resourceById.get(id)
                return (
                  <option key={id} value={id}>
                    {resource ? resourceName(resource, lang) : id}
                    {rate != null ? ` · ${formatNumber(rate, lang)} t/j` : ''}
                  </option>
                )
              })}
            </select>
          </label>

          <label className="field">
            <span>{t('transform.valuation')}</span>
            <select
              value={priceMode}
              onChange={(event) => setPriceMode(event.target.value as PriceMode)}
            >
              <option value="buy">{t('transform.valuationBuy')}</option>
              <option value="sell">{t('transform.valuationSell')}</option>
            </select>
          </label>
        </div>
        <p className="muted small">{t('transform.valuationHint')}</p>
      </div>

      {!result && <p className="empty-state">{t('transform.noResult')}</p>}

      {result && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-label">{t('transform.buildingCount')}</span>
              <strong>{formatNumber(result.buildingCount, lang, 3)}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('transform.revenue')}</span>
              <strong className="positive">{formatMoney(result.totalRevenue, currency, lang)}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('transform.cost')}</span>
              <strong>{formatMoney(result.totalCost, currency, lang)}</strong>
            </div>
            <div className="stat-card stat-card--accent">
              <span className="stat-label">{t('transform.margin')}</span>
              <strong className={result.margin >= 0 ? 'positive' : 'negative'}>
                {formatMoney(result.margin, currency, lang)}
              </strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('transform.marginPct')}</span>
              <strong>{formatPercent(result.marginPct, lang)}</strong>
            </div>
          </div>

          {result.incomplete && (
            <p className="notice notice--warning">{t('common.incomplete')} : {t('common.missingData')}</p>
          )}

          {result.warnings.length > 0 && (
            <div className="notice notice--warning">
              <strong>{t('common.warnings')}</strong>
              <ul>
                {result.warnings.map((warning, index) => (
                  <li key={`${warning.code}-${warning.resourceId ?? index}`}>
                    {warningText(warning, t, resourceById, lang)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="two-columns">
            <div className="panel">
              <h3>{t('transform.inputs')}</h3>
              <div className="table-wrap table-wrap--plain">
                <table className="data-table data-table--compact">
                  <thead>
                    <tr>
                      <th>{t('common.resource')}</th>
                      <th className="numeric">{t('transform.ratePerDay')}</th>
                      <th className="numeric">{t('common.unitPrice')}</th>
                      <th className="numeric">{t('transform.value')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.inputs.map((line) => (
                      <tr key={line.resourceId}>
                        <td>
                          <div className="resource-cell">
                            <ResourceBadge resource={line.resource} lang={lang} size="sm" />
                            <span>
                              {line.resource ? resourceName(line.resource, lang) : line.resourceId}
                            </span>
                          </div>
                        </td>
                        <td className="numeric">{formatRate(line.rate, lang)}</td>
                        <td className={`numeric ${line.unitPrice != null && line.unitPrice < 0 ? 'negative' : ''}`}>
                          {formatMoney(line.unitPrice, currency, lang)}
                        </td>
                        <td className="numeric">{formatMoney(line.value, currency, lang)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="panel">
              <h3>{t('transform.outputs')}</h3>
              <div className="table-wrap table-wrap--plain">
                <table className="data-table data-table--compact">
                  <thead>
                    <tr>
                      <th>{t('common.resource')}</th>
                      <th className="numeric">{t('transform.ratePerDay')}</th>
                      <th className="numeric">{t('common.unitPrice')}</th>
                      <th className="numeric">{t('transform.value')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.outputs.map((line) => (
                      <tr key={line.resourceId}>
                        <td>
                          <div className="resource-cell">
                            <ResourceBadge resource={line.resource} lang={lang} size="sm" />
                            <span>
                              {line.resource ? resourceName(line.resource, lang) : line.resourceId}
                            </span>
                          </div>
                        </td>
                        <td className="numeric">{formatRate(line.rate, lang)}</td>
                        <td className={`numeric ${line.unitPrice != null && line.unitPrice < 0 ? 'negative' : ''}`}>
                          {formatMoney(line.unitPrice, currency, lang)}
                        </td>
                        <td className="numeric">{formatMoney(line.value, currency, lang)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="panel">
            <h3>{t('transform.physical')}</h3>
            <div className="stat-grid stat-grid--small">
              <div className="stat-card">
                <span className="stat-label">{t('common.workers')}</span>
                <strong>{formatNumber(result.workers, lang, 1)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('common.power')}</span>
                <strong>{formatNumber(result.power, lang, 1)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('common.water')}</span>
                <strong>{formatNumber(result.water, lang, 1)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('transform.perBuilding')}</span>
                <strong>{formatMoney(result.marginPerBuilding, currency, lang)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('transform.perWorker')}</span>
                <strong>{formatMoney(result.marginPerWorker, currency, lang)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('transform.perTon')}</span>
                <strong>{formatMoney(result.marginPerTon, currency, lang)}</strong>
              </div>
            </div>
            <p className="muted small">{t('transform.formulaText')}</p>
          </div>

          <div className="action-row">
            <button type="button" className="button button--primary" onClick={addToScenario} disabled={!canAdd}>
              {t('transform.addToScenario')}
            </button>
            {justAdded && <span className="success-text">{t('transform.added')}</span>}
          </div>
        </>
      )}
    </section>
  )
}
