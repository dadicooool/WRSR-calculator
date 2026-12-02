import type { Currency, Lang, Meta } from '../engine/types'
import { formatDate, formatNumber } from '../engine/prices'
import type { TranslationKey } from '../i18n'
import { NumberInput } from './NumberInput'

interface Props {
  lang: Lang
  setLang: (lang: Lang) => void
  currency: Currency
  setCurrency: (currency: Currency) => void
  buyMultiplier: number
  setBuyMultiplier: (value: number) => void
  meta: Meta
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}

export function SettingsPanel({
  lang,
  setLang,
  currency,
  setCurrency,
  buyMultiplier,
  setBuyMultiplier,
  meta,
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

          <label className="field">
            <span>{t('settings.buyMultiplier')}</span>
            <NumberInput
              value={buyMultiplier}
              step="0.01"
              min="0.01"
              onChange={(value) => setBuyMultiplier(value ?? 1.1)}
            />
          </label>
        </div>
        <p className="muted small">{t('settings.buyMultiplierHint')}</p>
        <div className="button-row">
          <button
            type="button"
            className="button"
            onClick={() => {
              setCurrency('RUB')
              setBuyMultiplier(1.1)
            }}
          >
            {t('settings.reset')}
          </button>
        </div>
      </div>

      <div className="panel">
        <h3>{t('settings.data')}</h3>
        <div className="data-meta">
          <div>
            <span className="muted small">{t('data.game')}</span>
            <strong>{meta.game}</strong>
          </div>
          <div>
            <span className="muted small">{t('data.dataVersion')}</span>
            <strong>{meta.dataVersion}</strong>
          </div>
          <div>
            <span className="muted small">{t('data.generatedAt')}</span>
            <strong>{formatDate(meta.generatedAt, lang)}</strong>
          </div>
          <div>
            <span className="muted small">{t('data.resourceCount')}</span>
            <strong>{formatNumber(meta.resourceCount, lang, 0)}</strong>
          </div>
          <div>
            <span className="muted small">{t('data.buildingCount')}</span>
            <strong>{formatNumber(meta.buildingCount, lang, 0)}</strong>
          </div>
          <div>
            <span className="muted small">{t('settings.buyMultiplier')}</span>
            <strong>{formatNumber(buyMultiplier, lang, 2)}</strong>
          </div>
        </div>
      </div>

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
