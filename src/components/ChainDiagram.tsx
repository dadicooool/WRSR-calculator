import { useMemo } from 'react'
import type { Currency, Lang } from '../engine/types'
import {
  formatMoney,
  formatNumber,
  formatPercent,
  formatRate,
  resourceName,
} from '../engine/prices'
import type {
  ChainEdge,
  ChainNode,
  ChainResourceNode,
  ChainResult,
  ChainWarning,
} from '../engine/chain'
import type { TranslationKey } from '../i18n'
import { ResourceBadge } from './ResourceBadge'

interface Props {
  chain: ChainResult
  lang: Lang
  currency: Currency
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}

const NODE_WIDTH = 198
const RESOURCE_HEIGHT = 78
const BUILDING_HEIGHT = 66
const COLUMN_GAP = 64
const ROW_GAP = 14
const PADDING = 20

const ARROW_COLORS = {
  flow: '#4d5a70',
  import: '#6aa9e0',
  export: '#5fbf8f',
} as const

type EdgeKind = keyof typeof ARROW_COLORS

interface PositionedNode {
  node: ChainNode
  x: number
  y: number
  width: number
  height: number
}

function nodeHeight(node: ChainNode): number {
  return node.kind === 'building' ? BUILDING_HEIGHT : RESOURCE_HEIGHT
}

function nodeName(node: ChainNode, lang: Lang): string {
  if (node.kind === 'building') {
    return lang === 'fr' ? node.building.nameFr : node.building.nameEn
  }
  return node.resource ? resourceName(node.resource, lang) : node.resourceId
}

function roleOrder(node: ChainNode): number {
  if (node.kind === 'building') return 0
  switch (node.role) {
    case 'export':
      return 0
    case 'byproduct':
      return 1
    case 'intermediate':
      return 2
    default:
      return 3
  }
}

function edgeKind(edge: ChainEdge, nodes: Map<string, ChainNode>): EdgeKind {
  const from = nodes.get(edge.from)
  const to = nodes.get(edge.to)
  if (from?.kind === 'resource' && from.role === 'import') return 'import'
  if (to?.kind === 'resource' && (to.role === 'export' || to.role === 'byproduct')) {
    return 'export'
  }
  return 'flow'
}

function formatCount(value: number, lang: Lang): string {
  const digits = value >= 10 ? 1 : value >= 1 ? 2 : 3
  return formatNumber(value, lang, digits)
}

function warningText(
  warning: ChainWarning,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
  lang: Lang,
  nodes: ChainNode[],
): string {
  const resource = warning.resourceId
    ? nodes.find(
        (node): node is ChainResourceNode =>
          node.kind === 'resource' && node.resourceId === warning.resourceId,
      )?.resource
    : null
  const name = resource
    ? resourceName(resource, lang)
    : (warning.resourceId ?? t('common.unknown'))
  return t(`chain.warning.${warning.code}` as TranslationKey, { resource: name })
}

export function ChainDiagram({ chain, lang, currency, t }: Props) {
  const layout = useMemo(() => {
    const columns = new Map<number, ChainNode[]>()
    for (const node of chain.nodes) {
      const list = columns.get(node.column) ?? []
      list.push(node)
      columns.set(node.column, list)
    }

    const entries = [...columns.entries()]
      .sort(([a], [b]) => a - b)
      .map(([column, nodes]) => {
        const sorted = [...nodes].sort((a, b) => {
          const order = roleOrder(a) - roleOrder(b)
          if (order !== 0) return order
          return nodeName(a, lang).localeCompare(nodeName(b, lang))
        })
        return [column, sorted] as [number, ChainNode[]]
      })

    const columnHeights = new Map<number, number>()
    let maxHeight = 0
    for (const [column, nodes] of entries) {
      const height =
        nodes.reduce((sum, node) => sum + nodeHeight(node), 0) +
        ROW_GAP * Math.max(0, nodes.length - 1)
      columnHeights.set(column, height)
      maxHeight = Math.max(maxHeight, height)
    }

    const positioned = new Map<string, PositionedNode>()
    for (const [column, nodes] of entries) {
      const height = columnHeights.get(column) ?? 0
      let y = PADDING + (maxHeight - height) / 2
      for (const node of nodes) {
        const nodeHeightValue = nodeHeight(node)
        positioned.set(node.key, {
          node,
          x: PADDING + column * (NODE_WIDTH + COLUMN_GAP),
          y,
          width: NODE_WIDTH,
          height: nodeHeightValue,
        })
        y += nodeHeightValue + ROW_GAP
      }
    }

    const maxColumn = entries.length > 0 ? entries[entries.length - 1][0] : 0
    return {
      positioned,
      width: PADDING * 2 + (maxColumn + 1) * NODE_WIDTH + maxColumn * COLUMN_GAP,
      height: PADDING * 2 + maxHeight,
    }
  }, [chain, lang])

  const nodeById = useMemo(
    () => new Map(chain.nodes.map((node) => [node.key, node])),
    [chain],
  )

  const edges = useMemo(
    () =>
      chain.edges
        .map((edge) => {
          const from = layout.positioned.get(edge.from)
          const to = layout.positioned.get(edge.to)
          if (!from || !to) return null

          const x1 = from.x + from.width
          const y1 = from.y + from.height / 2
          const x2 = to.x
          const y2 = to.y + to.height / 2
          const bend = Math.max(26, (x2 - x1) / 2)
          return {
            edge,
            kind: edgeKind(edge, nodeById),
            path: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`,
          }
        })
        .filter(
          (
            item,
          ): item is {
            edge: ChainEdge
            kind: EdgeKind
            path: string
          } => item != null,
        ),
    [chain, layout, nodeById],
  )

  if (chain.nodes.length === 0) {
    return <p className="empty-state">{t('chain.empty')}</p>
  }

  return (
    <div className="chain-diagram">
      <div className="chain-summary">
        <div className="stat-card">
          <span className="stat-label">{t('chain.importCost')}</span>
          <strong>{formatMoney(chain.importCost, currency, lang)}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t('chain.exportRevenue')}</span>
          <strong className="positive">{formatMoney(chain.exportRevenue, currency, lang)}</strong>
        </div>
        <div className="stat-card stat-card--accent">
          <span className="stat-label">{t('chain.margin')}</span>
          <strong className={chain.margin != null && chain.margin < 0 ? 'negative' : 'positive'}>
            {formatMoney(chain.margin, currency, lang)}
          </strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t('chain.productMargin')}</span>
          <strong>{formatMoney(chain.productMargin, currency, lang)}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t('chain.marginPct')}</span>
          <strong>{formatPercent(chain.marginPct, lang)}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t('chain.totalBuildings')}</span>
          <strong>{formatNumber(chain.totalBuildings, lang, 2)}</strong>
        </div>
      </div>

      {chain.warnings.length > 0 && (
        <div className="notice notice--warning chain-warning">
          <strong>{t('chain.missing')}</strong>
          <p className="small">{t('chain.missingHint')}</p>
          <ul>
            {chain.warnings.map((warning, index) => (
              <li key={`${warning.code}-${warning.resourceId ?? index}`}>
                {warningText(warning, t, lang, chain.nodes)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="chain-canvas-wrap">
        <div
          className="chain-canvas"
          style={{ width: layout.width, height: layout.height }}
          role="img"
          aria-label={t('chain.title')}
        >
          <svg
            className="chain-edges"
            width={layout.width}
            height={layout.height}
            aria-hidden="true"
          >
            <defs>
              {(Object.keys(ARROW_COLORS) as EdgeKind[]).map((kind) => (
                <marker
                  key={kind}
                  id={`chain-arrow-${kind}`}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill={ARROW_COLORS[kind]} />
                </marker>
              ))}
            </defs>
            {edges.map(({ edge, kind, path }) => (
              <path
                key={edge.id}
                d={path}
                className={`chain-edge chain-edge--${kind}`}
                markerEnd={`url(#chain-arrow-${kind})`}
              >
                <title>
                  {edge.rate != null
                    ? `${formatRate(edge.rate, lang)} t/j`
                    : t('chain.warning.missingRate', { resource: edge.resourceId })}
                </title>
              </path>
            ))}
          </svg>

          {[...layout.positioned.values()].map(({ node, x, y, width, height }) =>
            node.kind === 'building' ? (
              <div
                key={node.key}
                className={`chain-node chain-node--building${
                  node.buildingId === chain.producerId ? ' chain-node--final' : ''
                }`}
                style={{ left: x, top: y, width, height }}
                title={nodeName(node, lang)}
              >
                <div className="chain-node-head">
                  <span className="chain-node-title">{nodeName(node, lang)}</span>
                  {node.buildingId === chain.producerId && (
                    <span className="chain-role chain-role--final">
                      {t('chain.final')}
                    </span>
                  )}
                </div>
                <span className="chain-node-meta">
                  {t('chain.count', { count: formatCount(node.count, lang) })}
                </span>
              </div>
            ) : (
              <div
                key={node.key}
                className={`chain-node chain-node--${node.role}`}
                style={{ left: x, top: y, width, height }}
                title={`${nodeName(node, lang)} · ${formatRate(node.amount, lang)} t/j`}
              >
                <div className="chain-node-head">
                  <ResourceBadge resource={node.resource} lang={lang} size="sm" />
                  <div className="chain-node-body">
                    <span className="chain-node-title">{nodeName(node, lang)}</span>
                    <span className="chain-node-meta">
                      {formatRate(node.amount, lang)} t/j
                    </span>
                  </div>
                  {node.role !== 'intermediate' && (
                    <span className={`chain-role chain-role--${node.role}`}>
                      {t(`chain.${node.role}` as TranslationKey)}
                    </span>
                  )}
                </div>
                {(node.role === 'import' ||
                  node.role === 'export' ||
                  node.role === 'byproduct') && (
                  <span className="chain-node-value">
                    {formatMoney(node.unitPrice, currency, lang)} ·{' '}
                    {formatMoney(node.value, currency, lang)}
                  </span>
                )}
              </div>
            ),
          )}
        </div>
      </div>

      <div className="chain-legend">
        {(
          [
            ['import', t('chain.import')],
            ['intermediate', t('chain.intermediate')],
            ['export', t('chain.export')],
            ['byproduct', t('chain.byproduct')],
          ] as [string, string][]
        ).map(([role, label]) => (
          <span key={role}>
            <i className={`chain-dot chain-dot--${role}`} />
            {label}
          </span>
        ))}
        <span className="muted">{t('chain.zoom')}</span>
      </div>
    </div>
  )
}
