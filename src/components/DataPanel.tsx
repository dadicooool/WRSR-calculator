import { useMemo, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type {
  Building,
  Lang,
  Meta,
  Overrides,
  Resource,
  ResourceOverride,
  BuildingOverride,
  NullField,
} from '../engine/types'
import { emptyOverrides } from '../engine/types'
import { formatDate, resourceName } from '../engine/prices'
import type { TranslationKey } from '../i18n'
import { NumberInput } from './NumberInput'
import { ResourceBadge } from './ResourceBadge'
import { SaveImportPanel } from './SaveImportPanel'

interface Props {
  resources: Resource[]
  buildings: Building[]
  resourceById: Map<string, Resource>
  buildingById: Map<string, Building>
  meta: Meta
  lang: Lang
  overrides: Overrides
  setOverrides: Dispatch<SetStateAction<Overrides>>
  onImportPrices: (overrides: Record<string, ResourceOverride>) => void
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}

function buildingLabel(building: Building, lang: Lang): string {
  return lang === 'fr' ? building.nameFr : building.nameEn
}

function fieldLabel(field: NullField['field'], t: Props['t']): string {
  switch (field) {
    case 'input':
      return t('transform.inputs')
    case 'output':
      return t('transform.outputs')
    case 'workers':
      return t('common.workers')
    case 'power':
      return t('common.power')
    case 'water':
      return t('common.water')
  }
}

export function DataPanel({
  resources,
  buildings,
  resourceById,
  buildingById,
  meta,
  lang,
  overrides,
  setOverrides,
  onImportPrices,
  t,
}: Props) {
  const [priceSearch, setPriceSearch] = useState('')
  const [buildingId, setBuildingId] = useState('food_factory')
  const [message, setMessage] = useState<string | null>(null)

  const building = buildingById.get(buildingId) ?? buildings[0]
  const overridesActive =
    Object.keys(overrides.resources).length > 0 ||
    Object.keys(overrides.buildings).length > 0

  const priceRows = useMemo(() => {
    const needle = priceSearch.trim().toLowerCase()
    return resources
      .filter((resource) => {
        if (!needle) return true
        return `${resource.nameFr} ${resource.nameEn} ${resource.id}`
          .toLowerCase()
          .includes(needle)
      })
      .sort((a, b) => resourceName(a, lang).localeCompare(resourceName(b, lang)))
  }, [resources, priceSearch, lang])

  const updateResource = (id: string, patch: ResourceOverride) => {
    setOverrides((previous) => ({
      ...previous,
      resources: {
        ...previous.resources,
        [id]: { ...previous.resources[id], ...patch },
      },
    }))
  }

  const updateBuilding = (id: string, patch: BuildingOverride) => {
    setOverrides((previous) => ({
      ...previous,
      buildings: {
        ...previous.buildings,
        [id]: { ...previous.buildings[id], ...patch },
      },
    }))
  }

  const resetPrices = () => {
    if (!window.confirm(t('data.resetPricesConfirm'))) return
    setOverrides((previous) => ({ ...previous, resources: {} }))
    setMessage(t('data.resetDone'))
  }

  const resetBuilding = () => {
    if (!building) return
    if (!window.confirm(t('data.resetBuildingConfirm'))) return
    setOverrides((previous) => {
      const nextBuildings = { ...previous.buildings }
      delete nextBuildings[building.id]
      return { ...previous, buildings: nextBuildings }
    })
    setMessage(t('data.resetDone'))
  }

  const resetAll = () => {
    if (!window.confirm(t('data.resetAllConfirm'))) return
    setOverrides(emptyOverrides())
    setMessage(t('data.resetDone'))
  }

  const nullFieldsLabel = (field: NullField): string => {
    const target = buildingById.get(field.buildingId)
    const targetName = target ? buildingLabel(target, lang) : field.buildingId
    const resource = field.resourceId ? resourceById.get(field.resourceId) : null
    return `${targetName} · ${fieldLabel(field.field, t)}${
      resource ? ` · ${resourceName(resource, lang)}` : ''
    }`
  }

  return (
    <>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>{t('data.title')}</h3>
            <p className="muted small">{t('data.subtitle')}</p>
          </div>
          {overridesActive && (
            <span className="pill pill--warning">{t('data.overridesActive')}</span>
          )}
        </div>

        {message && (
          <p className="notice notice--success data-panel-message">{message}</p>
        )}

        <div className="stat-grid stat-grid--small">
          <div className="stat-card">
            <span className="stat-label">{t('data.resourceCount')}</span>
            <strong>{meta.resourceCount}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">{t('data.buildingCount')}</span>
            <strong>{meta.buildingCount}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">{t('data.missingPrices')}</span>
            <strong>{meta.validation.missingPrices.length}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">{t('data.nullFields')}</span>
            <strong>{meta.validation.nullFields.length}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">{t('data.negativePrices')}</span>
            <strong>{meta.validation.negativePrices.length}</strong>
          </div>
        </div>
      </div>

      <div className="panel">
        <h3>{t('data.validation')}</h3>
        <div className="validation-grid">
          <details className="validation-block">
            <summary>
              {t('data.missingPrices')} <span className="pill pill--small">{meta.validation.missingPrices.length}</span>
            </summary>
            {meta.validation.missingPrices.length === 0 ? (
              <p className="muted small">{t('data.noIssues')}</p>
            ) : (
              <ul className="plain-list">
                {meta.validation.missingPrices.map((id) => {
                  const resource = resourceById.get(id)
                  return <li key={id}>{resource ? resourceName(resource, lang) : id}</li>
                })}
              </ul>
            )}
          </details>

          <details className="validation-block">
            <summary>
              {t('data.negativePrices')} <span className="pill pill--small">{meta.validation.negativePrices.length}</span>
            </summary>
            {meta.validation.negativePrices.length === 0 ? (
              <p className="muted small">{t('data.noIssues')}</p>
            ) : (
              <ul className="plain-list">
                {meta.validation.negativePrices.map((id) => {
                  const resource = resourceById.get(id)
                  return (
                    <li key={id}>
                      <span className="tag tag--warning">{t('common.negativePrice')}</span>{' '}
                      {resource ? resourceName(resource, lang) : id}
                    </li>
                  )
                })}
              </ul>
            )}
          </details>

          <details className="validation-block">
            <summary>
              {t('data.nullFields')} <span className="pill pill--small">{meta.validation.nullFields.length}</span>
            </summary>
            {meta.validation.nullFields.length === 0 ? (
              <p className="muted small">{t('data.noIssues')}</p>
            ) : (
              <ul className="plain-list plain-list--dense">
                {meta.validation.nullFields.map((field, index) => (
                  <li key={`${field.buildingId}-${field.field}-${field.resourceId ?? index}`}>
                    {nullFieldsLabel(field)}
                  </li>
                ))}
              </ul>
            )}
          </details>

          <details className="validation-block">
            <summary>
              {t('data.warnings')} <span className="pill pill--small">{meta.validation.warnings.length}</span>
            </summary>
            {meta.validation.warnings.length === 0 ? (
              <p className="muted small">{t('data.noIssues')}</p>
            ) : (
              <ul className="plain-list">
                {meta.validation.warnings.map((warning) => (
                  <li key={warning.id}>
                    {warning.id === 'steel_mill_ratio'
                      ? t('transform.warning.steelRatio')
                      : warning.message}
                  </li>
                ))}
              </ul>
            )}
          </details>
        </div>
        <p className="muted small">
          {t('data.generatedAt')} {formatDate(meta.generatedAt, lang)} · {t('data.dataVersion')}{' '}
          {meta.dataVersion} · {meta.game}
        </p>
      </div>

      <SaveImportPanel t={t} onApply={onImportPrices} />

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>{t('data.priceEditor')}</h3>
            <p className="muted small">{t('data.priceEditorHint')}</p>
          </div>
          <button type="button" className="button" onClick={resetPrices}>
            {t('data.resetPrices')}
          </button>
        </div>
        <label className="field field--search">
          <span>{t('common.search')}</span>
          <input
            type="search"
            value={priceSearch}
            onChange={(event) => setPriceSearch(event.target.value)}
            placeholder={t('prices.searchPlaceholder')}
          />
        </label>
        <div className="table-wrap">
          <table className="data-table data-table--compact">
            <thead>
              <tr>
                <th>{t('common.resource')}</th>
                <th>{t('data.tradeable')}</th>
                <th className="numeric">{t('data.sellRub')}</th>
                <th className="numeric">{t('data.buyRub')}</th>
                <th className="numeric">{t('data.sellUsd')}</th>
                <th className="numeric">{t('data.buyUsd')}</th>
              </tr>
            </thead>
            <tbody>
              {priceRows.map((resource) => (
                <tr key={resource.id}>
                  <td>
                    <div className="resource-cell">
                      <ResourceBadge resource={resource} lang={lang} size="sm" />
                      <span>{resourceName(resource, lang)}</span>
                    </div>
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      checked={resource.tradeable}
                      onChange={(event) =>
                        updateResource(resource.id, { tradeable: event.target.checked })
                      }
                      aria-label={t('data.tradeable')}
                    />
                  </td>
                  <td className="numeric numeric--input">
                    <NumberInput
                      value={resource.sellRub}
                      onChange={(value) => updateResource(resource.id, { sellRub: value })}
                      ariaLabel={`${resourceName(resource, lang)} ${t('data.sellRub')}`}
                    />
                  </td>
                  <td className="numeric numeric--input">
                    <NumberInput
                      value={resource.buyRub}
                      onChange={(value) => updateResource(resource.id, { buyRub: value })}
                      ariaLabel={`${resourceName(resource, lang)} ${t('data.buyRub')}`}
                    />
                  </td>
                  <td className="numeric numeric--input">
                    <NumberInput
                      value={resource.sellUsd}
                      onChange={(value) => updateResource(resource.id, { sellUsd: value })}
                      ariaLabel={`${resourceName(resource, lang)} ${t('data.sellUsd')}`}
                    />
                  </td>
                  <td className="numeric numeric--input">
                    <NumberInput
                      value={resource.buyUsd}
                      onChange={(value) => updateResource(resource.id, { buyUsd: value })}
                      ariaLabel={`${resourceName(resource, lang)} ${t('data.buyUsd')}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>{t('data.buildingEditor')}</h3>
            <p className="muted small">{t('data.buildingDataNote')}</p>
          </div>
          <button type="button" className="button" onClick={resetBuilding}>
            {t('data.resetBuilding')}
          </button>
        </div>

        <label className="field field--wide">
          <span>{t('common.building')}</span>
          <select value={building?.id ?? ''} onChange={(event) => setBuildingId(event.target.value)}>
            {buildings.map((item) => (
              <option key={item.id} value={item.id}>
                {buildingLabel(item, lang)}
              </option>
            ))}
          </select>
        </label>

        {building && (
          <>
            <div className="form-grid">
              <label className="field">
                <span>{t('data.workers')}</span>
                <NumberInput
                  value={building.workers}
                  step="1"
                  onChange={(value) => updateBuilding(building.id, { workers: value })}
                />
              </label>
              <label className="field">
                <span>{t('data.power')}</span>
                <NumberInput
                  value={building.power}
                  onChange={(value) => updateBuilding(building.id, { power: value })}
                />
              </label>
              <label className="field">
                <span>{t('data.water')}</span>
                <NumberInput
                  value={building.water}
                  onChange={(value) => updateBuilding(building.id, { water: value })}
                />
              </label>
            </div>

            <div className="two-columns">
              <div>
                <h4>{t('data.inputs')}</h4>
                <div className="table-wrap table-wrap--plain">
                  <table className="data-table data-table--compact">
                    <thead>
                      <tr>
                        <th>{t('common.resource')}</th>
                        <th className="numeric">{t('data.ratePerDay')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(building.inputs).map(([resourceId, rate]) => {
                        const resource = resourceById.get(resourceId)
                        return (
                          <tr key={resourceId}>
                            <td>
                              <div className="resource-cell">
                                <ResourceBadge resource={resource} lang={lang} size="sm" />
                                <span>{resource ? resourceName(resource, lang) : resourceId}</span>
                              </div>
                            </td>
                            <td className="numeric numeric--input">
                              <NumberInput
                                value={rate}
                                step="0.01"
                                onChange={(value) =>
                                  updateBuilding(building.id, {
                                    inputs: { ...building.inputs, [resourceId]: value },
                                  })
                                }
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h4>{t('data.outputs')}</h4>
                <div className="table-wrap table-wrap--plain">
                  <table className="data-table data-table--compact">
                    <thead>
                      <tr>
                        <th>{t('common.resource')}</th>
                        <th className="numeric">{t('data.ratePerDay')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(building.outputs).map(([resourceId, rate]) => {
                        const resource = resourceById.get(resourceId)
                        return (
                          <tr key={resourceId}>
                            <td>
                              <div className="resource-cell">
                                <ResourceBadge resource={resource} lang={lang} size="sm" />
                                <span>{resource ? resourceName(resource, lang) : resourceId}</span>
                              </div>
                            </td>
                            <td className="numeric numeric--input">
                              <NumberInput
                                value={rate}
                                step="0.01"
                                onChange={(value) =>
                                  updateBuilding(building.id, {
                                    outputs: { ...building.outputs, [resourceId]: value },
                                  })
                                }
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="panel">
        <h3>{t('data.meta')}</h3>
        <div className="data-meta">
          <div>
            <span className="muted small">{t('data.game')}</span>
            <strong>{meta.game}</strong>
          </div>
          <div>
            <span className="muted small">{t('data.dataVersion')}</span>
            <strong>{meta.dataVersion}</strong>
          </div>
          <div>
            <span className="muted small">{t('data.generatedAt')}</span>
            <strong>{formatDate(meta.generatedAt, lang)}</strong>
          </div>
        </div>
        <button type="button" className="button button--danger" onClick={resetAll}>
          {t('data.resetAll')}
        </button>
      </div>
    </>
  )
}
