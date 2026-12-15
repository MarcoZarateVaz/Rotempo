// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { repairJobDates } from '../../src/data/repairJobDates'
import { createJobRepo } from '../../src/data/repositories/jobRepo'

describe('jobs saved with an empty "Received" date (Invalid Date in the Jobs list)', () => {
  it('get the start of their first session, or their creation time, and valid jobs are left alone', async () => {
    const db = await freshDb()
    const [type] = await db.jobTypes.toArray()
    const repo = createJobRepo(db)
    const base = { jobTypeId: type!.id, quantity: 1, timingMode: 'total' as const, status: 'in_progress' as const, isRework: false, excludeFromStats: false }
    const withSession = await repo.create({ ...base, receivedAt: Number.NaN })
    const without = await repo.create({ ...base, receivedAt: Number.NaN })
    const ok = await repo.create({ ...base, receivedAt: 42 })
    await db.timeEntries.bulkAdd([
      { id: 'e1', jobId: withSession.id, kind: 'work', personId: 'p', startAt: 2000, endAt: 3000, source: 'live', createdAt: 1, updatedAt: 1 },
      { id: 'e2', jobId: withSession.id, kind: 'work', personId: 'p', startAt: 1000, endAt: 1500, source: 'live', createdAt: 1, updatedAt: 1 },
    ])
    expect(await repairJobDates(db)).toBe(2)
    expect((await db.jobs.get(withSession.id))!.receivedAt).toBe(1000)
    expect((await db.jobs.get(without.id))!.receivedAt).toBe(without.createdAt)
    expect((await db.jobs.get(ok.id))!.receivedAt).toBe(42)
    expect(await repairJobDates(db)).toBe(0)
  })
})
