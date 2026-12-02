import { useEffect, useMemo, useState } from 'react'
import type {
  Building,
  Currency,
  Lang,
  Meta,
  Overrides,
  Resource,
  Tab,
} from './engine/types'
import { emptyOverrides } from './engine/types'
import { emptyScenario, type Scenario, type TransformScenarioLine } from './engine/scenario'
import { isScenario, decodeScenario } from './engine/share'
import { translate, type TranslationKey } from './i18n'
import { PriceTable } from './components/PriceTable'
import { TransformCalculator } from './components/TransformCalculator'
import { ScenarioPanel } from './components/ScenarioPanel'
import { DataPanel } from './components/DataPanel'
import { SettingsPanel } from './components/SettingsPanel'
import resourcesJson from './data/resources.json'
import buildingsJson from './data/buildings.json'
import metaJson from './data/meta.json'

const BASE_RESOURCES = resourcesJson as unknown as Resource[]
const BASE_BUILDINGS = buildingsJson as unknown as Building[]
const META = metaJson as unknown as Meta

const STORAGE = {
  lang: 'wrsr:lang',
  currency: 'wrsr:currency',
  buyMultiplier: 'wrsr:buyMultiplier',
  scenario: 'wrsr:scenario',
  overrides: 'wrsr:overrides',
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function usePersistentState<T>(
  key: string,
  initial: T | (() => T),
): [T, (value: T | ((previous: T) => T)) => void] {
  const [state, setState] = useState<T>(() => {
    const fallback = typeof initial === 'function' ? (initial as () => T)() : initial
    return readStorage<T>(key, fallback)
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state))
    } catch {
      // Storage can be unavailable (private mode, quota). The app still works in memory.
    }
  }, [key, state])

  return [state, setState]
}

function applyOverrides(
  resources: Resource[],
  buildings: Building[],
  overrides: Overrides,
): { resources: Resource[]; buildings: Building[] } {
  return {
    resources: resources.map((resource) => {
      const override = overrides.resources[resource.id]
      return override ? { ...resource, ...override } : resource
    }),
    buildings: buildings.map((building) => {
      const override = overrides.buildings[building.id]
      if (!override) return building
      return {
        ...building,
        ...override,
        inputs: { ...building.inputs, ...(override.inputs ?? {}) },
        outputs: { ...building.outputs, ...(override.outputs ?? {}) },
      }
    }),
  }
}

const TABS: { id: Tab; label: TranslationKey }[] = [
  { id: 'prices', label: 'nav.prices' },
  { id: 'transform', label: 'nav.transform' },
  { id: 'scenarios', label: 'nav.scenarios' },
  { id: 'data', label: 'nav.data' },
  { id: 'settings', label: 'nav.settings' },
]

export default function App() {
  const [lang, setLang] = usePersistentState<Lang>(STORAGE.lang, 'fr')
  const [currency, setCurrency] = usePersistentState<Currency>(STORAGE.currency, 'RUB')
  const [buyMultiplier, setBuyMultiplier] = usePersistentState<number>(
    STORAGE.buyMultiplier,
    1.1,
  )
  const [overrides, setOverrides] = usePersistentState<Overrides>(
    STORAGE.overrides,
    emptyOverrides(),
  )
  const [scenario, setScenario] = usePersistentState<Scenario>(
    STORAGE.scenario,
    () => emptyScenario('fr'),
  )
  const [tab, setTab] = useState<Tab>('prices')
  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(null)

  useEffect(() => {
    const hash = window.location.hash
    if (!hash.startsWith('#scenario=')) return
    const decoded = decodeScenario(hash.slice('#scenario='.length))
    if (decoded) {
      setScenario(decoded)
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
      setTab('scenarios')
    }
  }, [setScenario])

  const safeOverrides = useMemo<Overrides>(() => {
    if (!overrides || typeof overrides !== 'object') return emptyOverrides()
    return {
      resources: overrides.resources ?? {},
      buildings: overrides.buildings ?? {},
    }
  }, [overrides])

  const safeLang: Lang = lang === 'en' ? 'en' : 'fr'
  const safeCurrency: Currency = currency === 'USD' ? 'USD' : 'RUB'
  const safeMultiplier =
    Number.isFinite(buyMultiplier) && buyMultiplier > 0 ? buyMultiplier : 1.1
  const safeScenario = isScenario(scenario) ? scenario : emptyScenario(safeLang)

  const { resources, buildings } = useMemo(
    () => applyOverrides(BASE_RESOURCES, BASE_BUILDINGS, safeOverrides),
    [safeOverrides],
  )

  const resourceById = useMemo(
    () => new Map(resources.map((resource) => [resource.id, resource])),
    [resources],
  )
  const buildingById = useMemo(
    () => new Map(buildings.map((building) => [building.id, building])),
    [buildings],
  )

  const t = (key: TranslationKey, vars?: Record<string, string | number>) =>
    translate(safeLang, key, vars)

  const addTransformLine = (line: TransformScenarioLine) => {
    setScenario((previous) => {
      const base = isScenario(previous) ? previous : emptyScenario(safeLang)
      return { ...base, lines: [...base.lines, line] }
    })
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <img className="brand-mark" src={`${import.meta.env.BASE_URL}site-logo.webp`} alt="" />
          <div>
            <h1>{t('app.title')}</h1>
            <p>{t('app.subtitle')}</p>
          </div>
        </div>

        <div className="header-controls">
          <div className="segmented segmented--compact" aria-label={t('settings.language')}>
            <button
              type="button"
              className={safeLang === 'fr' ? 'is-active' : undefined}
              onClick={() => setLang('fr')}
            >
              FR
            </button>
            <button
              type="button"
              className={safeLang === 'en' ? 'is-active' : undefined}
              onClick={() => setLang('en')}
            >
              EN
            </button>
          </div>
          <div className="segmented segmented--compact" aria-label={t('settings.currency')}>
            <button
              type="button"
              className={safeCurrency === 'RUB' ? 'is-active' : undefined}
              onClick={() => setCurrency('RUB')}
            >
              ₽
            </button>
            <button
              type="button"
              className={safeCurrency === 'USD' ? 'is-active' : undefined}
              onClick={() => setCurrency('USD')}
            >
              $
            </button>
          </div>
        </div>
      </header>

      <nav className="tabs" aria-label="Navigation">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? 'is-active' : undefined}
            onClick={() => setTab(item.id)}
          >
            {t(item.label)}
          </button>
        ))}
      </nav>

      <main className="app-main">
        {tab === 'prices' && (
          <PriceTable
            resources={resources}
            buildings={buildings}
            lang={safeLang}
            buyMultiplier={safeMultiplier}
            t={t}
            selectedResourceId={selectedResourceId}
            onSelectResource={setSelectedResourceId}
          />
        )}

        {tab === 'transform' && (
          <TransformCalculator
            buildings={buildings}
            resources={resources}
            resourceById={resourceById}
            buildingById={buildingById}
            lang={safeLang}
            currency={safeCurrency}
            buyMultiplier={safeMultiplier}
            t={t}
            onAddToScenario={addTransformLine}
          />
        )}

        {tab === 'scenarios' && (
          <ScenarioPanel
            scenario={safeScenario}
            onChange={setScenario}
            buildings={buildings}
            resources={resources}
            resourceById={resourceById}
            buildingById={buildingById}
            lang={safeLang}
            currency={safeCurrency}
            buyMultiplier={safeMultiplier}
            t={t}
          />
        )}

        {tab === 'data' && (
          <DataPanel
            resources={resources}
            buildings={buildings}
            resourceById={resourceById}
            buildingById={buildingById}
            meta={META}
            lang={safeLang}
            buyMultiplier={safeMultiplier}
            overrides={safeOverrides}
            setOverrides={setOverrides}
            t={t}
          />
        )}

        {tab === 'settings' && (
          <SettingsPanel
            lang={safeLang}
            setLang={setLang}
            currency={safeCurrency}
            setCurrency={setCurrency}
            buyMultiplier={safeMultiplier}
            setBuyMultiplier={setBuyMultiplier}
            meta={META}
            t={t}
          />
        )}
      </main>

      <footer className="app-footer">
        <p>{t('footer.disclaimer')}</p>
        <p className="muted small">
          {t('footer.sources')} · {t('footer.builtWith')} ·{' '}
          <a
            href="https://github.com/dadicooool/WRSR-calculator"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </p>
      </footer>
    </div>
  )
}
