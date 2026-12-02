import { useState } from 'react'
import type { Lang, Resource } from '../engine/types'
import { resourceName } from '../engine/prices'

const CATEGORY_COLORS: Record<string, string> = {
  food: '#d98c3f',
  construction: '#b07c4f',
  metal: '#7c9bb5',
  chemicals: '#6fbf8f',
  energy: '#d4b14a',
  nuclear: '#9b7bd4',
  consumer: '#d46a9f',
  utility: '#5bb5c9',
  waste: '#8a8f98',
  rocket: '#c96b5a',
  other: '#9aa6b8',
}

function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

function iconUrl(resourceId: string): string {
  return `${import.meta.env.BASE_URL}icons/${resourceId}.png`
}

interface Props {
  resource?: Resource
  lang: Lang
  size?: 'sm' | 'md' | 'lg'
}

export function ResourceBadge({ resource, lang, size = 'md' }: Props) {
  const [failedId, setFailedId] = useState<string | null>(null)

  if (!resource) {
    return <span className={`resource-badge resource-badge--${size} resource-badge--unknown`}>?</span>
  }

  const name = resourceName(resource, lang)
  if (failedId === resource.id) {
    const color = CATEGORY_COLORS[resource.category] ?? CATEGORY_COLORS.other
    return (
      <span
        className={`resource-badge resource-badge--${size}`}
        style={{ background: color }}
        title={name}
        aria-hidden="true"
      >
        {initials(name)}
      </span>
    )
  }

  return (
    <span
      className={`resource-badge resource-badge--${size} resource-badge--icon`}
      title={name}
      aria-hidden="true"
    >
      <img
        src={iconUrl(resource.id)}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailedId(resource.id)}
      />
    </span>
  )
}
