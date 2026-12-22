import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckIcon, DeleteKeyIcon } from './icons'
import { useCovered } from './lockLayer'

interface Props {
  value: string
  onChange: (v: string) => void
  /** Gets the digits typed, which may be newer than `value` when keys come fast. */
  onSubmit?: (value: string) => void
  maxLength?: number
  disabled?: boolean
  label: string
}

/** Large numeric keypad (glove friendly) that also accepts the physical keyboard. */
export function PinPad({ value, onChange, onSubmit, maxLength = 8, disabled, label }: Props) {
  const { t } = useTranslation()
  // Keys can arrive faster than React re-renders (a physical keyboard, a busy PC): keep the
  // latest digits here so none is lost and Enter submits all of them. A `value` we sent
  // ourselves is just catching up; any other one (cleared after a wrong PIN) replaces ours.
  const latest = useRef(value)
  // A keypad left open under the lock screen must not take the keys meant for the PIN.
  const covered = useCovered()
  const sent = useRef<string[]>([])
  useEffect(() => {
    const i = sent.current.indexOf(value)
    if (i >= 0) sent.current = sent.current.slice(i + 1)
    else { latest.current = value; sent.current = [] }
  }, [value])
  useEffect(() => {
    const emit = (v: string) => { latest.current = v; sent.current.push(v); onChange(v) }
    const onKey = (e: KeyboardEvent) => {
      if (disabled || covered) return
      const v = latest.current
      if (/^\d$/.test(e.key) && v.length < maxLength) emit(v + e.key)
      else if (e.key === 'Backspace') emit(v.slice(0, -1))
      else if (e.key === 'Enter' && onSubmit) {
        // In a dialog, Enter would also press the focused button (Cancel): the keypad owns it.
        e.preventDefault()
        onSubmit(v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onChange, onSubmit, maxLength, disabled, covered])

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
        {key(<CheckIcon size={28} strokeWidth={2.5} />, () => onSubmit?.(latest.current), t('pin.ok'), 'ok')}
      </div>
    </div>
  )
}
