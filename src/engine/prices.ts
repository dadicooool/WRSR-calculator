import type { Currency, Lang, Resource } from './types'

export function resourceName(resource: Resource, lang: Lang): string {
  return lang === 'fr' ? resource.nameFr : resource.nameEn
}

export function sellPrice(resource: Resource, currency: Currency): number | null {
  return currency === 'RUB' ? resource.sellRub : resource.sellUsd
}

/**
 * Buying prices are explicit in the data (`buyRub` / `buyUsd`). Older data
 * files only provided selling prices, so fall back to the selling price instead
 * of applying a hidden multiplier: the import screen reports what was updated.
 */
export function buyPrice(resource: Resource, currency: Currency): number | null {
  const buy = currency === 'RUB' ? resource.buyRub : resource.buyUsd
  return buy ?? sellPrice(resource, currency)
}

const locale = (lang: Lang) => (lang === 'fr' ? 'fr-FR' : 'en-US')

export function formatNumber(
  value: number | null | undefined,
  lang: Lang,
  digits = 2,
): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat(locale(lang), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function formatRate(value: number | null | undefined, lang: Lang): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat(locale(lang), {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(value)
}

export function formatMoney(
  value: number | null | undefined,
  currency: Currency,
  lang: Lang,
): string {
  if (value == null || !Number.isFinite(value)) return '—'
  const symbol = currency === 'RUB' ? '₽' : '$'
  return `${formatNumber(value, lang, 2)} ${symbol}`
}

export function formatPercent(
  value: number | null | undefined,
  lang: Lang,
): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return `${formatNumber(value * 100, lang, 1)} %`
}

export function formatDate(iso: string, lang: Lang): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(locale(lang), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
