import { useRef, useState } from 'react'
import type { ResourceOverride } from '../engine/types'
import { importSavePrices, type SaveImportResult } from '../engine/saveImport'
import type { TranslationKey } from '../i18n'

interface Props {
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
  onApply: (overrides: Record<string, ResourceOverride>) => void
}

export function SaveImportPanel({ t, onApply }: Props) {
  const [preview, setPreview] = useState<SaveImportResult | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const chooseFile = async (file: File | undefined) => {
    if (!file) return
    setMessage(null)
    setError(null)
    try {
      const text = await file.text()
      const result = importSavePrices(text)
      if (!result) {
        setPreview(null)
        setError(t('save.importError'))
        return
      }
      setPreview(result)
      setFileName(file.name)
    } catch {
      setPreview(null)
      setError(t('save.importError'))
    }
  }

  const apply = () => {
    if (!preview) return
    onApply(preview.overrides)
    setPreview(null)
    setFileName(null)
    setError(null)
    setMessage(t('save.applied', { count: Object.keys(preview.overrides).length }))
  }

  const cancel = () => {
    setPreview(null)
    setFileName(null)
    setError(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const dateLabel =
    preview?.parsed.day != null && preview.parsed.year != null
      ? `${preview.parsed.day} · ${preview.parsed.year}`
      : null

  return (
    <div className="panel save-import">
      <div className="panel-header">
        <div>
          <h3>{t('save.importTitle')}</h3>
          <p className="muted small">{t('save.importSubtitle')}</p>
        </div>
        <button
          type="button"
          className="button"
          onClick={() => inputRef.current?.click()}
        >
          {t('save.chooseFile')}
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".ini,text/plain"
        hidden
        onChange={(event) => {
          void chooseFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      {message && <p className="notice notice--success">{message}</p>}
      {error && <p className="notice notice--warning">{error}</p>}

      {preview && (
        <div className="save-preview">
          <div className="stat-grid stat-grid--small">
            <div className="stat-card">
              <span className="stat-label">{t('save.file')}</span>
              <strong className="save-file-name">{fileName ?? 'stats.ini'}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('save.date')}</span>
              <strong>{dateLabel ?? t('common.unknown')}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('save.matched')}</span>
              <strong>{preview.matched.length}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('save.unmatched')}</span>
              <strong>{preview.unmatched.length}</strong>
            </div>
          </div>

          {preview.unmatched.length > 0 && (
            <p className="muted small">
              {t('save.unmatchedHint')}{' '}
              {preview.unmatched.map((row) => row.key).join(', ')}
            </p>
          )}

          <div className="button-row">
            <button type="button" className="button button--primary" onClick={apply}>
              {t('save.apply')}
            </button>
            <button type="button" className="button" onClick={cancel}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}

      <p className="muted small">{t('save.localOnly')}</p>
    </div>
  )
}
