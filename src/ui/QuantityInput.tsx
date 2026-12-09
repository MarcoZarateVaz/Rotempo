import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MinusIcon, PlusIcon } from './icons'

interface Props {
  label: string
  value: number
  onChange: (n: number) => void
  min?: number
  className?: string
}

/**
 * Whole-number field that is easy on a phone and with a mouse: a numeric keypad,
 * the current value selected on focus (typing replaces it, no need to erase the 1),
 * and large − / + buttons instead of the tiny browser arrows.
 */
export function QuantityInput({ label, value, onChange, min = 1, className = '' }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  const commit = (n: number) => onChange(Math.max(min, n))
  const btn = 'grid h-11 w-12 shrink-0 place-items-center rounded-lg border border-border bg-surface-2 text-text transition-colors hover:bg-surface-3 active:scale-95 disabled:opacity-40'
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <div className="mt-1 flex items-center gap-2">
        <button type="button" className={btn} aria-label={t('common.less')} disabled={value <= min} onClick={() => commit(value - 1)}><MinusIcon /></button>
        <input
          id={id}
          className="input min-w-0 flex-1 text-center font-mono text-lg tabular-nums"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          value={text}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '')
            setText(digits)
            if (digits && Number(digits) >= min) onChange(Number(digits))
          }}
          onBlur={() => { if (!text || Number(text) < min) setText(String(value)) }}
        />
        <button type="button" className={btn} aria-label={t('common.more')} onClick={() => commit(value + 1)}><PlusIcon /></button>
      </div>
    </div>
  )
}
