import type { WorkSchedule } from './types'
import { addDays, startOfDay } from './time'

const hm = (s: string) => {
  const [h = '0', m = '0'] = s.split(':')
  return Number(h) * 60 + Number(m)
}

export const isWorkDay = (t: number, s: WorkSchedule) => s.workDays.includes(new Date(t).getDay())

/** Shift end (local) on the day of t. */
export const shiftEndOn = (t: number, s: WorkSchedule) => startOfDay(t) + hm(s.end) * 60_000
export const shiftStartOn = (t: number, s: WorkSchedule) => startOfDay(t) + hm(s.start) * 60_000

/**
 * True when a timer started at `startAt` is still running after its shift ended
 * (forgot to clock out). Returns the shift end it passed, to offer cutting there.
 */
export function passedShiftEnd(startAt: number, now: number, s: WorkSchedule): number | null {
  const end = shiftEndOn(startAt, s)
  // Started after the shift ended (overtime): use midnight of that day as the limit.
  const limit = startAt >= end ? startOfDay(addDays(startAt, 1)) : end
  return now > limit ? limit : null
}

/** Working days touched between two instants (inclusive), per the schedule. */
export function workingDaysBetween(from: number, to: number, s: WorkSchedule): number {
  if (to < from) return 0
  let n = 0
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) if (isWorkDay(d, s)) n++
  return n
}

export const calendarDaysBetween = (from: number, to: number) =>
  to < from ? 0 : Math.round((startOfDay(to) - startOfDay(from)) / 86_400_000) + 1
