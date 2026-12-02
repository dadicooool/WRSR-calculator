import type { Scenario, ScenarioLine } from './scenario'

function toBase64(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64(value: string): string {
  const binary = atob(value)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function isScenarioLine(value: unknown): value is ScenarioLine {
  if (!value || typeof value !== 'object') return false
  const line = value as Record<string, unknown>
  if (line.kind === 'transform') {
    return (
      typeof line.id === 'string' &&
      typeof line.buildingId === 'string' &&
      (line.mode === 'output' || line.mode === 'buildings') &&
      typeof line.amount === 'number' &&
      (line.currency === 'RUB' || line.currency === 'USD') &&
      (line.priceMode === 'buy' || line.priceMode === 'sell')
    )
  }
  if (line.kind === 'import' || line.kind === 'export') {
    return (
      typeof line.id === 'string' &&
      typeof line.resourceId === 'string' &&
      typeof line.amount === 'number' &&
      (line.currency === 'RUB' || line.currency === 'USD')
    )
  }
  return false
}

export function isScenario(value: unknown): value is Scenario {
  if (!value || typeof value !== 'object') return false
  const scenario = value as Record<string, unknown>
  return (
    typeof scenario.id === 'string' &&
    typeof scenario.name === 'string' &&
    typeof scenario.createdAt === 'string' &&
    Array.isArray(scenario.lines) &&
    scenario.lines.every(isScenarioLine)
  )
}

export function encodeScenario(scenario: Scenario): string {
  return encodeURIComponent(toBase64(JSON.stringify(scenario)))
}

export function decodeScenario(payload: string): Scenario | null {
  try {
    const parsed: unknown = JSON.parse(fromBase64(decodeURIComponent(payload)))
    return isScenario(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function scenarioShareUrl(scenario: Scenario): string {
  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`
  return `${base}#scenario=${encodeScenario(scenario)}`
}
