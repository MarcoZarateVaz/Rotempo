import type { WorkSchedule } from './types'
import { addDays, startOfDay } from './time'

const hm = (s: string) => {
  const [h = '0', m = '0'] = s.split(':')
  return Number(h) * 60 + Number(m)
}

/** Local "YYYY-MM-DD" of the day containing t (the format of WorkSchedule.holidays). */
export const localDayKey = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** A work day of the week that is not a holiday. */
export const isWorkDay = (t: number, s: WorkSchedule) =>
  s.workDays.includes(new Date(t).getDay()) && !s.holidays?.includes(localDayKey(t))

/** Shift end (local) on the day of t. */
export const shiftEndOn = (t: number, s: WorkSchedule) => startOfDay(t) + hm(s.end) * 60_000
export const shiftStartOn = (t: number, s: WorkSchedule) => startOfDay(t) + hm(s.start) * 60_000

/** Working days touched between two instants (inclusive), per the schedule. */
export function workingDaysBetween(from: number, to: number, s: WorkSchedule): number {
  if (to < from) return 0
  let n = 0
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) if (isWorkDay(d, s)) n++
  return n
}

export const calendarDaysBetween = (from: number, to: number) =>
  to < from ? 0 : Math.round((startOfDay(to) - startOfDay(from)) / 86_400_000) + 1
