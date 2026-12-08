import type { TimeEntry } from './types'
import { splitByDay } from './time'

export interface TimesheetRow {
  day: string
  jobId: string
  workMs: number
  waitMs: number
  firstStart: number
  lastEnd: number
}

/**
 * Hours per day and job between [from, to). Sessions crossing midnight are split.
 * `isWaiting(e)` decides whether a pause counts as waiting time (vs. non-working, e.g. meal).
 */
export function buildTimesheet(entries: TimeEntry[], from: number, to: number, now: number, isWaiting: (e: TimeEntry) => boolean): TimesheetRow[] {
  const rows = new Map<string, TimesheetRow>()
  for (const e of entries) {
    if (e.deletedAt) continue
    const s = Math.max(e.startAt, from)
    const end = Math.min(e.endAt ?? now, to)
    if (end <= s) continue
    for (const piece of splitByDay(s, end)) {
      const key = `${piece.day}|${e.jobId}`
      const row = rows.get(key) ?? { day: piece.day, jobId: e.jobId, workMs: 0, waitMs: 0, firstStart: s, lastEnd: end }
      if (e.kind === 'work') row.workMs += piece.ms
      else if (isWaiting(e)) row.waitMs += piece.ms
      row.firstStart = Math.min(row.firstStart, s)
      row.lastEnd = Math.max(row.lastEnd, end)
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
