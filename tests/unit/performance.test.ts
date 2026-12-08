import { describe, expect, it } from 'vitest'
import { perPieceTotals, estimate } from '../../src/domain/stats'
import { buildTimesheet } from '../../src/domain/timesheet'
import { weeklyWork } from '../../src/domain/insights'
import type { Job, TimeEntry } from '../../src/domain/types'

// Roughly 5 years of a busy workshop: 3,000 jobs and 60,000 sessions.
describe('performance with many jobs', () => {
  const H = 3600_000
  const jobs: Job[] = Array.from({ length: 3000 }, (_, i) => ({ id: `j${i}`, createdAt: 0, updatedAt: 0, jobTypeId: `t${i % 3}`, modelId: `m${i % 12}`, quantity: 1 + (i % 3), status: 'done', timingMode: 'stages', isRework: i % 17 === 0, excludeFromStats: false, isRetroactive: false, receivedAt: i * 12 * H }))
  const entries: TimeEntry[] = jobs.flatMap((j, i) => Array.from({ length: 20 }, (_, k) => ({ id: `e${i}-${k}`, createdAt: 0, updatedAt: 0, jobId: j.id, kind: k % 5 === 4 ? 'pause' as const : 'work' as const, startAt: j.receivedAt + k * H, endAt: j.receivedAt + k * H + 50 * 60_000, source: 'live' as const })))
  it('computes averages, estimate, a weekly timesheet and trends quickly', () => {
    const t0 = performance.now()
    const totals = perPieceTotals({ jobs, stages: [], entries }, {})
    estimate({ jobs, stages: [], entries }, 't1', 'm1', 2)
    buildTimesheet(entries, jobs[2900]!.receivedAt, jobs[2900]!.receivedAt + 7 * 24 * H, Date.now(), () => true)
    weeklyWork(entries, jobs[2999]!.receivedAt, 8)
    const ms = performance.now() - t0
    expect(totals.length).toBeGreaterThan(2500)
    expect(ms).toBeLessThan(1500)
  })
})
