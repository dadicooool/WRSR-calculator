import type { Dispatch, SetStateAction } from 'react'
import type {
  Building,
  Currency,
  Lang,
  Meta,
  Overrides,
  Resource,
  ResourceOverride,
} from '../engine/types'
import type { TranslationKey } from '../i18n'
import { DataPanel } from './DataPanel'

interface Props {
  lang: Lang
  setLang: (lang: Lang) => void
  currency: Currency
  setCurrency: (currency: Currency) => void
  resources: Resource[]
  buildings: Building[]
  resourceById: Map<string, Resource>
  buildingById: Map<string, Building>
  meta: Meta
  overrides: Overrides
  setOverrides: Dispatch<SetStateAction<Overrides>>
  onImportPrices: (overrides: Record<string, ResourceOverride>) => void
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}

export function SettingsPanel({
  lang,
  setLang,
  currency,
  setCurrency,
  resources,
  buildings,
  resourceById,
  buildingById,
  meta,
  overrides,
  setOverrides,
  onImportPrices,
  t,
}: Props) {
  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h2>{t('settings.title')}</h2>
          <p className="muted">{t('settings.subtitle')}</p>
        </div>
        <span className="pill">{t('settings.saved')}</span>
      </header>

      <div className="panel">
        <div className="form-grid">
          <label className="field">
            <span>{t('settings.language')}</span>
            <select value={lang} onChange={(event) => setLang(event.target.value as Lang)}>
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </label>

          <label className="field">
            <span>{t('settings.currency')}</span>
            <select
              value={currency}
              onChange={(event) => setCurrency(event.target.value as Currency)}
            >
              <option value="RUB">Rouble (₽)</option>
              <option value="USD">Dollar ($)</option>
            </select>
          </label>

        </div>
        <div className="button-row">
          <button
            type="button"
            className="button"
            onClick={() => {
              setCurrency('RUB')
            }}
          >
            {t('settings.reset')}
          </button>
        </div>
      </div>

      <DataPanel
        resources={resources}
        buildings={buildings}
        resourceById={resourceById}
        buildingById={buildingById}
        meta={meta}
        lang={lang}
        overrides={overrides}
        setOverrides={setOverrides}
        onImportPrices={onImportPrices}
        t={t}
      />

      <div className="panel">
        <h3>{t('settings.about')}</h3>
        <p className="muted">{t('settings.aboutText')}</p>
        <p className="muted small">{t('settings.localOnly')}</p>
        <div className="button-row">
          <a
            className="button"
            href="https://github.com/dadicooool/WRSR-calculator"
            target="_blank"
            rel="noreferrer"
          >
            {t('settings.github')}
          </a>
        </div>
        <p className="muted small">{t('settings.version')} 0.1.0</p>
      </div>
    </section>
  )
}
