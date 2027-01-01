import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'
import { SpinnerIcon } from '../../ui/icons'

const PARTS = 4, SIZE = 5
const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')
/** Two codes are the same whatever the case and the dashes, as for the server. */
export const sameCode = (a = '', b = '') => !!clean(a) && clean(a) === clean(b)

/** The server's code, in its four groups of five: each one full goes on to the next, and a whole code can be pasted (1.66, Joker). `onCode` answers what is wrong, if anything. */
export function CodeForm({ onCode, onCancel, submit }: { onCode: (code: string) => Promise<string | void>; onCancel?: () => void; submit?: string }) {
  const { t } = useTranslation()
  const [parts, setParts] = useState<string[]>(Array(PARTS).fill(''))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const boxes = useRef<Array<HTMLInputElement | null>>([])
  const full = parts.every((p) => p.length === SIZE)

  const write = (i: number, typed: string) => {
    const text = clean(typed), next = [...parts]
    // One more in a box that is full doesn't wipe the next one.
    if (text.length === SIZE + 1 && parts[i + 1]) return
    next[i] = text.slice(0, SIZE)
    // Pasted whole, or typed fast: what doesn't fit goes on in the next ones.
    for (let k = i + 1; k < PARTS && text.length > (k - i) * SIZE; k++) next[k] = text.slice((k - i) * SIZE, (k - i + 1) * SIZE)
    setParts(next)
    setError('')
    if (text.length >= SIZE && text.length > parts[i]!.length) boxes.current[Math.min(PARTS - 1, i + Math.floor(text.length / SIZE))]?.focus()
  }
  const send = async () => {
    if (!full || busy) return
    setBusy(true)
    try { setError((await onCode(parts.join('-'))) ?? '') } finally { setBusy(false) }
  }
  return (
    <form className="mini-down space-y-3" onSubmit={(e) => { e.preventDefault(); void send() }}>
      <fieldset>
        <legend className="label">{t('sync.code')}</legend>
        <div className="mt-1 flex items-center gap-1">
          {parts.map((p, i) => (
            <span key={i} className="flex min-w-0 flex-1 items-center gap-1">
              {i > 0 && <span aria-hidden className="text-muted">-</span>}
              <input ref={(el) => { boxes.current[i] = el }} className="input min-w-0 !px-1 text-center font-mono uppercase" value={p} aria-label={t('sync.codePart', { n: i + 1, total: PARTS })}
                autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} onFocus={(e) => e.target.select()} onChange={(e) => write(i, e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Backspace' && !p && i) { e.preventDefault(); boxes.current[i - 1]?.focus() } }} />
            </span>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {onCancel && <Button onClick={onCancel}>{t('common.cancel')}</Button>}
        <Button type="submit" variant="primary" disabled={busy || !full} icon={busy ? SpinnerIcon : undefined}>{submit ?? t('sync.connect')}</Button>
      </div>
    </form>
  )
}
