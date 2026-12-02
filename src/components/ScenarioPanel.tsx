import { useMemo, useRef, useState } from 'react'
import type {
  Building,
  Currency,
  Lang,
  Resource,
} from '../engine/types'
import {
  formatMoney,
  formatNumber,
  formatRate,
  resourceName,
} from '../engine/prices'
import {
  computeScenarioLine,
  computeScenarioTotals,
  createId,
  type CurrencyTotals,
  type Scenario,
  type ScenarioLine,
  type TradeScenarioLine,
} from '../engine/scenario'
import { isScenario, scenarioShareUrl } from '../engine/share'
import type { TranslationKey } from '../i18n'
import { ResourceBadge } from './ResourceBadge'

interface Props {
  scenario: Scenario
  onChange: (scenario: Scenario) => void
  buildings: Building[]
  resources: Resource[]
  resourceById: Map<string, Resource>
  buildingById: Map<string, Building>
  lang: Lang
  currency: Currency
  buyMultiplier: number
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}

function scenarioFileName(name: string): string {
  const safe = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `wrsr-scenario-${safe || 'scenario'}.json`
}

function TotalsCard({
  title,
  totals,
  currency,
  lang,
  t,
}: {
  title: string
  totals: CurrencyTotals
  currency: Currency
  lang: Lang
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}) {
  return (
    <div className="panel totals-card">
      <h4>{title}</h4>
      <dl className="totals-list">
        <div>
          <dt>{t('scenarios.revenue')}</dt>
          <dd>{formatMoney(totals.revenue, currency, lang)}</dd>
        </div>
        <div>
          <dt>{t('scenarios.cost')}</dt>
          <dd>{formatMoney(totals.cost, currency, lang)}</dd>
        </div>
        <div className="totals-net">
          <dt>{t('scenarios.net')}</dt>
          <dd className={totals.net >= 0 ? 'positive' : 'negative'}>
            {formatMoney(totals.net, currency, lang)}
          </dd>
        </div>
      </dl>
    </div>
  )
}

export function ScenarioPanel({
  scenario,
  onChange,
  buildings,
  resources,
  resourceById,
  buildingById,
  lang,
  currency,
  buyMultiplier,
  t,
}: Props) {
  const [tradeResourceId, setTradeResourceId] = useState('crops')
  const [direction, setDirection] = useState<'import' | 'export'>('import')
  const [tradeAmount, setTradeAmount] = useState('10')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const results = useMemo(
    () =>
      scenario.lines.map((line) =>
        computeScenarioLine(line, resourceById, buildingById, buyMultiplier),
      ),
    [scenario.lines, resourceById, buildingById, buyMultiplier],
  )
  const totals = useMemo(() => computeScenarioTotals(results), [results])

  const hasRub = results.some((result) => result.currency === 'RUB')
  const hasUsd = results.some((result) => result.currency === 'USD')

  const tradeableResources = useMemo(
    () =>
      resources
        .filter((resource) => resource.tradeable)
        .sort((a, b) => resourceName(a, lang).localeCompare(resourceName(b, lang))),
    [resources, lang],
  )

  const lineDescription = (line: ScenarioLine): string => {
    if (line.kind === 'transform') {
      const building = buildingById.get(line.buildingId)
      const name = building
        ? lang === 'fr'
          ? building.nameFr
          : building.nameEn
        : line.buildingId
      if (line.mode === 'buildings') {
        return `${name} · ${formatRate(line.amount, lang)} ×`
      }
      const output = line.outputResourceId
        ? resourceById.get(line.outputResourceId)
        : null
      return `${name} · ${formatRate(line.amount, lang)} t/j${
        output ? ` ${resourceName(output, lang)}` : ''
      }`
    }
    const resource = resourceById.get(line.resourceId)
    return `${resource ? resourceName(resource, lang) : line.resourceId} · ${formatRate(
      line.amount,
      lang,
    )} t/j`
  }

  const lineType = (line: ScenarioLine): string => {
    if (line.kind === 'transform') return t('scenarios.transformLine')
    if (line.kind === 'import') return t('scenarios.importLine')
    return t('scenarios.exportLine')
  }

  const removeLine = (line: ScenarioLine) => {
    if (!window.confirm(t('scenarios.removeConfirm'))) return
    onChange({ ...scenario, lines: scenario.lines.filter((item) => item.id !== line.id) })
  }

  const clearScenario = () => {
    if (!window.confirm(t('scenarios.clearConfirm'))) return
    onChange({ ...scenario, lines: [] })
  }

  const addTrade = () => {
    const amount = Number(tradeAmount.replace(',', '.'))
    if (!tradeResourceId || !Number.isFinite(amount) || amount <= 0) {
      setError(t('scenarios.addTradeError'))
      return
    }
    const line: TradeScenarioLine = {
      id: createId(),
      kind: direction,
      resourceId: tradeResourceId,
      amount,
      currency,
    }
    onChange({ ...scenario, lines: [...scenario.lines, line] })
    setError(null)
    setMessage(null)
  }

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(scenario, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = scenarioFileName(scenario.name)
    link.click()
    URL.revokeObjectURL(url)
  }

  const importJson = async (file: File | undefined) => {
    if (!file) return
    try {
      const parsed: unknown = JSON.parse(await file.text())
      if (!isScenario(parsed)) {
        setError(t('scenarios.importError'))
        return
      }
      onChange(parsed)
      setError(null)
      setMessage(t('scenarios.importSuccess'))
    } catch {
      setError(t('scenarios.importError'))
    }
  }

  const share = async () => {
    const url = scenarioShareUrl(scenario)
    try {
      await navigator.clipboard.writeText(url)
      setMessage(t('scenarios.shareCopied'))
    } catch {
      window.prompt(t('scenarios.share'), url)
    }
  }

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h2>{t('scenarios.title')}</h2>
          <p className="muted">{t('scenarios.subtitle')}</p>
        </div>
        <span className="pill">{t('scenarios.savedLocally')}</span>
      </header>

      <div className="panel scenario-header">
        <label className="field field--grow">
          <span>{t('scenarios.name')}</span>
          <input
            type="text"
            value={scenario.name}
            onChange={(event) => onChange({ ...scenario, name: event.target.value })}
            placeholder={t('scenarios.namePlaceholder')}
          />
        </label>
        <div className="button-row">
          <button type="button" className="button" onClick={exportJson}>
            {t('scenarios.exportJson')}
          </button>
          <button
            type="button"
            className="button"
            onClick={() => fileInputRef.current?.click()}
          >
            {t('scenarios.importJson')}
          </button>
          <button type="button" className="button" onClick={share}>
            {t('scenarios.share')}
          </button>
          <button
            type="button"
            className="button button--danger"
            onClick={clearScenario}
            disabled={scenario.lines.length === 0}
          >
            {t('scenarios.clear')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(event) => {
              void importJson(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </div>
      </div>

      {message && <p className="notice notice--success">{message}</p>}
      {error && <p className="notice notice--warning">{error}</p>}

      <div className="panel">
        <h3>{t('scenarios.addTrade')}</h3>
        <div className="form-grid form-grid--trade">
          <label className="field field--grow">
            <span>{t('scenarios.tradeResource')}</span>
            <select
              value={tradeResourceId}
              onChange={(event) => setTradeResourceId(event.target.value)}
            >
              {tradeableResources.map((resource) => (
                <option key={resource.id} value={resource.id}>
                  {resourceName(resource, lang)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('scenarios.tradeDirection')}</span>
            <select
              value={direction}
              onChange={(event) => setDirection(event.target.value as 'import' | 'export')}
            >
              <option value="import">{t('scenarios.tradeImport')}</option>
              <option value="export">{t('scenarios.tradeExport')}</option>
            </select>
          </label>
          <label className="field">
            <span>{t('scenarios.tradeAmount')}</span>
            <input
              type="number"
              min="0"
              step="0.1"
              value={tradeAmount}
              onChange={(event) => setTradeAmount(event.target.value)}
            />
          </label>
          <button type="button" className="button button--primary" onClick={addTrade}>
            {t('scenarios.addTradeButton')}
          </button>
        </div>
        <p className="muted small">
          {t('common.currency')} : <strong>{currency}</strong>
        </p>
      </div>

      <div className="panel">
        <h3>
          {t('scenarios.lines')}{' '}
          <span className="pill pill--small">{results.length}</span>
        </h3>
        {results.length === 0 ? (
          <div className="empty-state">
            <p>{t('scenarios.empty')}</p>
            <p className="muted small">{t('scenarios.emptyHint')}</p>
          </div>
        ) : (
          <div className="table-wrap table-wrap--plain">
            <table className="data-table data-table--compact">
              <thead>
                <tr>
                  <th>{t('scenarios.lineType')}</th>
                  <th>{t('scenarios.lineDescription')}</th>
                  <th>{t('scenarios.lineCurrency')}</th>
                  <th className="numeric">{t('scenarios.revenue')}</th>
                  <th className="numeric">{t('scenarios.cost')}</th>
                  <th className="numeric">{t('scenarios.lineNet')}</th>
                  <th className="numeric">{t('scenarios.lineWorkers')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {results.map((result) => (
                  <tr key={result.line.id}>
                    <td>
                      <span className="tag">{lineType(result.line)}</span>
                      {result.incomplete && (
                        <span className="tag tag--warning">{t('scenarios.incomplete')}</span>
                      )}
                    </td>
                    <td>
                      {lineDescription(result.line)}
                      {result.line.kind === 'transform' && (
                        <span className="muted small">
                          {' '}
                          ·{' '}
                          {result.line.priceMode === 'buy'
                            ? t('transform.valuationBuy')
                            : t('transform.valuationSell')}
                        </span>
                      )}
                    </td>
                    <td>{result.currency}</td>
                    <td className="numeric">
                      {formatMoney(result.revenue, result.currency, lang)}
                    </td>
                    <td className="numeric">
                      {formatMoney(result.cost, result.currency, lang)}
                    </td>
                    <td className={`numeric ${result.net >= 0 ? 'positive' : 'negative'}`}>
                      {formatMoney(result.net, result.currency, lang)}
                    </td>
                    <td className="numeric">{formatNumber(result.workers, lang, 1)}</td>
                    <td>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => removeLine(result.line)}
                        aria-label={t('scenarios.removeLine')}
                        title={t('scenarios.removeLine')}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {totals.incomplete && (
          <p className="notice notice--warning">{t('common.incomplete')}</p>
        )}
      </div>

      {results.length > 0 && (
        <>
          {(hasRub || hasUsd) && (
            <div className="totals-grid">
              {hasRub && (
                <TotalsCard
                  title={t('scenarios.totalRub')}
                  totals={totals.rub}
                  currency="RUB"
                  lang={lang}
                  t={t}
                />
              )}
              {hasUsd && (
                <TotalsCard
                  title={t('scenarios.totalUsd')}
                  totals={totals.usd}
                  currency="USD"
                  lang={lang}
                  t={t}
                />
              )}
            </div>
          )}
          <div className="panel">
            <h4>{t('transform.physical')}</h4>
            <div className="stat-grid stat-grid--small">
              <div className="stat-card">
                <span className="stat-label">{t('scenarios.workers')}</span>
                <strong>{formatNumber(totals.workers, lang, 1)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('scenarios.power')}</span>
                <strong>{formatNumber(totals.power, lang, 1)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('scenarios.water')}</span>
                <strong>{formatNumber(totals.water, lang, 1)}</strong>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
