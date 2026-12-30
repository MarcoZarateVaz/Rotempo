import { describe, expect, it } from 'vitest'
import { effectiveMs, printedMs, splitEntryByDay } from '../../src/domain/worktime'
import type { TimeEntry, WorkSchedule } from '../../src/domain/types'

const H = 3_600_000
// Monday to Friday, 7:00–16:00, meal 12:00–13:00 = 8 h a day.
const S: WorkSchedule = { workDays: [1, 2, 3, 4, 5], start: '07:00', end: '16:00', mealStart: '12:00', mealEnd: '13:00' }
const at = (day: number, h: number, m = 0) => new Date(2026, 0, day, h, m).getTime() // 2026-01-05 is a Monday
const e = (p: Partial<TimeEntry>): TimeEntry => ({ id: 'e', createdAt: 0, updatedAt: 0, jobId: 'j', kind: 'work', startAt: 0, endAt: 0, source: 'manual', ...p })
const plain = (segs: ReturnType<typeof splitEntryByDay>) => segs.map(({ from, to, ms, last }) => ({ from, to, ms, last }))

describe('time log split by day', () => {
  it('one punch from Monday 8:00 to Wednesday 11:00 gives three days', () => {
    const entry = e({ startAt: at(5, 8), endAt: at(7, 11) })
    const segs = splitEntryByDay(entry, 0, S)
    expect(plain(segs)).toEqual([
      { from: at(5, 8), to: at(5, 16), ms: 7 * H, last: false },
      { from: at(6, 7), to: at(6, 16), ms: 8 * H, last: false },
      { from: at(7, 7), to: at(7, 11), ms: 4 * H, last: true },
    ])
    expect(segs.reduce((a, s) => a + s.ms, 0)).toBe(effectiveMs(entry, 0, S))
  })

  it('counts whole minutes, so the printed rows add up to the printed total', () => {
    const one = e({ startAt: at(5, 8), endAt: at(5, 9) + 25_000 })
    expect(splitEntryByDay(one, 0, S)[0]!.ms).toBe(H)
    expect(printedMs(one, 0, S) * 3).toBe(3 * H)
    const days = e({ startAt: at(5, 8) + 40_000, endAt: at(7, 11) + 40_000 })
    expect(printedMs(days, 0, S)).toBe(splitEntryByDay(days, 0, S).reduce((a, s) => a + s.ms, 0))
  })

  it('keeps a same-day session as it is', () => {
    expect(plain(splitEntryByDay(e({ startAt: at(5, 6), endAt: at(5, 17) }), 0, S))).toEqual([{ from: at(5, 6), to: at(5, 17), ms: 8 * H, last: true }])
  })

  it('skips weekends and holidays', () => {
    const entry = e({ startAt: at(9, 15), endAt: at(13, 9) }) // Friday 15:00 → Tuesday 9:00, Monday off
    const segs = splitEntryByDay(entry, 0, { ...S, holidays: ['2026-01-12'] })
    expect(plain(segs)).toEqual([
      { from: at(9, 15), to: at(9, 16), ms: H, last: false },
      { from: at(13, 7), to: at(13, 9), ms: 2 * H, last: true },
    ])
  })

  it('cuts overtime sessions at midnight and keeps every hour', () => {
    const entry = e({ startAt: at(5, 20), endAt: at(6, 3), overtime: true })
    const segs = splitEntryByDay(entry, 0, S)
    expect(plain(segs)).toEqual([
      { from: at(5, 20), to: at(6, 0), ms: 4 * H, last: false },
      { from: at(6, 0), to: at(6, 3), ms: 3 * H, last: true },
    ])
  })

  it('an open session ends at now', () => {
    const segs = splitEntryByDay(e({ startAt: at(5, 8), endAt: undefined }), at(6, 10), S)
    expect(segs.map((s) => s.ms)).toEqual([7 * H, 3 * H])
    expect(segs[1]!.last).toBe(true)
  })

  it('a session with nothing to count stays as one row', () => {
    expect(splitEntryByDay(e({ startAt: at(10, 8), endAt: at(11, 9) }), 0, S)).toHaveLength(1) // Saturday → Sunday
  })
})
