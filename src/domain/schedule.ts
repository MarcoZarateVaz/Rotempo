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

/** A shift that ends the next day (22:00-06:00). It belongs to the day it starts. */
export const isOvernight = (s: WorkSchedule) => hm(s.end) < hm(s.start)

/** Shift end (local) of the shift that starts on the day of t; the next morning for a night shift. */
export const shiftEndOn = (t: number, s: WorkSchedule) => (isOvernight(s) ? addDays(startOfDay(t), 1) : startOfDay(t)) + hm(s.end) * 60_000
export const shiftStartOn = (t: number, s: WorkSchedule) => startOfDay(t) + hm(s.start) * 60_000

/** When the day `d` (its midnight) begins for a shift: midnight, or half-way between two shifts at night. */
const edge = (d: number, s: WorkSchedule) => (isOvernight(s) ? d + ((hm(s.end) + hm(s.start)) / 2) * 60_000 : d)

/** Midnight of the day whose shift `t` belongs to: at 3:00 on a night shift it is still yesterday's. */
export const shiftDay = (t: number, s: WorkSchedule) => {
  const d = startOfDay(t)
  return t < edge(d, s) ? addDays(d, -1) : d
}

/** When the shift's day containing `t` begins: what "today" is counted from. */
export const shiftDayStart = (t: number, s: WorkSchedule) => edge(shiftDay(t, s), s)

/** Working days touched between two instants (inclusive), per the schedule. */
export function workingDaysBetween(from: number, to: number, s: WorkSchedule): number {
  if (to < from) return 0
  let n = 0
  for (let d = shiftDay(from, s), last = shiftDay(to, s); d <= last; d = addDays(d, 1)) if (isWorkDay(d, s)) n++
  return n
}

export const calendarDaysBetween = (from: number, to: number) =>
  to < from ? 0 : Math.round((startOfDay(to) - startOfDay(from)) / 86_400_000) + 1
