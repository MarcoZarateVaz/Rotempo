import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckIcon, DeleteKeyIcon } from './icons'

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

  const key = (content: ReactNode, action: () => void, aria: string, tone: 'digit' | 'fn' | 'ok' = 'digit') => (
    <button
      key={aria}
      type="button"
      disabled={disabled}
      aria-label={aria}
      onClick={action}
      className={`flex min-h-16 items-center justify-center rounded-xl border font-mono text-2xl font-semibold shadow-panel transition duration-100 active:scale-[0.97] active:bg-accent active:text-on-accent motion-reduce:transform-none disabled:opacity-40 ${
        tone === 'ok' ? 'border-transparent bg-accent text-on-accent hover:brightness-105' : tone === 'fn' ? 'border-border bg-surface-3 text-muted hover:text-text' : 'border-border bg-surface-2 hover:border-border-strong'
      }`}
    >
      {content}
    </button>
  )
  return (
    <div className="mx-auto w-full max-w-xs">
      <p className="sr-only" aria-live="polite">{label}</p>
      <div className="mb-4 flex h-6 justify-center gap-3" aria-label={t('pin.digits', { count: value.length })}>
        {Array.from({ length: Math.max(4, value.length) }, (_, i) => (
          <span key={i} className={`h-3.5 w-3.5 rounded-full border-2 transition-colors ${i < value.length ? 'border-accent bg-accent' : 'border-border-strong'}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => key(d, () => value.length < maxLength && onChange(value + d), d))}
        {key(<DeleteKeyIcon size={26} />, () => onChange(value.slice(0, -1)), t('pin.delete'), 'fn')}
        {key('0', () => value.length < maxLength && onChange(value + '0'), '0')}
        {key(<CheckIcon size={28} strokeWidth={2.5} />, () => onSubmit?.(), t('pin.ok'), 'ok')}
      </div>
    </div>
  )
}
