import { expect, it } from 'vitest'
import { dayOffEffect } from '../../src/domain/worktime'
import type { TimeEntry, WorkSchedule } from '../../src/domain/types'

const H = 3_600_000
const at = (d: number, h: number) => new Date(2026, 0, d, h).getTime()
const S: WorkSchedule = { workDays: [1, 2, 3, 4, 5], start: '07:00', end: '16:00', mealStart: '12:00', mealEnd: '13:00' }
const e = (x: Partial<TimeEntry>): TimeEntry => ({ id: 'x', createdAt: 1, updatedAt: 1, jobId: 'j', kind: 'work', personId: 'ana', startAt: at(5, 7), endAt: at(5, 16), source: 'live', ...x })

it('a day off (1.58): what stops counting that day, and in which jobs', () => {
  const list = [
    e({}),
    e({ jobId: 'open', startAt: at(5, 14), endAt: undefined }), // left open Monday, now Wednesday 9:00
    e({ jobId: 'other day', startAt: at(6, 7), endAt: at(6, 9) }),
    e({ jobId: 'from another phone', shift: S }), // counted with its own shift
    e({ jobId: 'deleted', deletedAt: 1 }),
    e({ jobId: 'waiting', kind: 'pause' }),
  ]
  expect(dayOffEffect(list, '2026-01-05', at(7, 9), S)).toEqual({ ms: 10 * H, jobIds: ['j', 'open'] })
  expect(dayOffEffect(list, '2026-01-06', at(7, 9), S)).toEqual({ ms: 10 * H, jobIds: ['open', 'other day'] })
  // The same when it already is one (to take it back), and nothing on a Saturday.
  expect(dayOffEffect(list, '2026-01-05', at(7, 9), { ...S, holidays: ['2026-01-05'] }).ms).toBe(10 * H)
  expect(dayOffEffect(list, '2026-01-10', at(12, 9), S)).toEqual({ ms: 0, jobIds: [] })
})
