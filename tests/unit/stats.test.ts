import { describe, expect, it } from 'vitest'
import { describe as describeStats, estimate, stageStats, totalStats } from '../../src/domain/stats'
import type { Job, JobStage, TimeEntry } from '../../src/domain/types'
import { buildTimesheet, totalsByDay } from '../../src/domain/timesheet'
import { calendarDaysBetween, passedShiftEnd, workingDaysBetween } from '../../src/domain/schedule'
import { formatClock, splitByDay } from '../../src/domain/time'

const H = 3_600_000
let id = 0
const job = (p: Partial<Job>): Job => ({
  id: `j${id++}`, createdAt: 0, updatedAt: 0, jobTypeId: 'T', modelId: 'M', quantity: 1, status: 'done', timingMode: 'stages',
  isRework: false, excludeFromStats: false, isRetroactive: false, receivedAt: 1000, ...p,
})
const entry = (jobId: string, ms: number, p: Partial<TimeEntry> = {}): TimeEntry => ({
  id: `e${id++}`, createdAt: 0, updatedAt: 0, jobId, kind: 'work', startAt: 0, endAt: ms, source: 'manual', ...p,
})

describe('stats', () => {
  it('describes mean, median, min, max and count', () => {
    expect(describeStats([4, 1, 3, 2])).toMatchObject({ n: 4, mean: 2.5, median: 2.5, min: 1, max: 4 })
    expect(describeStats([])).toBeNull()
  })

  it('averages per piece and excludes rework', () => {
    const a = job({ quantity: 2 })
    const b = job({})
    const r = job({ isRework: true })
    const input = { jobs: [a, b, r], stages: [], entries: [entry(a.id, 4 * H), entry(b.id, 3 * H), entry(r.id, 10 * H)] }
    expect(totalStats(input, {})).toMatchObject({ n: 2, mean: 2.5 * H, min: 2 * H, max: 3 * H })
    expect(totalStats(input, { excludeFlagged: false })?.n).toBe(3)
  })

  it('ignores total-only jobs in per-stage averages', () => {
    const s = job({})
    const t = job({ timingMode: 'total' })
    const st: JobStage = { id: 's1', createdAt: 0, updatedAt: 0, jobId: s.id, stageTemplateId: 'clean', order: 0, status: 'done', excludeFromStats: false }
    const input = { jobs: [s, t], stages: [st], entries: [entry(s.id, H, { jobStageId: 's1' }), entry(t.id, 5 * H)] }
    const m = stageStats(input, {})
    expect(m.get('clean')?.manHours).toMatchObject({ n: 1, mean: H })
  })

  it('filters by period', () => {
    const old = job({ receivedAt: 100 })
    const recent = job({ receivedAt: 5000 })
    const input = { jobs: [old, recent], stages: [], entries: [entry(old.id, H), entry(recent.id, 2 * H)] }
    expect(totalStats(input, { from: 1000 })).toMatchObject({ n: 1, mean: 2 * H })
  })

  it('estimates model + quantity with a range, falling back to type', () => {
    const jobs = [1, 2, 3].map(() => job({}))
    const input = { jobs, stages: [], entries: jobs.map((j, i) => entry(j.id, (i + 1) * H)) }
    const e = estimate(input, 'T', 'M', 3)
    expect(e).toMatchObject({ estimate: 6 * H, low: 3 * H, high: 9 * H, basedOn: 3, source: 'model' })
    expect(estimate(input, 'T', 'other', 1).source).toBe('type')
    expect(estimate(input, 'X', undefined, 1).source).toBe('none')
  })
})

describe('timesheet and schedule', () => {
  it('splits a session across midnight into two days', () => {
    const start = new Date(2026, 0, 5, 22, 0).getTime()
    const parts = splitByDay(start, start + 4 * H)
    expect(parts).toEqual([{ day: '2026-01-05', ms: 2 * H }, { day: '2026-01-06', ms: 2 * H }])
  })

  it('totals hours per day like a payroll sheet', () => {
    const d = (h: number, day = 5) => new Date(2026, 0, day, h).getTime()
    const entries = [
      entry('A', 0, { startAt: d(8), endAt: d(12) }),
      entry('B', 0, { startAt: d(13), endAt: d(17) }),
      entry('A', 0, { startAt: d(8, 6), endAt: d(10, 6) }),
      entry('A', 0, { startAt: d(10, 6), endAt: d(11, 6), kind: 'pause' }),
    ]
    const rows = buildTimesheet(entries, d(0), d(0, 8), d(0, 8), () => true)
    const totals = totalsByDay(rows)
    expect(totals.get('2026-01-05')).toEqual({ workMs: 8 * H, waitMs: 0 })
    expect(totals.get('2026-01-06')).toEqual({ workMs: 2 * H, waitMs: H })
  })

  it('detects a timer left running after the shift', () => {
    const s = { workDays: [1, 2, 3, 4, 5], start: '08:00', end: '17:00' }
    const start = new Date(2026, 0, 5, 9).getTime()
    expect(passedShiftEnd(start, new Date(2026, 0, 5, 16).getTime(), s)).toBeNull()
    expect(passedShiftEnd(start, new Date(2026, 0, 5, 19).getTime(), s)).toBe(new Date(2026, 0, 5, 17).getTime())
  })

  it('counts working and calendar days', () => {
    const s = { workDays: [1, 2, 3, 4, 5], start: '08:00', end: '17:00' }
    const mon = new Date(2026, 0, 5, 9).getTime()
    const nextMon = new Date(2026, 0, 12, 9).getTime()
    expect(workingDaysBetween(mon, nextMon, s)).toBe(6)
    expect(calendarDaysBetween(mon, nextMon)).toBe(8)
  })

  it('formats the big clock beyond 24 hours', () => {
    expect(formatClock(26 * H + 61_000)).toBe('26:01:01')
  })
})
