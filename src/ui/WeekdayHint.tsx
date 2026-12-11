import { useFormat } from './hooks'
import { CalendarIcon } from './icons'

/** Local time from an <input type="date"> ("YYYY-MM-DD") or "datetime-local" value; undefined when empty or invalid. */
export function parseInputDate(value: string): number | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value)
  if (!m) return undefined
  const [, y, mo, d, h, mi] = m
  const t = new Date(Number(y), Number(mo) - 1, Number(d), Number(h ?? 0), Number(mi ?? 0)).getTime()
  return Number.isNaN(t) ? undefined : t
}

/**
 * Day of the week under a native date / date-time field. The phone's picker
 * (Android "Establecer fecha y hora") never shows it, so we do: "Viernes · 11 dic 2026 · 2:00 p. m.".
 * Hidden from screen readers: it repeats the field (which they read) and would change the field's label.
 */
export function WeekdayHint({ value, withTime }: { value: string; withTime?: boolean }) {
  const f = useFormat()
  const t = parseInputDate(value)
  if (t === undefined) return null
  const weekday = new Date(t).toLocaleDateString(f.locale, { weekday: 'long' })
  const date = new Date(t).toLocaleDateString(f.locale, { day: 'numeric', month: 'short', year: 'numeric' })
  const time = withTime ?? value.includes('T') ? f.time(t) : ''
  return (
    <span data-testid="weekday-hint" className="mt-1 flex items-center gap-1.5 text-sm font-normal text-text" aria-hidden>
      <CalendarIcon size={14} className="shrink-0 text-accent" />
      <b className="font-semibold">{weekday.charAt(0).toLocaleUpperCase(f.locale) + weekday.slice(1)}</b>
      <span className="text-muted">· {date}{time ? ` · ${time}` : ''}</span>
    </span>
  )
}
