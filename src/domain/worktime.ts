import type { TimeEntry, WorkSchedule } from './types'
import { addDays, startOfDay, MS_MIN } from './time'

/**
 * Working-time arithmetic. Only time inside the schedule (work days, start–end,
 * minus the meal break) counts as ordinary time. Time outside it counts only
 * when the session is marked as overtime, and then as extra hours. The meal
 * break never counts.
 */

const hm = (s?: string) => {
  if (!s) return NaN
  const [h = '0', m = '0'] = s.split(':')
  return Number(h) * 60 + Number(m)
}

const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0))

const isWorkDay = (t: number, s: WorkSchedule) => s.workDays.includes(new Date(t).getDay())

/** Meal break of the day containing `day`, clipped to the shift (null when none or not a work day). */
export function mealWindow(day: number, s: WorkSchedule): [number, number] | null {
  if (!isWorkDay(day, s)) return null
  const d0 = startOfDay(day)
  const st = d0 + hm(s.start) * MS_MIN
  const en = d0 + hm(s.end) * MS_MIN
  const ms = d0 + hm(s.mealStart) * MS_MIN
  const me = d0 + hm(s.mealEnd) * MS_MIN
  if (Number.isNaN(ms) || Number.isNaN(me) || me <= ms) return null
  const a = Math.max(ms, st)
  const b = Math.min(me, en)
  return b > a ? [a, b] : null
}

/** Ordinary work windows of the day containing `day` (meal removed). */
export function dayWindows(day: number, s: WorkSchedule): Array<[number, number]> {
  if (!isWorkDay(day, s)) return []
  const d0 = startOfDay(day)
  const st = d0 + hm(s.start) * MS_MIN
  const en = d0 + hm(s.end) * MS_MIN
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
  for (let d = startOfDay(start); d < end; d = addDays(d, 1)) {
    for (const [a, b] of dayWindows(d, s)) inside += overlap(start, end, a, b)
    const m = mealWindow(d, s)
    if (m) meal += overlap(start, end, m[0], m[1])
  }
  return { inside, meal, outside: Math.max(0, end - start - inside - meal) }
}

/** True when `t` falls outside the ordinary schedule (the meal break counts as inside). */
export function isOutsideSchedule(t: number, s: WorkSchedule): boolean {
  if (dayWindows(t, s).some(([a, b]) => t >= a && t < b)) return false
  const m = mealWindow(t, s)
  return !(m && t >= m[0] && t < m[1])
}

/** End time after adding `ms` of ordinary work from `start`, walking the schedule windows. */
export function addWorkTime(start: number, ms: number, s: WorkSchedule): number {
  if (ms <= 0) return start
  let left = ms
  let d = startOfDay(start)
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

export interface WorkMs {
  ordinary: number
  extra: number
}

const end = (e: Pick<TimeEntry, 'startAt' | 'endAt'>, now: number) => Math.max(e.startAt, e.endAt ?? now)

/**
 * Countable time of one session. Without a schedule (tests, legacy callers) the
 * raw duration counts as ordinary time.
 */
export function entryWork(e: Pick<TimeEntry, 'startAt' | 'endAt' | 'overtime' | 'deletedAt'>, now: number, s?: WorkSchedule): WorkMs {
  if (e.deletedAt) return { ordinary: 0, extra: 0 }
  const fin = end(e, now)
  if (!s) return { ordinary: fin - e.startAt, extra: 0 }
  const sp = splitBySchedule(e.startAt, fin, s)
  return { ordinary: sp.inside, extra: e.overtime ? sp.outside : 0 }
}

export const effectiveMs = (e: Pick<TimeEntry, 'startAt' | 'endAt' | 'overtime' | 'deletedAt'>, now: number, s?: WorkSchedule) => {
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
  e.deletedAt ? 0 : s ? splitBySchedule(e.startAt, end(e, now), s).inside : end(e, now) - e.startAt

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
  const all = union(live.map((e) => [e.startAt, end(e, now)]))
  if (!s) return all.reduce((a, [x, y]) => a + y - x, 0)
  let total = 0
  for (const [a, b] of all) total += splitBySchedule(a, b, s).inside
  for (const [a, b] of union(live.filter((e) => e.overtime).map((e) => [e.startAt, end(e, now)]))) total += splitBySchedule(a, b, s).outside
  return total
}
