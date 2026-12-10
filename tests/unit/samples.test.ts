// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { loadDemoData } from '../../src/data/demo'
import { addPhotoSample, pickSamples, PHOTO_SAMPLE_ORDER } from '../../src/data/samples'

describe('PDF samples', () => {
  it('picks five fictitious jobs: finished, rework and open ones', async () => {
    const db = await freshDb()
    await loadDemoData(db)
    const jobs = await pickSamples(db)
    expect(jobs).toHaveLength(5)
    expect(new Set(jobs.map((j) => j.id)).size).toBe(5)
    expect(jobs.some((j) => j.isRework)).toBe(true)
    expect(jobs.some((j) => j.status === 'in_progress')).toBe(true)
    expect(jobs.some((j) => j.status === 'waiting_parts')).toBe(true)
    expect(jobs.every((j) => j.orderNumber?.startsWith('ORD-DEMO-'))).toBe(true)
  })

  it('adds a photo sample first: two photos on each of seven stages, laser marking skipped', async () => {
    const db = await freshDb()
    await loadDemoData(db)
    const asked: number[] = []
    const job = await addPhotoSample(db, async (n) => { asked.push(n); return new Blob([`photo ${n}`], { type: 'image/jpeg' }) })
    expect(asked).toEqual(Array.from({ length: 14 }, (_, i) => i + 1))
    const stages = (await db.jobStages.where('jobId').equals(job.id).toArray()).sort((a, b) => a.order - b.order)
    expect(stages.filter((s) => s.status === 'skipped')).toHaveLength(1)
    expect(stages.filter((s) => s.status === 'done')).toHaveLength(7)
    const photos = await db.photos.where('jobId').equals(job.id).toArray()
    for (const s of stages) expect(photos.filter((p) => p.jobStageId === s.id)).toHaveLength(s.status === 'done' ? 2 : 0)
    const jobs = await pickSamples(db)
    expect(jobs).toHaveLength(6)
    expect(jobs[0]!.orderNumber).toBe(PHOTO_SAMPLE_ORDER)
  })

  it('keeps the photo sample when its photos cannot be loaded (offline)', async () => {
    const db = await freshDb()
    await loadDemoData(db)
    const job = await addPhotoSample(db, async () => { throw new Error('offline') })
    expect(await db.photos.where('jobId').equals(job.id).count()).toBe(0)
    expect((await db.jobs.get(job.id))?.status).toBe('done')
  })
})
