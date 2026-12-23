import type { TimeEntry, WorkSchedule } from './types'
import { addDays, dayKey, splitByDay } from './time'
import { isOvernight, shiftDay, shiftDayStart, shiftStartOn } from './schedule'
import { entryWork, shiftOf, waitingMs } from './worktime'

export interface TimesheetRow {
  day: string
  jobId: string
  /** undefined for job-level waiting time and legacy sessions */
  personId?: string
  /** ordinary + extra */
  workMs: number
  extraMs: number
  waitMs: number
  firstStart: number
  lastEnd: number
}

/** One piece of [start, end) per calendar day, or per shift when it is a night one (its hours go to the day it starts). */
function pieces(start: number, end: number, s?: WorkSchedule): Array<{ day: string; start: number; end: number }> {
  const out: Array<{ day: string; start: number; end: number }> = []
  if (!s || !isOvernight(s)) {
    let at = start
    for (const p of splitByDay(start, end)) { out.push({ day: p.day, start: at, end: at + p.ms }); at += p.ms }
    return out
  }
  for (let d = shiftDay(start, s), at = start; at < end; d = addDays(d, 1)) {
    const next = Math.min(end, shiftDayStart(shiftStartOn(addDays(d, 1), s), s))
    out.push({ day: dayKey(d), start: at, end: next })
    at = next
  }
  return out
}

/**
 * Hours per day, person and job between [from, to). Sessions crossing midnight are split.
 * With a schedule, only time inside it counts (plus overtime-marked sessions as extra).
 * `isWaiting(e)` decides whether a pause counts as waiting time (vs. non-working, e.g. meal).
 */
export function buildTimesheet(entries: TimeEntry[], from: number, to: number, now: number, isWaiting: (e: TimeEntry) => boolean, schedule?: WorkSchedule): TimesheetRow[] {
  const rows = new Map<string, TimesheetRow>()
  for (const e of entries) {
    if (e.deletedAt) continue
    const shift = schedule && shiftOf(e, schedule)
    // The week of a night shift runs from the first shift that starts in it to the end of the last one.
    const own = (t: number) => (shift && isOvernight(shift) ? shiftDayStart(shiftStartOn(t, shift), shift) : t)
    const s = Math.max(e.startAt, own(from))
    const end = Math.min(e.endAt ?? now, own(to))
    if (end <= s) continue
    if (e.kind === 'pause' && !isWaiting(e)) continue
    for (const piece of pieces(s, end, shift)) {
      const pStart = piece.start
      const pEnd = piece.end
      let work = 0
      let extra = 0
      let wait = 0
      if (e.kind === 'work') {
        const w = entryWork({ startAt: pStart, endAt: pEnd, overtime: e.overtime, shift }, now, schedule)
        work = w.ordinary + w.extra
        extra = w.extra
      } else wait = waitingMs({ startAt: pStart, endAt: pEnd }, now, schedule)
      if (!work && !wait) continue
      const pid = e.kind === 'work' ? e.personId : undefined
      const key = `${piece.day}|${pid ?? ''}|${e.jobId}`
      const row = rows.get(key) ?? { day: piece.day, jobId: e.jobId, personId: pid, workMs: 0, extraMs: 0, waitMs: 0, firstStart: pStart, lastEnd: pEnd }
      row.workMs += work
      row.extraMs += extra
      row.waitMs += wait
      row.firstStart = Math.min(row.firstStart, pStart)
      row.lastEnd = Math.max(row.lastEnd, pEnd)
      rows.set(key, row)
    }
  }
  return [...rows.values()].sort((a, b) => a.day.localeCompare(b.day) || a.firstStart - b.firstStart)
}

export const totalsByDay = (rows: TimesheetRow[]) => {
  const m = new Map<string, { workMs: number; waitMs: number }>()
  for (const r of rows) {
    const t = m.get(r.day) ?? { workMs: 0, waitMs: 0 }
    t.workMs += r.workMs
    t.waitMs += r.waitMs
    m.set(r.day, t)
  }
  return m
}
