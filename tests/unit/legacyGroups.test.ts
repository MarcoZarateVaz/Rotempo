// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { splitLegacyGroups } from '../../src/data/legacyGroups'
import { createJobRepo } from '../../src/data/repositories/jobRepo'

describe('jobs with several models from 1.28-1.32 are split into one job per model', () => {
  it('keeps the first model in the job and moves the other model, with its readings, to a new job with the same order', async () => {
    const db = await freshDb()
    const [spindle, head] = (await db.jobTypes.toArray()).sort((a, b) => a.order - b.order)
    const job = await createJobRepo(db).create({ jobTypeId: spindle!.id, quantity: 13, timingMode: 'stages', status: 'in_progress', isRework: false, excludeFromStats: false, receivedAt: 5, orderNumber: 'ORD-2291', customerId: 'c1' })
    await db.jobs.update(job.id, { extraGroups: [{ id: 'g2', jobTypeId: head!.id, modelId: 'm2', quantity: 13 }] })
    await db.torqueMeasurements.bulkAdd([
      { id: 'r1', jobId: job.id, spindle: '2717', mode: 'machine', mean: 0.39, createdAt: 1, updatedAt: 1 },
      { id: 'r2', jobId: job.id, spindle: 'H-01', mode: 'wrench', value: 16, groupId: 'g2', createdAt: 2, updatedAt: 2 },
    ])
    expect(await splitLegacyGroups(db)).toBe(1)
    const jobs = await db.jobs.toArray()
    expect(jobs).toHaveLength(2)
    const first = (await db.jobs.get(job.id))!
    const other = jobs.find((j) => j.id !== job.id)!
    expect(first.extraGroups).toBeUndefined()
    expect(first).toMatchObject({ jobTypeId: spindle!.id, quantity: 13 })
    expect(other).toMatchObject({ jobTypeId: head!.id, modelId: 'm2', quantity: 13, orderNumber: 'ORD-2291', customerId: 'c1', status: 'in_progress', receivedAt: 5 })
    expect(await db.jobStages.where('jobId').equals(other.id).count()).toBeGreaterThan(0)
    expect((await db.torqueMeasurements.get('r1'))!.jobId).toBe(job.id)
    const moved = (await db.torqueMeasurements.get('r2'))!
    expect(moved.jobId).toBe(other.id)
    expect(moved.groupId).toBeUndefined()
    // Second run: nothing left to do.
    expect(await splitLegacyGroups(db)).toBe(0)
    expect(await db.jobs.count()).toBe(2)
    await db.delete()
  })
})
