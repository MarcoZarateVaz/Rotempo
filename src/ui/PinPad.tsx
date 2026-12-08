import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  value: string
  onChange: (v: string) => void
  onSubmit?: () => void
  maxLength?: number
  disabled?: boolean
  label: string
}

/** Large numeric keypad (glove friendly) that also accepts the physical keyboard. */
export function PinPad({ value, onChange, onSubmit, maxLength = 8, disabled, label }: Props) {
  const { t } = useTranslation()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled) return
      if (/^\d$/.test(e.key) && value.length < maxLength) onChange(value + e.key)
      else if (e.key === 'Backspace') onChange(value.slice(0, -1))
      else if (e.key === 'Enter') onSubmit?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [value, onChange, onSubmit, maxLength, disabled])

  const key = (content: string, action: () => void, aria?: string) => (
    <button
      type="button"
      disabled={disabled}
      aria-label={aria ?? content}
      onClick={action}
      className="min-h-16 rounded-xl border border-border bg-surface text-2xl font-semibold active:bg-accent active:text-on-accent disabled:opacity-40"
    >
      {content}
    </button>
  )
  return (
    <div className="mx-auto w-full max-w-xs">
      <p className="sr-only" aria-live="polite">{label}</p>
      <div className="mb-4 flex h-6 justify-center gap-3" aria-label={t('pin.digits', { count: value.length })}>
        {Array.from({ length: Math.max(4, value.length) }, (_, i) => (
          <span key={i} className={`h-4 w-4 rounded-full border-2 border-steel ${i < value.length ? 'bg-accent border-accent' : ''}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => key(d, () => value.length < maxLength && onChange(value + d)))}
        {key('⌫', () => onChange(value.slice(0, -1)), t('pin.delete'))}
        {key('0', () => value.length < maxLength && onChange(value + '0'))}
        {key('✓', () => onSubmit?.(), t('pin.ok'))}
      </div>
    </div>
  )
}
