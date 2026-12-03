import { useEffect, useMemo, useState } from 'react'
import type {
  Building,
  Currency,
  Lang,
  Meta,
  Overrides,
  Resource,
  ResourceOverride,
  Tab,
} from './engine/types'
import { emptyOverrides } from './engine/types'
import type { Scenario } from './engine/scenario'
import { isScenario, decodeScenario } from './engine/share'
import {
  emptyCityProject,
  isCityProject,
  type CityProject,
  type CityTarget,
} from './engine/city'
import { translate, type TranslationKey } from './i18n'
import { PriceTable } from './components/PriceTable'
import { TransformCalculator } from './components/TransformCalculator'
import { CityPanel } from './components/CityPanel'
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
  city: 'wrsr:city',
  legacyScenario: 'wrsr:scenario',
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
  { id: 'transform', label: 'nav.transform' },
  { id: 'city', label: 'nav.scenarios' },
  { id: 'prices', label: 'nav.prices' },
  { id: 'settings', label: 'nav.settings' },
]

/** Old shared/local scenarios only kept processing lines: convert those to city targets. */
function cityProjectFromScenario(
  scenario: Scenario,
  lang: Lang,
): CityProject {
  const base = emptyCityProject(lang)
  return {
    ...base,
    name: scenario.name || base.name,
    targets: scenario.lines.flatMap((line) => {
      if (line.kind !== 'transform' || !line.outputResourceId) return []
      if (!Number.isFinite(line.amount) || line.amount <= 0) return []
      return [
        {
          id: line.id,
          productId: line.outputResourceId,
          producerId: line.buildingId,
          mode: line.mode,
          amount: line.amount,
        },
      ]
    }),
  }
}

export default function App() {
  const [lang, setLang] = usePersistentState<Lang>(STORAGE.lang, 'en')
  const [currency, setCurrency] = usePersistentState<Currency>(STORAGE.currency, 'RUB')
  const [overrides, setOverrides] = usePersistentState<Overrides>(
    STORAGE.overrides,
    emptyOverrides(),
  )
  const [cityProject, setCityProject] = usePersistentState<CityProject>(
    STORAGE.city,
    () => {
      const legacy = readStorage<Scenario | null>(STORAGE.legacyScenario, null)
      return isScenario(legacy)
        ? cityProjectFromScenario(legacy, 'en')
        : emptyCityProject('en')
    },
  )
  const [tab, setTab] = useState<Tab>('transform')
  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(null)

  useEffect(() => {
    const hash = window.location.hash
    if (!hash.startsWith('#scenario=')) return
    const decoded = decodeScenario(hash.slice('#scenario='.length))
    if (decoded) {
      setCityProject(cityProjectFromScenario(decoded, 'en'))
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
      setTab('city')
    }
  }, [setCityProject])

  const safeOverrides = useMemo<Overrides>(() => {
    if (!overrides || typeof overrides !== 'object') return emptyOverrides()
    return {
      resources: overrides.resources ?? {},
      buildings: overrides.buildings ?? {},
    }
  }, [overrides])

  const safeLang: Lang = lang === 'fr' ? 'fr' : 'en'
  const safeCurrency: Currency = currency === 'USD' ? 'USD' : 'RUB'
  const safeCityProject = isCityProject(cityProject)
    ? cityProject
    : emptyCityProject(safeLang)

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

  const applyPriceOverrides = (prices: Record<string, ResourceOverride>) => {
    setOverrides((previous) => {
      const base =
        previous && typeof previous === 'object' ? previous : emptyOverrides()
      return {
        ...base,
        resources: { ...(base.resources ?? {}), ...prices },
      }
    })
  }

  const addCityTarget = (target: CityTarget) => {
    setCityProject((previous) => {
      const base = isCityProject(previous)
        ? previous
        : emptyCityProject(safeLang)
      return { ...base, targets: [...base.targets, target] }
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
            t={t}
            selectedResourceId={selectedResourceId}
            onSelectResource={setSelectedResourceId}
            onImportPrices={applyPriceOverrides}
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
            t={t}
            onAddToCity={addCityTarget}
          />
        )}

        {tab === 'city' && (
          <CityPanel
            project={safeCityProject}
            onChange={setCityProject}
            buildings={buildings}
            resources={resources}
            resourceById={resourceById}
            buildingById={buildingById}
            lang={safeLang}
            currency={safeCurrency}
            t={t}
          />
        )}

        {tab === 'settings' && (
          <SettingsPanel
            lang={safeLang}
            setLang={setLang}
            currency={safeCurrency}
            setCurrency={setCurrency}
            resources={resources}
            buildings={buildings}
            resourceById={resourceById}
            buildingById={buildingById}
            meta={META}
            overrides={safeOverrides}
            setOverrides={setOverrides}
            onImportPrices={applyPriceOverrides}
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
