import type { TimeEntry } from './types'

export const MS_MIN = 60_000
export const MS_HOUR = 3_600_000
export const MS_DAY = 86_400_000

/** Duration of a session; open sessions count up to `now`. Never negative. */
export const entryMs = (e: Pick<TimeEntry, 'startAt' | 'endAt'>, now: number) =>
  Math.max(0, (e.endAt ?? now) - e.startAt)

export const isOpen = (e: Pick<TimeEntry, 'endAt' | 'deletedAt'>) => e.endAt === undefined && !e.deletedAt

export const live = <T extends { deletedAt?: number }>(rows: T[]) => rows.filter((r) => !r.deletedAt)

export function sumMs(entries: TimeEntry[], now: number, pred: (e: TimeEntry) => boolean = () => true): number {
  let total = 0
  for (const e of entries) if (!e.deletedAt && pred(e)) total += entryMs(e, now)
  return total
}

/** "H:MM:SS" for the big timer; hours can exceed 24. */
export function formatClock(ms: number): string {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

/** "12 h 05 min" style, using Intl for number formatting. */
export function formatHours(ms: number, locale: string): string {
  const totalMin = Math.round(ms / MS_MIN)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  const nf = new Intl.NumberFormat(locale)
  // Spaces that never break: a time is not left half on one line and half on the next.
  return h > 0 ? `${nf.format(h)}\u00a0h\u00a0${String(m).padStart(2, '0')}\u00a0min` : `${m}\u00a0min`
}

/** Decimal hours (e.g. 7.5) as used on payroll timesheets. */
export const decimalHours = (ms: number) => Math.round((ms / MS_HOUR) * 100) / 100

/** Splits a session at local midnights so each piece belongs to one calendar day. */
export function splitByDay(startAt: number, endAt: number): Array<{ day: string; ms: number }> {
  const out: Array<{ day: string; ms: number }> = []
  let cur = startAt
  while (cur < endAt) {
    const d = new Date(cur)
    const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
    const end = Math.min(next, endAt)
    out.push({ day: dayKey(cur), ms: end - cur })
    cur = end
  }
  return out
}

/** Local calendar day as "YYYY-MM-DD". */
export function dayKey(t: number): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const startOfDay = (t: number) => {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** Monday 00:00 of the week containing t. */
export const startOfWeek = (t: number) => {
  const d = new Date(startOfDay(t))
  const dow = (d.getDay() + 6) % 7
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow).getTime()
}

export const addDays = (t: number, n: number) => {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()).getTime()
}

/** Value for <input type="datetime-local"> in local time. */
export const toLocalInput = (t: number) => {
  const d = new Date(t - new Date(t).getTimezoneOffset() * MS_MIN)
  return d.toISOString().slice(0, 16)
}
export const fromLocalInput = (v: string) => new Date(v).getTime()
