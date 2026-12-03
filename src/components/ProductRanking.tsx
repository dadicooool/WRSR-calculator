import { useMemo, useState } from 'react'
import type { Building, Currency, Lang, Resource } from '../engine/types'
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
  type ChainResult,
  type ProductRankingRow,
} from '../engine/chain'
import { START_BUILDINGS } from '../engine/startBuildings'
import { createCityTargetId, type CityTarget } from '../engine/city'
import type { TranslationKey } from '../i18n'
import { ChainDiagram } from './ChainDiagram'
import { ResourceBadge } from './ResourceBadge'

type SortKey = 'month' | 'pct' | 'ton'
type SortDir = 'asc' | 'desc'

interface Props {
  buildings: Building[]
  resourceById: Map<string, Resource>
  lang: Lang
  currency: Currency
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
  onAddToCity?: (target: CityTarget) => void
}

interface SelectedProduct {
  productId: string
  producerId: string
}

function buildingName(building: Building, lang: Lang): string {
  return lang === 'fr' ? building.nameFr : building.nameEn
}

function sortValue(row: ProductRankingRow, key: SortKey): number | null {
  if (key === 'month') return row.marginPerMonth
  if (key === 'pct') return row.marginPct
  return row.marginPerTon
}

/** Upstream building types, excluding the final building itself. */
function upstreamSteps(chain: ChainResult): number {
  const buildingTypes = chain.nodes.filter((node) => node.kind === 'building').length
  return Math.max(0, buildingTypes - 1)
}

export function ProductRanking({
  buildings,
  resourceById,
  lang,
  currency,
  t,
  onAddToCity,
}: Props) {
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('month')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [startOnly, setStartOnly] = useState(true)
  const [selected, setSelected] = useState<SelectedProduct[]>([])

  const context = useMemo<ChainContext>(
    () => ({ buildings, resourceById, currency }),
    [buildings, resourceById, currency],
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

  const chainCards = useMemo(
    () =>
      selected.flatMap((item) => {
        const row = rows.find((entry) => entry.productId === item.productId)
        if (!row) return []

        const producerOptions = producersByProduct.get(item.productId) ?? []
        const activeProducerId = producerOptions.some(
          (building) => building.id === item.producerId,
        )
          ? item.producerId
          : row.producer.id
        const producer =
          producerOptions.find((building) => building.id === activeProducerId) ??
          row.producer
        const chain = computeChain(context, item.productId, activeProducerId, {
          allowedBuildings,
        })
        if (!chain) return []

        return [
          {
            productId: item.productId,
            resource: row.resource,
            producer,
            producerOptions,
            activeProducerId,
            marginPerMonth: row.marginPerMonth,
            chain,
          },
        ]
      }),
    [selected, rows, producersByProduct, context, allowedBuildings],
  )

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

  const toggleProduct = (row: ProductRankingRow) => {
    setSelected((previous) =>
      previous.some((item) => item.productId === row.productId)
        ? previous.filter((item) => item.productId !== row.productId)
        : [
            ...previous,
            { productId: row.productId, producerId: row.producer.id },
          ],
    )
  }

  const removeProduct = (productId: string) => {
    setSelected((previous) => previous.filter((item) => item.productId !== productId))
  }

  const changeProducer = (productId: string, producerId: string) => {
    setSelected((previous) =>
      previous.map((item) =>
        item.productId === productId ? { ...item, producerId } : item,
      ),
    )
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
        {chainCards.length > 0 && (
          <>
            <span className="pill pill--small">
              {t('transform.rankingSelected', { count: chainCards.length })}
            </span>
            <button
              type="button"
              className="ranking-clear"
              onClick={() => setSelected([])}
            >
              {t('transform.rankingClear')}
            </button>
          </>
        )}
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
                      title={t('transform.rankingMarginMonthFull')}
                      onClick={() => toggleSort('month')}
                    >
                      {t('transform.rankingMarginMonth')}
                      {sortIndicator('month')}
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
                  const isSelected = selected.some(
                    (item) => item.productId === row.productId,
                  )
                  return (
                    <tr
                      key={row.productId}
                      className={isSelected ? 'is-selected' : undefined}
                      onClick={() => toggleProduct(row)}
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          toggleProduct(row)
                        }
                      }}
                    >
                      <td>
                        <div className="resource-cell">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            aria-label={t('transform.rankingSelect', {
                              product: resourceName(row.resource, lang),
                            })}
                            onClick={(event) => event.stopPropagation()}
                            onKeyDown={(event) => event.stopPropagation()}
                            onChange={() => toggleProduct(row)}
                          />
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
                          row.marginPerMonth != null && row.marginPerMonth < 0
                            ? 'negative'
                            : ''
                        }`}
                      >
                        {formatMoney(row.marginPerMonth, currency, lang)}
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
          {chainCards.length > 0 ? (
            <>
              <div className="ranking-compare">
                <strong className="ranking-compare-title">
                  {t('transform.rankingCompare')}
                </strong>
                <div className="ranking-compare-grid">
                  {chainCards.map((card) => (
                    <div className="compare-item" key={card.productId}>
                      <ResourceBadge resource={card.resource} lang={lang} size="sm" />
                      <div className="compare-item-body">
                        <strong>{resourceName(card.resource, lang)}</strong>
                        <span className="muted small">
                          {formatMoney(card.marginPerMonth, currency, lang)} ·{' '}
                          {t('chain.buildingsShort', {
                            count: formatNumber(card.chain.totalBuildings, lang, 2),
                          })}{' '}
                          · {t('transform.rankingSteps')} {upstreamSteps(card.chain)} ·{' '}
                          {t('transform.rankingImports')} {card.chain.imports.length}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {chainCards.map((card) => (
                <div className="chain-panel" key={card.productId}>
                  <div className="chain-header">
                    <div className="resource-cell">
                      <ResourceBadge resource={card.resource} lang={lang} size="md" />
                      <div>
                        <h4>{resourceName(card.resource, lang)}</h4>
                        <p className="muted small">
                          {buildingName(card.producer, lang)} ·{' '}
                          {formatRate(card.chain.productRate, lang)} t/j
                        </p>
                      </div>
                    </div>
                    <div className="chain-header-actions">
                      {card.producerOptions.length > 1 && (
                        <label className="field">
                          <span>{t('chain.producer')}</span>
                          <select
                            value={card.activeProducerId}
                            onChange={(event) =>
                              changeProducer(card.productId, event.target.value)
                            }
                          >
                            {card.producerOptions.map((building) => (
                              <option key={building.id} value={building.id}>
                                {buildingName(building, lang)}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {onAddToCity && (
                        <button
                          type="button"
                          className="button"
                          onClick={() =>
                            onAddToCity({
                              id: createCityTargetId(),
                              productId: card.productId,
                              producerId: card.activeProducerId,
                              mode: 'buildings',
                              amount: 1,
                            })
                          }
                        >
                          {t('transform.rankingAddToCity')}
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => removeProduct(card.productId)}
                        aria-label={t('common.close')}
                      >
                        ×
                      </button>
                    </div>
                  </div>
                  <ChainDiagram
                    chain={card.chain}
                    lang={lang}
                    currency={currency}
                    t={t}
                  />
                </div>
              ))}
            </>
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
