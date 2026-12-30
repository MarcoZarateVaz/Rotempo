import type { TimeEntry, WorkSchedule } from './types'
import { addDays, dayKey, startOfDay, MS_MIN } from './time'
import { hm, isOvernight, isWorkDay, shiftDay, shiftDayStart, shiftEndOn, shiftStartOn } from './schedule'

/**
 * Working-time arithmetic. Only time inside the schedule (work days, start–end,
 * minus the meal break) counts as ordinary time. Time outside it counts only
 * when the session is marked as overtime, and then as extra hours. The meal
 * break never counts, except on a day someone said they skipped it (1.57).
 */

const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0))


/** Meal break of the day containing `day`, clipped to the shift (null when none or not a work day). */
export function mealWindow(day: number, s: WorkSchedule): [number, number] | null {
  if (!isWorkDay(day, s) || s.noLunch?.some((x) => x.day === dayKey(day))) return null
  const d0 = startOfDay(day)
  const st = shiftStartOn(day, s)
  const en = shiftEndOn(day, s)
  // On a night shift the break can fall after midnight.
  const at = (v?: string) => (isOvernight(s) && hm(v) < hm(s.start) ? addDays(d0, 1) : d0) + hm(v) * MS_MIN
  const ms = at(s.mealStart)
  const me = at(s.mealEnd)
  if (Number.isNaN(ms) || Number.isNaN(me) || me <= ms) return null
  const a = Math.max(ms, st)
  const b = Math.min(me, en)
  return b > a ? [a, b] : null
}

/** Ordinary work windows of the shift that starts on the day containing `day` (meal removed). */
export function dayWindows(day: number, s: WorkSchedule): Array<[number, number]> {
  if (!isWorkDay(day, s)) return []
  const st = shiftStartOn(day, s)
  const en = shiftEndOn(day, s)
  if (Number.isNaN(st) || Number.isNaN(en) || en <= st) return []
  const meal = mealWindow(day, s)
  if (!meal) return [[st, en]]
  return ([[st, meal[0]], [meal[1], en]] as Array<[number, number]>).filter(([a, b]) => b > a)
}

/** Ordinary hours of one full work day (e.g. 7:00–16:00 with a 1 h meal = 8 h). */
export function dailyHoursMs(s: WorkSchedule): number {
  const monday = new Date(2024, 0, 1).getTime()
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i)
    const w = dayWindows(d, s)
    if (w.length) return w.reduce((a, [x, y]) => a + y - x, 0)
  }
  return 0
}

export interface ScheduleSplit {
  inside: number
  meal: number
  outside: number
}

/** Splits [start, end) into time inside the schedule, meal-break time and the rest. */
export function splitBySchedule(start: number, end: number, s: WorkSchedule): ScheduleSplit {
  if (end <= start) return { inside: 0, meal: 0, outside: 0 }
  let inside = 0
  let meal = 0
  // Last night's shift may still be going on at `start`.
  for (let d = addDays(startOfDay(start), isOvernight(s) ? -1 : 0); d < end; d = addDays(d, 1)) {
    for (const [a, b] of dayWindows(d, s)) inside += overlap(start, end, a, b)
    const m = mealWindow(d, s)
    if (m) meal += overlap(start, end, m[0], m[1])
  }
  return { inside, meal, outside: Math.max(0, end - start - inside - meal) }
}

/** True when `t` falls outside the ordinary schedule (the meal break counts as inside). */
export function isOutsideSchedule(t: number, s: WorkSchedule): boolean {
  const day = shiftDay(t, s)
  if (dayWindows(day, s).some(([a, b]) => t >= a && t < b)) return false
  const m = mealWindow(day, s)
  return !(m && t >= m[0] && t < m[1])
}

/** Punching in up to this long before the shift is just being early: nothing to ask. */
export const EARLY_GRACE_MS = 30 * MS_MIN
/** Time after the shift shorter than this is just putting things away: nothing to ask. */
export const LATE_GRACE_MS = 30 * MS_MIN
/** Longer than this it is not one stretch of work but a forgotten punch out. */
const MAX_STRETCH_MS = 16 * 60 * MS_MIN
/** Before this hour, someone in since last evening is just working late, not back the next day. */
const NIGHT_END_MS = 5 * 60 * MS_MIN

/** Punching in at `t` would count nothing unless it is overtime (a bit early for the shift is fine). */
export const isOffShift = (t: number, s: WorkSchedule) => {
  const first = dayWindows(shiftDay(t, s), s)[0]
  return isOutsideSchedule(t, s) && !(first && t < first[0] && t >= first[0] - EARLY_GRACE_MS)
}

/** Still open since an earlier day (at `now`): most likely the punch out was forgotten. */
export const isForgotten = (e: Pick<TimeEntry, 'startAt'>, now: number, s?: WorkSchedule) =>
  s && isOvernight(s) ? shiftDay(e.startAt, s) < shiftDay(now, s) : startOfDay(e.startAt) < startOfDay(now) && !(now < startOfDay(now) + NIGHT_END_MS && now - e.startAt <= MAX_STRETCH_MS)

/** One day of a session left open since an earlier day. */
export interface OpenDay {
  /** The real punch in on the first day; the start of the shift on the others. */
  start: number
  /** The end of that day's shift, taken for granted. Unset when they came in after it: only they know. */
  end?: number
  /** Today, with the shift still going on: still working, nothing to ask. */
  running?: boolean
}

/**
 * The days a forgotten punch out left to confirm (Joker, 1.41): everyone is taken to have left at the end of the
 * shift every day and come back at its start. Days off are left out, except the one of the punch in itself.
 */
export function openDays(startAt: number, now: number, s: WorkSchedule): OpenDay[] {
  const today = shiftDay(now, s)
  const first0 = shiftDay(startAt, s)
  const out: OpenDay[] = []
  for (let d = first0; d <= today; d = addDays(d, 1)) {
    const first = d === first0
    if (!first && !isWorkDay(d, s)) continue
    const start = first ? startAt : shiftStartOn(d, s)
    const end = shiftEndOn(d, s)
    if (d === today && now < end) {
      if (now > start) out.push({ start, running: true })
    } else out.push(end > start ? { start, end } : { start })
  }
  return out
}

/** When someone who forgot to punch out probably left: the end of that day's shift, if they came in during it. */
export function likelyOut(startAt: number, s: WorkSchedule): number | undefined {
  const last = dayWindows(shiftDay(startAt, s), s).at(-1)
  return last && startAt < last[1] ? last[1] : undefined
}

/**
 * Time of a session that would be dropped if it ends at `endAt`: worth asking whether it was overtime.
 * 0 when there is nothing to ask (already overtime, asked when punching in, a few minutes, or days on end).
 */
export function lateMs(e: Pick<TimeEntry, 'startAt' | 'overtime'>, endAt: number, s: WorkSchedule): number {
  if (e.overtime || isOffShift(e.startAt, s) || endAt - e.startAt > MAX_STRETCH_MS) return 0
  const { outside } = splitBySchedule(e.startAt, endAt, s)
  return outside >= LATE_GRACE_MS ? outside : 0
}

/** End time after adding `ms` of ordinary work from `start`, walking the schedule windows. */
export function addWorkTime(start: number, ms: number, s: WorkSchedule): number {
  if (ms <= 0) return start
  let left = ms
  let d = addDays(startOfDay(start), isOvernight(s) ? -1 : 0)
  for (let guard = 0; guard < 800; guard++, d = addDays(d, 1)) {
    for (const [a, b] of dayWindows(d, s)) {
      const from = Math.max(a, start)
      if (b <= from) continue
      const take = Math.min(left, b - from)
      left -= take
      if (left <= 0) return from + take
    }
  }
  return start + ms
}

/** What is needed of a session to count it. */
type Counted = Pick<TimeEntry, 'startAt' | 'endAt' | 'overtime' | 'deletedAt' | 'shift' | 'personId'>

/**
 * The shift a session is counted with: the one it came with from another phone (1.42), or this device's, where the days
 * without lunch are only for whoever skipped it (1.57). Waiting time is nobody's, so it always leaves the lunch out.
 * With `startAt`, the hours that were set that day (see changeHours).
 */
export function shiftOf(e: Partial<Pick<TimeEntry, 'shift' | 'personId' | 'startAt'>>, s: WorkSchedule): WorkSchedule {
  const own = e.shift ?? (s.noLunch?.length ? { ...s, noLunch: s.noLunch.filter((x) => x.personId === e.personId) } : s)
  const old = e.startAt === undefined ? undefined : own.past?.find((p) => e.startAt! < p.before)
  return old ? { ...own, workDays: old.workDays, start: old.start, end: old.end, mealStart: old.mealStart, mealEnd: old.mealEnd, past: undefined } : own
}

/** New hours or work days, from today on: the days before keep the ones they had, so work already billed doesn't change. */
export function changeHours(s: WorkSchedule, patch: Partial<WorkSchedule>, now: number): WorkSchedule {
  const { workDays, start, end, mealStart, mealEnd, past = [] } = s
  const before = startOfDay(now)
  return { ...s, ...patch, past: past.at(-1)?.before === before ? past : [...past, { before, workDays, start, end, mealStart, mealEnd }] }
}

/** Sessions whose time changes when `day` ("YYYY-MM-DD") becomes a day off, and how much stops counting (1.58). */
export function dayOffEffect(entries: TimeEntry[], day: string, now: number, s: WorkSchedule): { ms: number; jobIds: string[] } {
  const others = (s.holidays ?? []).filter((h) => h !== day)
  const lost = (e: TimeEntry) => effectiveMs(e, now, { ...s, holidays: others }) - effectiveMs(e, now, { ...s, holidays: [...others, day] })
  const hit = entries.filter((e) => e.kind === 'work' && lost(e) > 0)
  return { ms: hit.reduce((a, e) => a + lost(e), 0), jobIds: [...new Set(hit.map((e) => e.jobId))] }
}

export interface WorkMs {
  ordinary: number
  extra: number
}

const end = (e: Pick<TimeEntry, 'startAt' | 'endAt'>, now: number) => Math.max(e.startAt, e.endAt ?? now)

/**
 * Countable time of one session. Without a schedule (tests, legacy callers) the
 * raw duration counts as ordinary time. Time that came from a phone with its own shift
 * is counted with that shift (1.42), not with this device's.
 */
export function entryWork(e: Counted, now: number, s?: WorkSchedule): WorkMs {
  if (e.deletedAt) return { ordinary: 0, extra: 0 }
  const fin = end(e, now)
  if (!s) return { ordinary: fin - e.startAt, extra: 0 }
  const sp = splitBySchedule(e.startAt, fin, shiftOf(e, s))
  return { ordinary: sp.inside, extra: e.overtime ? sp.outside : 0 }
}

export const effectiveMs = (e: Counted, now: number, s?: WorkSchedule) => {
  const w = entryWork(e, now, s)
  return w.ordinary + w.extra
}

export function sumWork(entries: TimeEntry[], now: number, s: WorkSchedule | undefined, pred: (e: TimeEntry) => boolean = () => true): WorkMs {
  const out = { ordinary: 0, extra: 0 }
  for (const e of entries) {
    if (e.deletedAt || !pred(e)) continue
    const w = entryWork(e, now, s)
    out.ordinary += w.ordinary
    out.extra += w.extra
  }
  return out
}

export const sumEffective = (entries: TimeEntry[], now: number, s: WorkSchedule | undefined, pred?: (e: TimeEntry) => boolean) => {
  const w = sumWork(entries, now, s, pred)
  return w.ordinary + w.extra
}

/** Waiting time counts working hours only (a weekend waiting for parts is not 48 h lost). */
export const waitingMs = (e: Pick<TimeEntry, 'startAt' | 'endAt' | 'deletedAt'>, now: number, s?: WorkSchedule) =>
  e.deletedAt ? 0 : s ? splitBySchedule(e.startAt, end(e, now), shiftOf({ startAt: e.startAt }, s)).inside : end(e, now) - e.startAt

function union(intervals: Array<[number, number]>): Array<[number, number]> {
  const sorted = intervals.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])
  const out: Array<[number, number]> = []
  for (const [a, b] of sorted) {
    const last = out[out.length - 1]
    if (last && a <= last[1]) last[1] = Math.max(last[1], b)
    else out.push([a, b])
  }
  return out
}

/**
 * Elapsed working time of a team on the same work: the union of everyone's
 * sessions, so two people working side by side count once.
 */
export function elapsedEffective(entries: TimeEntry[], now: number, s?: WorkSchedule): number {
  const live = entries.filter((e) => !e.deletedAt)
  const total = (list: Array<[number, number]>) => union(list).reduce((a, [x, y]) => a + y - x, 0)
  if (!s) return total(live.map((e) => [e.startAt, end(e, now)]))
  return total(live.flatMap((e) => counted(e, end(e, now), shiftOf(e, s))))
}

/** The stretches of a session that count: inside its shift, and what is outside too if it is overtime (never the meal). */
function counted(e: Counted, fin: number, s: WorkSchedule): Array<[number, number]> {
  const out: Array<[number, number]> = []
  let from = e.startAt
  for (let d = addDays(startOfDay(e.startAt), isOvernight(s) ? -1 : 0); d < fin; d = addDays(d, 1)) {
    if (!e.overtime) { for (const [a, b] of dayWindows(d, s)) out.push([Math.max(a, e.startAt), Math.min(b, fin)]); continue }
    const m = mealWindow(d, s)
    if (!m || m[1] <= from) continue
    if (m[0] >= fin) break
    out.push([from, m[0]])
    from = m[1]
  }
  if (e.overtime) out.push([from, fin])
  return out
}

export interface DaySegment {
  /** Shown start and end of this day's piece (end is `now` for an open session's last day). */
  from: number
  to: number
  /** Countable time of the piece (same rules as entryWork). */
  ms: number
  /** True on the piece that holds the real punch out (or the open end). */
  last: boolean
}

/**
 * Splits one session into one piece per calendar day, for reports. A session
 * punched in on Monday 8:00 and out on Wednesday 11:00 gives Monday 8:00–16:00,
 * Tuesday 7:00–16:00 and Wednesday 7:00–11:00: the first piece keeps the real
 * punch in, the last one the real punch out, and the days in between follow the
 * shift. Overtime sessions are cut at midnight instead (between two shifts, on a night
 * shift), since their time outside the shift counts. Days with nothing to count (weekends, holidays) are left out,
 * unless the whole session counts nothing, which then stays as one piece.
 * Stored punches are not touched.
 */
export const splitEntryByDay = (e: Counted, now: number, shop?: WorkSchedule): DaySegment[] =>
  // Whole minutes, as they are printed: the rows of the time log add up to its totals.
  segmentsOf(e, now, shop).map((x) => ({ ...x, ms: Math.round(x.ms / MS_MIN) * MS_MIN }))

/** What a session adds to the report's totals: its rows of the time log. */
export const printedMs = (e: Counted, now: number, shop?: WorkSchedule): number => splitEntryByDay(e, now, shop).reduce((a, x) => a + x.ms, 0)

function segmentsOf(e: Counted, now: number, shop?: WorkSchedule): DaySegment[] {
  const s = shop && shiftOf(e, shop)
  const fin = end(e, now)
  const whole = (): DaySegment[] => [{ from: e.startAt, to: fin, ms: effectiveMs(e, now, s), last: true }]
  if (e.deletedAt || !s || shiftDay(e.startAt, s) === shiftDay(fin, s)) return whole()
  const out: DaySegment[] = []
  const day0 = shiftDay(e.startAt, s)
  const lastD = shiftDay(fin, s)
  for (let d = day0; d <= lastD; d = addDays(d, 1)) {
    const first = d === day0
    const lastDay = d === lastD
    let a: number
    let b: number
    if (e.overtime) {
      a = Math.max(e.startAt, shiftDayStart(shiftStartOn(d, s), s))
      b = Math.min(fin, shiftDayStart(shiftStartOn(addDays(d, 1), s), s))
    } else {
      const st = shiftStartOn(d, s)
      const en = shiftEndOn(d, s)
      a = first ? e.startAt : st
      b = lastDay ? fin : en
      if (Number.isNaN(a) || Number.isNaN(b)) continue
    }
    if (b <= a) continue
    const sp = splitBySchedule(a, b, s)
    const ms = sp.inside + (e.overtime ? sp.outside : 0)
    if (ms > 0) out.push({ from: a, to: b, ms, last: false })
  }
  if (!out.length) return whole()
  out[out.length - 1]!.last = true
  return out
}
