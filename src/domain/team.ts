import type { Job, Person, TimeEntry, WorkSchedule } from './types'
import { addDays, dayKey } from './time'
import { buildTimesheet } from './timesheet'

export interface TeamRow {
  person: Person
  /** Work of each day, Monday first (ms). */
  days: number[]
  workMs: number
  extraMs: number
  /** When their last file was made; unset if they never sent one (or before 1.42). */
  sentAt?: number
  /** Jobs they sent before finishing them: still going on, nothing is late. */
  going: Job[]
}

/**
 * The week of everyone, for the lead (1.42): hours per day and their last file. Each technician sends a job when they
 * finish it, not every day, so no hours in a day never means that something is missing.
 */
export function teamWeek(people: Person[], entries: TimeEntry[], jobs: Job[], weekStart: number, now: number, schedule?: WorkSchedule): TeamRow[] {
  const rows = buildTimesheet(entries.filter((e) => e.kind === 'work'), weekStart, addDays(weekStart, 7), now, () => false, schedule)
  const keys = Array.from({ length: 7 }, (_, i) => dayKey(addDays(weekStart, i)))
  const live = jobs.filter((j) => !j.deletedAt)
  return people
    .map((person) => {
      const mine = rows.filter((r) => r.personId === person.id)
      const files = live.flatMap((job) => Object.values(job.sources ?? {}).filter((s) => s.personId === person.id).map((s) => ({ job, s })))
      return {
        person,
        days: keys.map((k) => mine.filter((r) => r.day === k).reduce((a, r) => a + r.workMs, 0)),
        workMs: mine.reduce((a, r) => a + r.workMs, 0),
        extraMs: mine.reduce((a, r) => a + r.extraMs, 0),
        sentAt: files.length ? Math.max(...files.map((x) => x.s.at)) : undefined,
        going: files.filter((x) => x.s.fields.status !== 'done' && x.s.fields.status !== 'shipped' && x.job.status !== 'done' && x.job.status !== 'shipped').map((x) => x.job),
      }
    })
    .filter((r) => !r.person.deletedAt && (r.workMs > 0 || (r.person.role === 'technician' && (r.person.active || r.sentAt !== undefined))))
    .sort((a, b) => (a.person.team ?? '').localeCompare(b.person.team ?? '') || a.person.name.localeCompare(b.person.name))
}

/** Team names in use, in order. */
export const teamsOf = (people: Person[]) => [...new Set(people.filter((p) => !p.deletedAt && p.team?.trim()).map((p) => p.team!.trim()))].sort((a, b) => a.localeCompare(b))
