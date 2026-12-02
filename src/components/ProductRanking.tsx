import { useMemo, useState } from 'react'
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
import {
  computeChain,
  rankProducts,
  type ChainContext,
  type ProductRankingRow,
} from '../engine/chain'
import { START_BUILDINGS } from '../engine/startBuildings'
import type { TranslationKey } from '../i18n'
import { ChainDiagram } from './ChainDiagram'
import { ResourceBadge } from './ResourceBadge'

type SortKey = 'margin' | 'pct' | 'ton'
type SortDir = 'asc' | 'desc'

interface Props {
  buildings: Building[]
  resourceById: Map<string, Resource>
  lang: Lang
  currency: Currency
  buyMultiplier: number
  priceMode: PriceMode
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}

function buildingName(building: Building, lang: Lang): string {
  return lang === 'fr' ? building.nameFr : building.nameEn
}

function sortValue(row: ProductRankingRow, key: SortKey): number | null {
  if (key === 'margin') return row.marginPerBuilding
  if (key === 'pct') return row.marginPct
  return row.marginPerTon
}

export function ProductRanking({
  buildings,
  resourceById,
  lang,
  currency,
  buyMultiplier,
  priceMode,
  t,
}: Props) {
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('margin')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [startOnly, setStartOnly] = useState(false)
  const [selection, setSelection] = useState<{
    productId: string
    producerId: string
  } | null>(null)

  const context = useMemo<ChainContext>(
    () => ({ buildings, resourceById, currency, priceMode, buyMultiplier }),
    [buildings, resourceById, currency, priceMode, buyMultiplier],
  )

  const allowedBuildings = startOnly ? START_BUILDINGS : undefined
  const allRows = useMemo(() => rankProducts(context), [context])
  const rows = useMemo(
    () => (allowedBuildings ? rankProducts(context, { allowedBuildings }) : allRows),
    [context, allowedBuildings, allRows],
  )

  const producersByProduct = useMemo(() => {
    const map = new Map<string, Building[]>()
    for (const building of buildings) {
      if (allowedBuildings && !allowedBuildings.has(building.id)) continue
      for (const productId of Object.keys(building.outputs)) {
        const list = map.get(productId) ?? []
        list.push(building)
        map.set(productId, list)
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => buildingName(a, lang).localeCompare(buildingName(b, lang)))
    }
    return map
  }, [buildings, lang, allowedBuildings])

  const filteredRows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const filtered = rows.filter((row) => {
      if (!needle) return true
      const haystack = [
        row.resource.nameFr,
        row.resource.nameEn,
        row.productId,
        row.producer.nameFr,
        row.producer.nameEn,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })

    const direction = sortDir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      const aValue = sortValue(a, sortKey)
      const bValue = sortValue(b, sortKey)
      if (aValue == null && bValue == null) {
        return resourceName(a.resource, lang).localeCompare(resourceName(b.resource, lang))
      }
      if (aValue == null) return 1
      if (bValue == null) return -1
      if (aValue === bValue) {
        return resourceName(a.resource, lang).localeCompare(resourceName(b.resource, lang))
      }
      return (aValue - bValue) * direction
    })
  }, [rows, search, sortKey, sortDir, lang])

  const selectedRow = selection
    ? rows.find((row) => row.productId === selection.productId) ?? null
    : null

  const producerOptions = selection
    ? producersByProduct.get(selection.productId) ?? []
    : []

  const activeProducerId = useMemo(() => {
    if (!selection) return null
    const exists = producerOptions.some((building) => building.id === selection.producerId)
    return exists ? selection.producerId : selectedRow?.producer.id ?? null
  }, [selection, producerOptions, selectedRow])

  const chain = useMemo(() => {
    if (!selection || !activeProducerId) return null
    return computeChain(context, selection.productId, activeProducerId, {
      allowedBuildings,
    })
  }, [context, selection, activeProducerId, allowedBuildings])

  const activeProducer =
    producerOptions.find((building) => building.id === activeProducerId) ?? null

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((direction) => (direction === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const sortIndicator = (key: SortKey) =>
    sortKey === key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''

  const selectRow = (row: ProductRankingRow) => {
    setSelection({ productId: row.productId, producerId: row.producer.id })
  }

  return (
    <div className="panel product-ranking">
      <div className="panel-header">
        <div>
          <h3>{t('transform.rankingTitle')}</h3>
          <p className="muted small">{t('transform.rankingSubtitle')}</p>
        </div>
        <span className="pill">
          {startOnly
            ? t('transform.rankingCountFiltered', {
                shown: rows.length,
                total: allRows.length,
              })
            : t('transform.rankingCount', { count: rows.length })}
        </span>
      </div>

      <div className="ranking-toolbar">
        <label className="field">
          <span>{t('common.search')}</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('transform.rankingSearch')}
          />
        </label>
        <button
          type="button"
          role="switch"
          aria-checked={startOnly}
          aria-label={t('transform.rankingBuildingsFilter')}
          title={t('transform.rankingStartHint')}
          className={`switch${startOnly ? ' is-on' : ''}`}
          onClick={() => setStartOnly((value) => !value)}
        >
          <span className="switch-track" aria-hidden="true">
            <span className="switch-thumb" />
          </span>
          <span className="switch-label">
            {startOnly
              ? t('transform.rankingStartBuildings')
              : t('transform.rankingAllBuildings')}
          </span>
        </button>
      </div>

      {startOnly && (
        <p className="muted small ranking-filter-hint">
          {t('transform.rankingStartHint')}
        </p>
      )}

      <div className="ranking-layout">
        <div className="ranking-list">
          <div className="table-wrap ranking-table-wrap">
            <table className="data-table data-table--compact ranking-table">
              <thead>
                <tr>
                  <th>{t('transform.rankingProduct')}</th>
                  <th className="numeric">
                    <button
                      type="button"
                      className="sort-button"
                      title={t('transform.rankingMarginBuildingFull')}
                      onClick={() => toggleSort('margin')}
                    >
                      {t('transform.rankingMarginBuilding')}
                      {sortIndicator('margin')}
                    </button>
                  </th>
                  <th className="numeric">
                    <button
                      type="button"
                      className="sort-button"
                      title={t('transform.rankingMarginPctFull')}
                      onClick={() => toggleSort('pct')}
                    >
                      {t('transform.rankingMarginPct')}
                      {sortIndicator('pct')}
                    </button>
                  </th>
                  <th className="numeric">
                    <button
                      type="button"
                      className="sort-button"
                      title={t('transform.rankingMarginTonFull')}
                      onClick={() => toggleSort('ton')}
                    >
                      {t('transform.rankingMarginTon')}
                      {sortIndicator('ton')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => {
                  const isSelected =
                    selection?.productId === row.productId
                  return (
                    <tr
                      key={row.productId}
                      className={isSelected ? 'is-selected' : undefined}
                      onClick={() => selectRow(row)}
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          selectRow(row)
                        }
                      }}
                    >
                      <td>
                        <div className="resource-cell">
                          <ResourceBadge resource={row.resource} lang={lang} size="sm" />
                          <div className="ranking-product">
                            <strong>{resourceName(row.resource, lang)}</strong>
                            <span className="muted small">
                              {buildingName(row.producer, lang)} ·{' '}
                              {formatRate(row.outputRate, lang)} t/j ·{' '}
                              {t('chain.buildingsShort', {
                                count: formatNumber(row.totalBuildings, lang, 2),
                              })}
                            </span>
                            {row.incomplete && (
                              <span className="tag tag--warning">
                                {t('transform.rankingIncomplete')}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td
                        className={`numeric ${
                          row.marginPerBuilding != null && row.marginPerBuilding < 0
                            ? 'negative'
                            : ''
                        }`}
                      >
                        {formatMoney(row.marginPerBuilding, currency, lang)}
                      </td>
                      <td className="numeric">{formatPercent(row.marginPct, lang)}</td>
                      <td className="numeric">
                        {formatMoney(row.marginPerTon, currency, lang)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {filteredRows.length === 0 && (
              <p className="empty-state">{t('transform.rankingEmpty')}</p>
            )}
          </div>
        </div>

        <div className="ranking-chain">
          {chain && selectedRow && activeProducer && activeProducerId ? (
            <div className="chain-panel">
              <div className="chain-header">
                <div className="resource-cell">
                  <ResourceBadge resource={selectedRow.resource} lang={lang} size="md" />
                  <div>
                    <h4>{resourceName(selectedRow.resource, lang)}</h4>
                    <p className="muted small">
                      {buildingName(activeProducer, lang)} ·{' '}
                      {formatRate(chain.productRate, lang)} t/j
                    </p>
                  </div>
                </div>
                <div className="chain-header-actions">
                  {producerOptions.length > 1 && (
                    <label className="field">
                      <span>{t('chain.producer')}</span>
                      <select
                        value={activeProducerId}
                        onChange={(event) =>
                          setSelection({
                            productId: selectedRow.productId,
                            producerId: event.target.value,
                          })
                        }
                      >
                        {producerOptions.map((building) => (
                          <option key={building.id} value={building.id}>
                            {buildingName(building, lang)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setSelection(null)}
                    aria-label={t('common.close')}
                  >
                    ×
                  </button>
                </div>
              </div>
              <ChainDiagram
                chain={chain}
                lang={lang}
                currency={currency}
                t={t}
              />
            </div>
          ) : (
            <div className="empty-state ranking-empty">
              <p>{t('transform.rankingNoSelection')}</p>
            </div>
          )}
        </div>
      </div>

      <p className="muted small ranking-note">{t('transform.rankingNote')}</p>
    </div>
  )
}
