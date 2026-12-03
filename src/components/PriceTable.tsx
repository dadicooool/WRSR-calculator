import { useMemo, useState } from 'react'
import type { Building, Lang, Resource, ResourceOverride } from '../engine/types'
import {
  buyPrice,
  formatMoney,
  formatNumber,
  formatPercent,
  resourceName,
  sellPrice,
} from '../engine/prices'
import type { TranslationKey } from '../i18n'
import { ResourceBadge } from './ResourceBadge'
import { SaveImportPanel } from './SaveImportPanel'

type SortKey = 'name' | 'category' | 'sellRub' | 'sellUsd' | 'buyRub' | 'buyUsd' | 'resale'

interface Props {
  resources: Resource[]
  buildings: Building[]
  lang: Lang
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
  selectedResourceId: string | null
  onSelectResource: (id: string | null) => void
  onImportPrices: (overrides: Record<string, ResourceOverride>) => void
}

function compareNullable(a: number | null, b: number | null): number {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  return a - b
}

/** Buy-resell margin: (sell − buy) / buy, using explicit prices. */
function resaleMargin(resource: Resource): number | null {
  const sell = sellPrice(resource, 'RUB')
  const buy = buyPrice(resource, 'RUB')
  if (sell == null || buy == null || buy === 0) return null
  return (sell - buy) / buy
}

export function PriceTable({
  resources,
  buildings,
  lang,
  t,
  selectedResourceId,
  onSelectResource,
  onImportPrices,
}: Props) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const categories = useMemo(
    () => Array.from(new Set(resources.map((r) => r.category))).sort(),
    [resources],
  )

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const filtered = resources.filter((resource) => {
      if (category !== 'all' && resource.category !== category) return false
      if (!needle) return true
      const haystack = `${resource.nameFr} ${resource.nameEn} ${resource.id}`.toLowerCase()
      return haystack.includes(needle)
    })

    const sorted = [...filtered].sort((a, b) => {
      let result = 0
      switch (sortKey) {
        case 'name':
          result = resourceName(a, lang).localeCompare(resourceName(b, lang))
          break
        case 'category':
          result = a.category.localeCompare(b.category)
          break
        case 'sellRub':
          result = compareNullable(a.sellRub, b.sellRub)
          break
        case 'sellUsd':
          result = compareNullable(a.sellUsd, b.sellUsd)
          break
        case 'buyRub': {
          const av = buyPrice(a, 'RUB')
          const bv = buyPrice(b, 'RUB')
          result = compareNullable(av, bv)
          break
        }
        case 'buyUsd': {
          const av = buyPrice(a, 'USD')
          const bv = buyPrice(b, 'USD')
          result = compareNullable(av, bv)
          break
        }
        case 'resale': {
          result = compareNullable(resaleMargin(a), resaleMargin(b))
          break
        }
      }
      return sortDir === 'asc' ? result : -result
    })
    return sorted
  }, [resources, search, category, sortKey, sortDir, lang])

  const selected = selectedResourceId
    ? resources.find((r) => r.id === selectedResourceId) ?? null
    : null

  const producers = useMemo(() => {
    if (!selected) return []
    return buildings
      .filter((building) => building.outputs[selected.id] != null)
      .map((building) => ({
        building,
        rate: building.outputs[selected.id] as number,
      }))
  }, [buildings, selected])

  const consumers = useMemo(() => {
    if (!selected) return []
    return buildings
      .filter((building) => building.inputs[selected.id] != null)
      .map((building) => ({
        building,
        rate: building.inputs[selected.id] as number,
      }))
  }, [buildings, selected])

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((direction) => (direction === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const sortIndicator = (key: SortKey) =>
    sortKey === key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h2>{t('prices.title')}</h2>
          <p className="muted">{t('prices.subtitle')}</p>
        </div>
        <span className="pill">{t('prices.rows', { count: rows.length })}</span>
      </header>

      <SaveImportPanel t={t} onApply={onImportPrices} />

      <div className="toolbar">
        <label className="field field--search">
          <span>{t('common.search')}</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('prices.searchPlaceholder')}
          />
        </label>
        <label className="field">
          <span>{t('common.category')}</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="all">{t('common.allCategories')}</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {t(`category.${item}` as TranslationKey)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>
                <button type="button" className="sort-button" onClick={() => toggleSort('name')}>
                  {t('prices.table.resource')}
                  {sortIndicator('name')}
                </button>
              </th>
              <th>
                <button type="button" className="sort-button" onClick={() => toggleSort('category')}>
                  {t('prices.table.category')}
                  {sortIndicator('category')}
                </button>
              </th>
              <th className="numeric">
                <button type="button" className="sort-button" onClick={() => toggleSort('sellRub')}>
                  {t('prices.table.sellRub')}
                  {sortIndicator('sellRub')}
                </button>
              </th>
              <th className="numeric">
                <button type="button" className="sort-button" onClick={() => toggleSort('buyRub')}>
                  {t('prices.table.buyRub')}
                  {sortIndicator('buyRub')}
                </button>
              </th>
              <th className="numeric">
                <button type="button" className="sort-button" onClick={() => toggleSort('sellUsd')}>
                  {t('prices.table.sellUsd')}
                  {sortIndicator('sellUsd')}
                </button>
              </th>
              <th className="numeric">
                <button type="button" className="sort-button" onClick={() => toggleSort('buyUsd')}>
                  {t('prices.table.buyUsd')}
                  {sortIndicator('buyUsd')}
                </button>
              </th>
              <th className="numeric">
                <button type="button" className="sort-button" onClick={() => toggleSort('resale')}>
                  {t('prices.table.resale')}
                  {sortIndicator('resale')}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((resource) => {
              const sellRub = sellPrice(resource, 'RUB')
              const sellUsd = sellPrice(resource, 'USD')
              const buyRub = buyPrice(resource, 'RUB')
              const buyUsd = buyPrice(resource, 'USD')
              const resale = resaleMargin(resource)
              const isSelected = selected?.id === resource.id
              const isNegative = (sellRub != null && sellRub < 0) || (sellUsd != null && sellUsd < 0)
              return (
                <tr
                  key={resource.id}
                  className={isSelected ? 'is-selected' : undefined}
                  onClick={() => onSelectResource(isSelected ? null : resource.id)}
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onSelectResource(isSelected ? null : resource.id)
                    }
                  }}
                >
                  <td>
                    <div className="resource-cell">
                      <ResourceBadge resource={resource} lang={lang} size="sm" />
                      <div>
                        <strong>{resourceName(resource, lang)}</strong>
                        <span className="muted small">{resource.id}</span>
                      </div>
                      {isNegative && <span className="tag tag--warning">{t('common.negativePrice')}</span>}
                    </div>
                  </td>
                  <td>
                    <span className={`category-dot category-dot--${resource.category}`} />
                    {t(`category.${resource.category}` as TranslationKey)}
                  </td>
                  <td className={`numeric ${sellRub != null && sellRub < 0 ? 'negative' : ''}`}>
                    {formatNumber(sellRub, lang)}
                  </td>
                  <td className="numeric">{formatNumber(buyRub, lang)}</td>
                  <td className={`numeric ${sellUsd != null && sellUsd < 0 ? 'negative' : ''}`}>
                    {formatNumber(sellUsd, lang)}
                  </td>
                  <td className="numeric">{formatNumber(buyUsd, lang)}</td>
                  <td className={`numeric ${resale != null && resale < 0 ? 'negative' : ''}`}>
                    {resale == null ? '—' : formatPercent(resale, lang)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="empty-state">{t('common.noneFound')}</p>}
      </div>

      {selected && (
        <aside className="detail-panel">
          <div className="detail-header">
            <div className="resource-cell">
              <ResourceBadge resource={selected} lang={lang} size="lg" />
              <div>
                <h3>{resourceName(selected, lang)}</h3>
                <p className="muted small">
                  {t(`category.${selected.category}` as TranslationKey)} · {selected.id}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => onSelectResource(null)}
              aria-label={t('common.close')}
            >
              ×
            </button>
          </div>

          <div className="detail-grid">
            <div className="stat-card">
              <span className="stat-label">{t('prices.table.sellRub')}</span>
              <strong>{formatMoney(sellPrice(selected, 'RUB'), 'RUB', lang)}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('prices.table.buyRub')}</span>
              <strong>{formatMoney(buyPrice(selected, 'RUB'), 'RUB', lang)}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('prices.table.sellUsd')}</span>
              <strong>{formatMoney(sellPrice(selected, 'USD'), 'USD', lang)}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('prices.table.buyUsd')}</span>
              <strong>{formatMoney(buyPrice(selected, 'USD'), 'USD', lang)}</strong>
            </div>
          </div>

          {!selected.tradeable && <p className="notice">{t('prices.missingPriceHint')}</p>}
          {((selected.sellRub != null && selected.sellRub < 0) ||
            (selected.sellUsd != null && selected.sellUsd < 0)) && (
            <p className="notice notice--warning">{t('prices.negativeHint')}</p>
          )}

          <div className="detail-columns">
            <div>
              <h4>{t('prices.detail.producedBy')}</h4>
              {producers.length === 0 ? (
                <p className="muted small">{t('prices.detail.noProducers')}</p>
              ) : (
                <ul className="plain-list">
                  {producers.map(({ building, rate }) => (
                    <li key={building.id}>
                      <span>{lang === 'fr' ? building.nameFr : building.nameEn}</span>
                      <strong>{formatNumber(rate, lang)} t/j</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h4>{t('prices.detail.consumedBy')}</h4>
              {consumers.length === 0 ? (
                <p className="muted small">{t('prices.detail.noConsumers')}</p>
              ) : (
                <ul className="plain-list">
                  {consumers.map(({ building, rate }) => (
                    <li key={building.id}>
                      <span>{lang === 'fr' ? building.nameFr : building.nameEn}</span>
                      <strong>{formatNumber(rate, lang)} t/j</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </aside>
      )}
    </section>
  )
}
