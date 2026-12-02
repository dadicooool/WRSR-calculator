export type Lang = 'fr' | 'en'
export type Currency = 'RUB' | 'USD'
export type PriceMode = 'buy' | 'sell'
export type Tab = 'prices' | 'transform' | 'scenarios' | 'data' | 'settings'

export interface Resource {
  id: string
  nameFr: string
  nameEn: string
  category: string
  sellRub: number | null
  sellUsd: number | null
  buyRub: number | null
  buyUsd: number | null
  tradeable: boolean
  unit: string
}

export interface Building {
  id: string
  nameFr: string
  nameEn: string
  category: string
  workers: number | null
  power: number | null
  water: number | null
  inputs: Record<string, number | null>
  outputs: Record<string, number | null>
  dlc: string
  note?: string
  confidence?: string
}

export interface NullField {
  buildingId: string
  field: 'input' | 'output' | 'workers' | 'power' | 'water'
  resourceId?: string
}

export interface DataWarning {
  id: string
  message: string
}

export interface Validation {
  errors: string[]
  unknownResources: string[]
  missingPrices: string[]
  negativePrices: string[]
  nullFields: NullField[]
  warnings: DataWarning[]
}

export interface Meta {
  generatedAt: string
  game: string
  dataVersion: string
  buyMultiplier: number
  resourceCount: number
  buildingCount: number
  validation: Validation
}

export interface ResourceOverride {
  sellRub?: number | null
  sellUsd?: number | null
  tradeable?: boolean
}

export interface BuildingOverride {
  workers?: number | null
  power?: number | null
  water?: number | null
  inputs?: Record<string, number | null>
  outputs?: Record<string, number | null>
}

export interface Overrides {
  resources: Record<string, ResourceOverride>
  buildings: Record<string, BuildingOverride>
}

export function emptyOverrides(): Overrides {
  return { resources: {}, buildings: {} }
}
