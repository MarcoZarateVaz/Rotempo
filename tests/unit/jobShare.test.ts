// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { loadDemoData } from '../../src/data/demo'
import { buildJobShare, importJobShare, jobShareBytes, readJobShare, InvalidJobFileError } from '../../src/data/jobShare'
import { createBackup } from '../../src/data/backup'
import { createTorqueRepo } from '../../src/data/repositories/torqueRepo'

describe('sharing one job with another device', () => {
  it('adds the job with its stages, sessions, items and readings as a new job, matching types by built-in key', async () => {
    const a = await freshDb()
    await loadDemoData(a)
    const job = (await a.jobs.toArray()).find((j) => j.status === 'in_progress')!
    const head = (await a.jobTypes.toArray()).find((x) => x.builtinKey === 'head')!
    await a.jobs.update(job.id, { extraGroups: [{ id: 'g2', jobTypeId: head.id, quantity: 13 }] })
    await createTorqueRepo(a).add(job.id, { mode: 'machine', spindle: '2717', mean: 0.39, groupId: 'g2' })
    await a.photos.add({ id: 'p1', createdAt: 1, updatedAt: 1, jobId: job.id, blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), thumb: new Blob([new Uint8Array([4])]), width: 1, height: 1, tags: [], shapes: [], caption: 'demo' })
    // A session still open on device A.
    await a.timeEntries.add({ id: 'open1', createdAt: 1, updatedAt: 1, jobId: job.id, kind: 'work', startAt: Date.now() - 60_000, source: 'live', personId: (await a.people.toArray())[0]!.id })
    const count = async (db: typeof a, jobId: string, t: string) => (await db.table(t).where('jobId').equals(jobId).toArray()).filter((r) => !r.deletedAt).length

    const bytes = await jobShareBytes(await buildJobShare(a, job.id))
    const b = await freshDb() // another device: its own seed ids, no people
    const res = await importJobShare(b, await readJobShare(bytes))
    const copy = (await b.jobs.get(res.jobId))!
    expect(copy.id).not.toBe(job.id)
    expect(copy.orderNumber).toBe(job.orderNumber)
    // Types are this device's own (matched by built-in key), not copies.
    expect((await b.jobTypes.get(copy.jobTypeId))?.builtinKey).toBe((await a.jobTypes.get(job.jobTypeId))?.builtinKey)
    expect(await b.jobTypes.count()).toBe(await a.jobTypes.count())
    expect(copy.extraGroups).toEqual([{ id: 'g2', jobTypeId: (await b.jobTypes.toArray()).find((x) => x.builtinKey === 'head')!.id, quantity: 13 }])
    for (const t of ['jobStages', 'timeEntries', 'jobItems', 'torqueMeasurements', 'photos', 'parts']) expect(await count(b, res.jobId, t), t).toBe(await count(a, job.id, t))
    // Stage links follow the new ids; the open session is closed; people come in inactive.
    const stages = new Set((await b.jobStages.where('jobId').equals(res.jobId).toArray()).map((s) => s.id))
    const entries = await b.timeEntries.where('jobId').equals(res.jobId).toArray()
    expect(entries.filter((e) => e.jobStageId).every((e) => stages.has(e.jobStageId!))).toBe(true)
    expect(entries.every((e) => e.endAt !== undefined)).toBe(true)
    expect(res.closedSessions).toBe(1)
    expect(res.newPeople.length).toBeGreaterThan(0)
    expect((await b.people.toArray()).every((p) => !p.active)).toBe(true)
    expect((await b.torqueMeasurements.where('jobId').equals(res.jobId).first())?.groupId).toBe('g2')
    const photo = (await b.photos.where('jobId').equals(res.jobId).first())!
    expect(photo.caption).toBe('demo')
    expect(new Uint8Array(await photo.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))

    // Importing the same file again adds a second copy and touches neither the first nor the people.
    const people = await b.people.count()
    const again = await importJobShare(b, await readJobShare(bytes))
    expect(again.jobId).not.toBe(res.jobId)
    expect(again.newPeople).toEqual([])
    expect(await b.people.count()).toBe(people)
    expect(await count(b, res.jobId, 'timeEntries')).toBe(entries.length)
    await a.delete(); await b.delete()
  })

  it('refuses a backup or any other file', async () => {
    const a = await freshDb()
    await expect(readJobShare(await createBackup(a, 'contraseña-larga'))).rejects.toBeInstanceOf(InvalidJobFileError)
    await expect(readJobShare(new TextEncoder().encode('hola'))).rejects.toBeInstanceOf(InvalidJobFileError)
    await a.delete()
  })
})
