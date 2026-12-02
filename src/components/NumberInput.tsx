import { useEffect, useRef, useState } from 'react'

interface Props {
  value: number | null
  onChange: (value: number | null) => void
  step?: string
  min?: string
  placeholder?: string
  ariaLabel?: string
}

export function NumberInput({
  value,
  onChange,
  step = '0.01',
  min,
  placeholder,
  ariaLabel,
}: Props) {
  const [text, setText] = useState(value == null ? '' : String(value))
  const lastValue = useRef<number | null>(value)

  useEffect(() => {
    if (lastValue.current !== value) {
      lastValue.current = value
      setText(value == null ? '' : String(value))
    }
  }, [value])

  return (
    <input
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      value={text}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(event) => {
        const raw = event.target.value
        setText(raw)
        if (raw.trim() === '') {
          lastValue.current = null
          onChange(null)
          return
        }
        const parsed = Number(raw.replace(',', '.'))
        if (Number.isFinite(parsed)) {
          lastValue.current = parsed
          onChange(parsed)
        }
      }}
    />
  )
}
