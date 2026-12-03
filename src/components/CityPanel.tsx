import { useMemo, useRef, useState } from 'react'
import type { Building, Currency, Lang, Resource } from '../engine/types'
import {
  formatMoney,
  formatNumber,
  formatPercent,
  formatRate,
  resourceName,
} from '../engine/prices'
import {
  computeCityPlan,
  createCityTargetId,
  isCityProject,
  type CityProject,
  type CityTarget,
  type CityTargetMode,
  type CityWarning,
} from '../engine/city'
import {
  combineWithCityNeeds,
  computeCityNeeds,
  type CityBuildingRequirement,
  type CityNeedsWarning,
} from '../engine/cityNeeds'
import { START_BUILDINGS } from '../engine/startBuildings'
import type { TranslationKey } from '../i18n'
import { ResourceBadge } from './ResourceBadge'

interface Props {
  project: CityProject
  onChange: (project: CityProject) => void
  buildings: Building[]
  resources: Resource[]
  resourceById: Map<string, Resource>
  buildingById: Map<string, Building>
  lang: Lang
  currency: Currency
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}

interface ProductOption {
  resource: Resource
  producers: Building[]
}

function buildingName(building: Building, lang: Lang): string {
  return lang === 'fr' ? building.nameFr : building.nameEn
}

function requirementName(row: CityBuildingRequirement, lang: Lang): string {
  return lang === 'fr' ? row.nameFr : row.nameEn
}

function requirementNote(row: CityBuildingRequirement, lang: Lang): string | undefined {
  return lang === 'fr' ? row.note : row.noteEn
}

function cityFileName(name: string): string {
  const safe = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `wrsr-city-${safe || 'city'}.json`
}

function planWarningText(
  warning: CityWarning,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
  resourceById: Map<string, Resource>,
  buildingById: Map<string, Building>,
  lang: Lang,
): string {
  const resource = warning.resourceId ? resourceById.get(warning.resourceId) : null
  const building = warning.buildingId ? buildingById.get(warning.buildingId) : null
  const key = `city.warning.${warning.code}` as TranslationKey
  return t(key, {
    resource: resource ? resourceName(resource, lang) : warning.resourceId ?? '?',
    building: building ? buildingName(building, lang) : warning.buildingId ?? '?',
  })
}

function needsWarningText(
  warning: CityNeedsWarning,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
  resourceById: Map<string, Resource>,
  lang: Lang,
): string {
  const resource = warning.resourceId ? resourceById.get(warning.resourceId) : null
  const key = `city.warning.${warning.code}` as TranslationKey
  return t(key, {
    resource: resource ? resourceName(resource, lang) : warning.resourceId ?? '?',
  })
}

export function CityPanel({
  project,
  onChange,
  buildings,
  resources,
  resourceById,
  buildingById,
  lang,
  currency,
  t,
}: Props) {
  const [productId, setProductId] = useState('food')
  const [producerId, setProducerId] = useState('')
  const [mode, setMode] = useState<CityTargetMode>('output')
  const [amountInput, setAmountInput] = useState('')
  const [startOnly, setStartOnly] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const productOptions = useMemo<ProductOption[]>(() => {
    const map = new Map<string, Building[]>()
    for (const building of buildings) {
      for (const [id, rate] of Object.entries(building.outputs)) {
        if (rate == null || rate <= 0) continue
        if (!resourceById.has(id)) continue
        const list = map.get(id) ?? []
        list.push(building)
        map.set(id, list)
      }
    }
    return [...map.entries()]
      .map(([id, producers]) => ({
        resource: resourceById.get(id) as Resource,
        producers: [...producers].sort((a, b) =>
          buildingName(a, lang).localeCompare(buildingName(b, lang)),
        ),
      }))
      .sort((a, b) =>
        resourceName(a.resource, lang).localeCompare(resourceName(b.resource, lang)),
      )
  }, [buildings, resourceById, lang])

  const activeProductId = productOptions.some(
    (option) => option.resource.id === productId,
  )
    ? productId
    : productOptions[0]?.resource.id ?? ''
  const activeOption = productOptions.find(
    (option) => option.resource.id === activeProductId,
  )
  const producerOptions = activeOption?.producers ?? []
  const activeProducerId = producerOptions.some(
    (building) => building.id === producerId,
  )
    ? producerId
    : producerOptions[0]?.id ?? ''
  const activeProducer = buildingById.get(activeProducerId) ?? null
  const defaultAmount =
    mode === 'output'
      ? activeProducer?.outputs[activeProductId] ?? 1
      : 1

  const parsedAmount = Number(amountInput.replace(',', '.'))
  const effectiveAmount =
    Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : defaultAmount

  const context = useMemo(
    () => ({ buildings, resourceById, currency }),
    [buildings, resourceById, currency],
  )
  const allowedBuildings = startOnly ? START_BUILDINGS : undefined
  const buildRaw = project.buildRaw ?? false
  const plan = useMemo(
    () =>
      computeCityPlan(context, project.targets, {
        allowedBuildings,
        buildRaw,
      }),
    [context, project.targets, allowedBuildings, buildRaw],
  )
  const needs = useMemo(
    () =>
      computeCityNeeds(plan, context, {
        population:
          project.populationMode === 'manual' ? project.population : null,
        employmentRate: project.employmentRate,
      }),
    [plan, context, project.populationMode, project.population, project.employmentRate],
  )
  const budget = useMemo(
    () => combineWithCityNeeds(plan, needs, context),
    [plan, needs, context],
  )

  const coverageByResource = useMemo(
    () =>
      new Map(
        budget.coverages.map((coverage) => [coverage.resourceId, coverage]),
      ),
    [budget.coverages],
  )

  const updateProject = (patch: Partial<CityProject>) => {
    onChange({ ...project, ...patch })
  }

  const chooseProduct = (id: string) => {
    setProductId(id)
    setProducerId('')
    setAmountInput('')
  }

  const chooseProducer = (id: string) => {
    setProducerId(id)
    setAmountInput('')
  }

  const addTarget = () => {
    if (!activeOption || !activeProducer) {
      setError(t('city.addTargetError'))
      return
    }
    const target: CityTarget = {
      id: createCityTargetId(),
      productId: activeProductId,
      producerId: activeProducer.id,
      mode,
      amount: effectiveAmount,
    }
    updateProject({ targets: [...project.targets, target] })
    setAmountInput('')
    setError(null)
    setMessage(t('city.targetAdded'))
  }

  const removeTarget = (id: string) => {
    updateProject({ targets: project.targets.filter((target) => target.id !== id) })
    setMessage(null)
  }

  const clearTargets = () => {
    if (!window.confirm(t('city.clearConfirm'))) return
    updateProject({ targets: [] })
    setMessage(null)
  }

  const exportProject = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = cityFileName(project.name)
    link.click()
    URL.revokeObjectURL(url)
  }

  const importProject = async (file: File | undefined) => {
    if (!file) return
    try {
      const parsed: unknown = JSON.parse(await file.text())
      if (!isCityProject(parsed)) {
        setError(t('city.importError'))
        return
      }
      onChange(parsed)
      setError(null)
      setMessage(t('city.importSuccess'))
    } catch {
      setError(t('city.importError'))
    }
  }

  const targetDescription = (target: CityTarget): string => {
    const producer = buildingById.get(target.producerId)
    return producer ? buildingName(producer, lang) : target.producerId
  }

  const targetModeLabel = (target: CityTarget): string =>
    target.mode === 'output' ? t('city.modeOutput') : t('city.modeBuildings')

  const targetAmount = (target: CityTarget): string =>
    target.mode === 'output'
      ? `${formatRate(target.amount, lang)} t/j`
      : `${formatNumber(target.amount, lang, 2)} ×`

  const cityRows = [needs.housing, ...needs.utilities, ...needs.services]

  const warningItems = useMemo(() => {
    const items: string[] = []
    const seen = new Set<string>()
    const add = (key: string, text: string) => {
      if (seen.has(key)) return
      seen.add(key)
      items.push(text)
    }

    for (const warning of plan.warnings) {
      add(
        `plan:${warning.code}:${warning.resourceId ?? ''}:${warning.buildingId ?? ''}`,
        planWarningText(warning, t, resourceById, buildingById, lang),
      )
    }
    for (const warning of needs.warnings) {
      add(
        `needs:${warning.code}:${warning.resourceId ?? ''}`,
        needsWarningText(warning, t, resourceById, lang),
      )
    }
    return items
  }, [plan.warnings, needs.warnings, t, resourceById, buildingById, lang])

  const categoryLabel = (category: string): string => {
    const key = `city.category.${category}` as TranslationKey
    const label = t(key)
    return label === key ? category : label
  }

  const productionCategoryLabel = (building: Building): string => {
    const key = `bcat.${building.category}` as TranslationKey
    const label = t(key)
    return label === key ? building.category : label
  }

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h2>{t('city.title')}</h2>
          <p className="muted">{t('city.subtitle')}</p>
        </div>
        <span className="pill">{t('city.savedLocally')}</span>
      </header>

      <div className="panel">
        <div className="panel-header">
          <label className="field field--grow">
            <span>{t('city.name')}</span>
            <input
              type="text"
              value={project.name}
              onChange={(event) => updateProject({ name: event.target.value })}
              placeholder={t('city.namePlaceholder')}
            />
          </label>
          <div className="button-row">
            <button type="button" className="button" onClick={exportProject}>
              {t('city.exportJson')}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => fileInputRef.current?.click()}
            >
              {t('city.importJson')}
            </button>
            <button
              type="button"
              className="button button--danger"
              onClick={clearTargets}
              disabled={project.targets.length === 0}
            >
              {t('city.clear')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              hidden
              onChange={(event) => {
                void importProject(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </div>
        </div>
        {message && <p className="notice notice--success">{message}</p>}
        {error && <p className="notice notice--warning">{error}</p>}
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>{t('city.addTarget')}</h3>
            <p className="muted small">{t('city.addTargetHint')}</p>
          </div>
          <div className="button-row">
            <button
              type="button"
              role="switch"
              aria-checked={startOnly}
              title={t('city.startHint')}
              className={`switch${startOnly ? ' is-on' : ''}`}
              onClick={() => setStartOnly((value) => !value)}
            >
              <span className="switch-track" aria-hidden="true">
                <span className="switch-thumb" />
              </span>
              <span className="switch-label">
                {startOnly ? t('city.startBuildings') : t('city.allBuildings')}
              </span>
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={buildRaw}
              title={t('city.buildRawHint')}
              className={`switch${buildRaw ? ' is-on' : ''}`}
              onClick={() => updateProject({ buildRaw: !buildRaw })}
            >
              <span className="switch-track" aria-hidden="true">
                <span className="switch-thumb" />
              </span>
              <span className="switch-label">
                {buildRaw ? t('city.buildRawOn') : t('city.buildRawOff')}
              </span>
            </button>
          </div>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>{t('city.product')}</span>
            <select
              value={activeProductId}
              onChange={(event) => chooseProduct(event.target.value)}
              disabled={productOptions.length === 0}
            >
              {productOptions.map((option) => (
                <option key={option.resource.id} value={option.resource.id}>
                  {resourceName(option.resource, lang)}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>{t('city.producer')}</span>
            <select
              value={activeProducerId}
              onChange={(event) => chooseProducer(event.target.value)}
              disabled={producerOptions.length <= 1}
            >
              {producerOptions.map((building) => (
                <option key={building.id} value={building.id}>
                  {buildingName(building, lang)}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>{t('city.mode')}</span>
            <div className="segmented">
              <button
                type="button"
                className={mode === 'output' ? 'is-active' : undefined}
                onClick={() => {
                  setMode('output')
                  setAmountInput('')
                }}
              >
                {t('city.modeOutput')}
              </button>
              <button
                type="button"
                className={mode === 'buildings' ? 'is-active' : undefined}
                onClick={() => {
                  setMode('buildings')
                  setAmountInput('')
                }}
              >
                {t('city.modeBuildings')}
              </button>
            </div>
          </label>

          <label className="field">
            <span>
              {mode === 'output' ? t('city.amountOutput') : t('city.amountBuildings')}
            </span>
            <input
              type="number"
              min="0"
              step="0.1"
              value={amountInput}
              placeholder={String(defaultAmount)}
              onChange={(event) => setAmountInput(event.target.value)}
            />
          </label>

          <button
            type="button"
            className="button button--primary"
            onClick={addTarget}
            disabled={!activeOption || !activeProducer}
          >
            {t('city.addTargetButton')}
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>{t('city.assumptions')}</h3>
            <p className="muted small">{t('city.assumptionsHint')}</p>
          </div>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>{t('city.employmentRate')}</span>
            <input
              type="number"
              min="1"
              max="100"
              step="1"
              value={Math.round((project.employmentRate || 0.5) * 100)}
              onChange={(event) => {
                const percent = Number(event.target.value)
                if (Number.isFinite(percent) && percent > 0) {
                  updateProject({ employmentRate: percent / 100 })
                }
              }}
            />
          </label>

          <label className="field">
            <span>{t('city.populationMode')}</span>
            <select
              value={project.populationMode}
              onChange={(event) =>
                updateProject({
                  populationMode: event.target.value as 'workers' | 'manual',
                })
              }
            >
              <option value="workers">{t('city.populationFromWorkers')}</option>
              <option value="manual">{t('city.populationManual')}</option>
            </select>
          </label>

          {project.populationMode === 'manual' && (
            <label className="field">
              <span>{t('city.population')}</span>
              <input
                type="number"
                min="0"
                step="10"
                value={project.population ?? 0}
                onChange={(event) => {
                  const value = Number(event.target.value)
                  updateProject({
                    population: Number.isFinite(value) && value >= 0 ? value : null,
                  })
                }}
              />
            </label>
          )}
        </div>
      </div>

      <div className="panel">
        <h3>
          {t('city.targetList')}{' '}
          <span className="pill pill--small">{project.targets.length}</span>
        </h3>
        {project.targets.length === 0 ? (
          <div className="empty-state">
            <p>{t('city.targetEmpty')}</p>
            <p className="muted small">{t('city.targetEmptyHint')}</p>
          </div>
        ) : (
          <div className="table-wrap table-wrap--plain">
            <table className="data-table data-table--compact">
              <thead>
                <tr>
                  <th>{t('city.product')}</th>
                  <th>{t('city.producer')}</th>
                  <th>{t('city.targetMode')}</th>
                  <th className="numeric">{t('city.targetAmount')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {project.targets.map((target) => {
                  const resource = resourceById.get(target.productId)
                  return (
                    <tr key={target.id}>
                      <td>
                        <div className="resource-cell">
                          <ResourceBadge resource={resource} lang={lang} size="sm" />
                          <span>
                            {resource
                              ? resourceName(resource, lang)
                              : target.productId}
                          </span>
                        </div>
                      </td>
                      <td>{targetDescription(target)}</td>
                      <td>{targetModeLabel(target)}</td>
                      <td className="numeric">{targetAmount(target)}</td>
                      <td>
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => removeTarget(target.id)}
                          aria-label={t('city.targetRemove')}
                          title={t('city.targetRemove')}
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {project.targets.length === 0 ? (
        <div className="empty-state">
          <p>{t('city.empty')}</p>
          <p className="muted small">{t('city.emptyHint')}</p>
        </div>
      ) : (
        <>
          {warningItems.length > 0 && (
            <div className="notice notice--warning">
              <strong>{t('city.warnings')}</strong>
              <ul>
                {warningItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {plan.incomplete && (
            <p className="notice notice--warning">{t('city.planIncomplete')}</p>
          )}

          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-label">{t('city.population')}</span>
              <strong>{formatNumber(needs.population, lang, 0)}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('city.workers')}</span>
              <strong>{formatNumber(needs.workers.total, lang, 0)}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('city.totalBuildings')}</span>
              <strong>{formatNumber(plan.totalBuildings, lang, 0)}</strong>
            </div>
            <div
              className={`stat-card ${
                budget.margin != null && budget.margin < 0 ? '' : 'stat-card--accent'
              }`}
            >
              <span className="stat-label">{t('city.marginAfterNeeds')}</span>
              <strong className={budget.margin != null && budget.margin < 0 ? 'negative' : 'positive'}>
                {formatMoney(budget.margin, currency, lang)}
              </strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('city.importCost')}</span>
              <strong>{formatMoney(budget.importCost, currency, lang)}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('city.exportRevenue')}</span>
              <strong>{formatMoney(budget.exportRevenue, currency, lang)}</strong>
            </div>
          </div>

          <div className="panel">
            <h3>{t('city.workersDetail')}</h3>
            <div className="stat-grid stat-grid--small">
              <div className="stat-card">
                <span className="stat-label">{t('city.productionWorkers')}</span>
                <strong>{formatNumber(needs.workers.production, lang, 0)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('city.serviceWorkers')}</span>
                <strong>{formatNumber(needs.workers.services, lang, 0)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('city.utilityWorkers')}</span>
                <strong>{formatNumber(needs.workers.utilities, lang, 0)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('city.housingWorkers')}</span>
                <strong>{formatNumber(needs.workers.housing, lang, 0)}</strong>
              </div>
            </div>
            <p className="muted small">
              {t('city.employmentDetail', {
                rate: formatPercent(needs.employmentRate, lang),
                population: formatNumber(needs.population, lang, 0),
              })}
            </p>
          </div>

          <div className="panel">
            <h3>{t('city.productionPlan')}</h3>
            <div className="table-wrap table-wrap--plain">
              <table className="data-table data-table--compact">
                <thead>
                  <tr>
                    <th>{t('common.building')}</th>
                    <th>{t('common.category')}</th>
                    <th className="numeric">{t('city.requiredCount')}</th>
                    <th className="numeric">{t('city.installedCount')}</th>
                    <th className="numeric">{t('city.utilization')}</th>
                    <th className="numeric">{t('common.workers')}</th>
                    <th className="numeric">{t('common.power')}</th>
                    <th className="numeric">{t('common.water')}</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.buildings.map((row) => (
                    <tr key={row.buildingId}>
                      <td>
                        <strong>{buildingName(row.building, lang)}</strong>
                        {row.isTarget && (
                          <span className="tag tag--warning"> {t('city.targetTag')}</span>
                        )}
                      </td>
                      <td>{productionCategoryLabel(row.building)}</td>
                      <td className="numeric">{formatNumber(row.required, lang, 2)}</td>
                      <td className="numeric">{formatNumber(row.installed, lang, 0)}</td>
                      <td className="numeric">{formatPercent(row.utilization, lang)}</td>
                      <td className="numeric">{formatNumber(row.workers, lang, 0)}</td>
                      <td className="numeric">{formatNumber(row.power, lang, 1)}</td>
                      <td className="numeric">{formatNumber(row.water, lang, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <h3>{t('city.materialBalance')}</h3>
            <p className="muted small">{t('city.materialBalanceHint')}</p>
            <div className="table-wrap table-wrap--plain">
              <table className="data-table data-table--compact">
                <thead>
                  <tr>
                    <th>{t('common.resource')}</th>
                    <th>{t('city.role')}</th>
                    <th className="numeric">{t('city.consumed')}</th>
                    <th className="numeric">{t('city.produced')}</th>
                    <th className="numeric">{t('common.net')}</th>
                    <th className="numeric">{t('city.imported')}</th>
                    <th className="numeric">{t('city.exported')}</th>
                    <th className="numeric">{t('common.value')}</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.resources.map((row) => {
                    const value = row.importCost ?? row.exportRevenue
                    return (
                      <tr key={row.resourceId}>
                        <td>
                          <div className="resource-cell">
                            <ResourceBadge resource={row.resource} lang={lang} size="sm" />
                            <span>
                              {row.resource
                                ? resourceName(row.resource, lang)
                                : row.resourceId}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="tag">
                            {t(`city.role.${row.role}` as TranslationKey)}
                          </span>
                        </td>
                        <td className="numeric">{formatRate(row.consumed, lang)}</td>
                        <td className="numeric">{formatRate(row.produced, lang)}</td>
                        <td className={`numeric ${row.net < 0 ? 'negative' : 'positive'}`}>
                          {formatRate(row.net, lang)}
                        </td>
                        <td className="numeric">{formatRate(row.imported, lang)}</td>
                        <td className="numeric">{formatRate(row.exported, lang)}</td>
                        <td className="numeric">
                          {formatMoney(value, currency, lang)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <h3>{t('city.physicalNeeds')}</h3>
            <p className="muted small">{t('city.physicalHint')}</p>
            <div className="table-wrap table-wrap--plain">
              <table className="data-table data-table--compact">
                <thead>
                  <tr>
                    <th>{t('city.need')}</th>
                    <th className="numeric">{t('city.production')}</th>
                    <th className="numeric">{t('city.citizens')}</th>
                    <th className="numeric">{t('city.services')}</th>
                    <th className="numeric">{t('city.utilities')}</th>
                    <th className="numeric">{t('city.housing')}</th>
                    <th className="numeric">{t('common.total')}</th>
                  </tr>
                </thead>
                <tbody>
                  {([
                    ['power', t('city.need.power'), t('city.unit.mwh')],
                    ['water', t('city.need.water'), t('city.unit.m3')],
                    ['heat', t('city.need.heat'), t('city.unit.mwh')],
                    ['sewage', t('city.need.sewage'), t('city.unit.m3')],
                    ['waste', t('city.need.waste'), t('city.unit.t')],
                  ] as const).map(([key, label, unit]) => {
                    const row = needs.physical[key]
                    return (
                      <tr key={key}>
                        <td>
                          {label}{' '}
                          {row.missing && (
                            <span className="tag tag--warning">{t('common.missingData')}</span>
                          )}
                        </td>
                        <td className="numeric">{formatNumber(row.production, lang, 1)}</td>
                        <td className="numeric">{formatNumber(row.citizens, lang, 1)}</td>
                        <td className="numeric">{formatNumber(row.services, lang, 1)}</td>
                        <td className="numeric">{formatNumber(row.utilities, lang, 1)}</td>
                        <td className="numeric">{formatNumber(row.housing, lang, 1)}</td>
                        <td className="numeric">
                          <strong>{formatNumber(row.total, lang, 1)}</strong> {unit}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <h3>{t('city.infraTitle')}</h3>
            <p className="muted small">{t('city.infraHint')}</p>
            <div className="table-wrap table-wrap--plain">
              <table className="data-table data-table--compact">
                <thead>
                  <tr>
                    <th>{t('common.building')}</th>
                    <th>{t('common.category')}</th>
                    <th className="numeric">{t('city.requiredCount')}</th>
                    <th className="numeric">{t('city.installedCount')}</th>
                    <th className="numeric">{t('city.utilization')}</th>
                    <th className="numeric">{t('city.capacity')}</th>
                    <th className="numeric">{t('common.workers')}</th>
                    <th className="numeric">{t('common.power')}</th>
                    <th className="numeric">{t('common.water')}</th>
                  </tr>
                </thead>
                <tbody>
                  {cityRows.map((row) => (
                    <tr key={`${row.kind}-${row.id}`}>
                      <td title={requirementNote(row, lang)}>
                        <strong>{requirementName(row, lang)}</strong>
                      </td>
                      <td>{categoryLabel(row.category)}</td>
                      <td className="numeric">{formatNumber(row.required, lang, 2)}</td>
                      <td className="numeric">{formatNumber(row.installed, lang, 0)}</td>
                      <td className="numeric">{formatPercent(row.utilization, lang)}</td>
                      <td className="numeric">
                        {formatNumber(row.capacity, lang, 0)} {row.unit}
                      </td>
                      <td className="numeric">{formatNumber(row.workers, lang, 0)}</td>
                      <td className="numeric">{formatNumber(row.power, lang, 1)}</td>
                      <td className="numeric">{formatNumber(row.water, lang, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <h3>{t('city.citizenNeeds')}</h3>
            <p className="muted small">{t('city.citizenNeedsHint')}</p>
            <div className="table-wrap table-wrap--plain">
              <table className="data-table data-table--compact">
                <thead>
                  <tr>
                    <th>{t('common.resource')}</th>
                    <th className="numeric">{t('city.needPerDay')}</th>
                    <th className="numeric">{t('city.coveredByPlan')}</th>
                    <th className="numeric">{t('city.additionalImports')}</th>
                    <th className="numeric">{t('common.unitPrice')}</th>
                    <th className="numeric">{t('city.costPerDay')}</th>
                  </tr>
                </thead>
                <tbody>
                  {needs.resourceNeeds.map((need) => {
                    const coverage = coverageByResource.get(need.resourceId)
                    return (
                      <tr key={need.resourceId}>
                        <td>
                          <div className="resource-cell">
                            <ResourceBadge resource={need.resource} lang={lang} size="sm" />
                            <span>
                              {need.resource
                                ? resourceName(need.resource, lang)
                                : need.resourceId}
                            </span>
                          </div>
                        </td>
                        <td className="numeric">
                          {formatNumber(need.amount, lang, 3)} {need.unit}/j
                        </td>
                        <td className="numeric">
                          {formatNumber(coverage?.coveredByPlan ?? 0, lang, 3)}
                        </td>
                        <td className="numeric">
                          {formatNumber(coverage?.imported ?? need.amount, lang, 3)}
                        </td>
                        <td className="numeric">
                          {formatMoney(need.unitBuy, currency, lang)}
                        </td>
                        <td className="numeric">
                          {formatMoney(coverage?.importCost ?? need.cost, currency, lang)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <h3>{t('city.budgetTitle')}</h3>
            <div className="table-wrap table-wrap--plain">
              <table className="data-table data-table--compact">
                <tbody>
                  <tr>
                    <td>{t('city.baseImportCost')}</td>
                    <td className="numeric">
                      {formatMoney(budget.baseImportCost, currency, lang)}
                    </td>
                  </tr>
                  <tr>
                    <td>{t('city.baseExportRevenue')}</td>
                    <td className="numeric">
                      {formatMoney(budget.baseExportRevenue, currency, lang)}
                    </td>
                  </tr>
                  <tr>
                    <td>{t('city.extraImportCost')}</td>
                    <td className="numeric">
                      {formatMoney(budget.extraImportCost, currency, lang)}
                    </td>
                  </tr>
                  <tr>
                    <td>{t('city.lostRevenue')}</td>
                    <td className="numeric">
                      {formatMoney(budget.lostRevenue, currency, lang)}
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{t('city.marginAfterNeeds')}</strong>
                    </td>
                    <td className="numeric">
                      <strong className={budget.margin != null && budget.margin < 0 ? 'negative' : 'positive'}>
                        {formatMoney(budget.margin, currency, lang)}
                      </strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            {budget.incomplete && (
              <p className="notice notice--warning">{t('common.incomplete')}</p>
            )}
          </div>

          <p className="notice notice--warning">{t('city.estimatesText')}</p>
        </>
      )}
    </section>
  )
}
