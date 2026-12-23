// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { createMeasureRepo } from '../../src/data/repositories/measureRepo'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import { buildJobShare, importJobShare, jobShareBytes, readJobShare } from '../../src/data/jobShare'
import { joinValues, parseMm, pieceCount, piecesDone } from '../../src/domain/measures'
import type { RotempoDB } from '../../src/data/db'
import type { Job, Photo } from '../../src/domain/types'

const send = async (db: RotempoDB, id: string) => readJobShare(await jobShareBytes(await buildJobShare(db, id)))
const photo = (id: string, jobId: string, measureId: string, at = 1): Photo => ({ id, createdAt: at, updatedAt: at, jobId, measureId, blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), thumb: new Blob([new Uint8Array([4])]), width: 4, height: 3, tags: [], shapes: [] })

/** A phone with one gripper job, model GR-80. */
async function phone(name: string, order = 'WO-100200', quantity = 4) {
  const db = await freshDb()
  const type = (await db.jobTypes.toArray()).find((x) => x.builtinKey === 'chuck')!
  await db.models.add({ id: `m-${name}`, createdAt: 1, updatedAt: 1, jobTypeId: type.id, name: 'GR-80', active: true })
  const add = async (orderNumber: string) => createJobRepo(db).create({ jobTypeId: type.id, modelId: `m-${name}`, quantity, status: 'in_progress', timingMode: 'stages', isRework: false, excludeFromStats: false, receivedAt: 1, orderNumber } as Omit<Job, 'id' | 'createdAt' | 'updatedAt'>)
  return { db, repo: createMeasureRepo(db), job: await add(order), add }
}

describe('measurement numbers', () => {
  it('reads comma and point, and refuses what is not a measurement', () => {
    expect([parseMm('51.4'), parseMm(' 51,42 mm'), parseMm('.5'), parseMm('')]).toEqual([51.4, 51.42, 0.5, null])
    expect([parseMm('5 1'), parseMm('abc'), parseMm('1,234.5'), parseMm('-3')]).toEqual([undefined, undefined, undefined, undefined])
  })
  it('counts grippers with every measurement', () => {
    const m = [{ values: [1, 2, null] }, { values: [1, null, 3] }]
    expect(piecesDone(4, m)).toBe(1)
    expect([pieceCount(2, m), pieceCount(4, m), piecesDone(4, [])]).toEqual([3, 4, 0])
  })
  it('joins two phones, unless they disagree', () => {
    expect(joinValues([1, null], [null, 2, 3])).toEqual([1, 2, 3])
    expect(joinValues([1], [2])).toBeUndefined()
    expect(joinValues([1, null], [2, 5], 'mine')).toEqual([1, 5])
    expect(joinValues([1, 4], [2, null], 'theirs')).toEqual([2, 4])
  })
})

describe('measurements of a job', () => {
  it('shows a first one without storing it, and stores it once with the same id', async () => {
    const { db, repo, job } = await phone('a')
    const shown = await repo.list(job, 'Punta a collar')
    expect(shown).toMatchObject({ draft: true, rows: [{ name: 'Punta a collar', values: [] }] })
    expect(await db.measures.count()).toBe(0)
    const id = shown.rows[0]!.id
    const write = async (i: number, v: number) => { await repo.ensure(job, 'Punta a collar'); await repo.setValue(id, i, v) }
    await Promise.all([write(0, 51.4), write(2, 51.5)])
    expect((await db.measures.toArray()).map((m) => [m.id, m.values])).toEqual([[id, [51.4, null, 51.5]]])
    // Deleted: it does not come back by itself.
    await repo.remove(id)
    expect((await repo.list(job, 'Punta a collar')).rows).toEqual([])
  })

  it('the next job of the same model starts with the same names and photos, without numbers', async () => {
    const { db, repo, job, add } = await phone('a')
    await repo.ensure(job, 'Uno')
    const [first] = (await repo.list(job, 'Uno')).rows
    await repo.setValue(first!.id, 0, 51.4)
    const second = await repo.add(job.id, 'Dos')
    await db.photos.add(photo('ph', job.id, second))
    const next = await add('WO-100201')
    const shown = await repo.list(next, 'Uno')
    expect(shown.rows.map((m) => [m.name, m.values, !!m.photo])).toEqual([['Uno', [], false], ['Dos', [], true]])
    await repo.ensure(next, 'Uno')
    await repo.remove((await repo.list(next, 'Uno')).rows[1]!.id)
    // The photo of the first job is its own.
    expect((await db.photos.get('ph'))!.deletedAt).toBeUndefined()
    expect((await repo.list(job, 'Uno')).rows[1]!.photo?.id).toBe('ph')
  })

  it('reaches the lead with its photo, and two technicians fill the same measurement', async () => {
    const a = await phone('a'), b = await phone('b'), lead = await freshDb()
    const repo = createMeasureRepo(lead)
    const measure = async (p: typeof a, i: number, v: number) => {
      await p.repo.ensure(p.job, 'Punta a collar')
      const id = (await p.repo.list(p.job, '')).rows[0]!.id
      await p.repo.setValue(id, i, v)
      return id
    }
    const idA = await measure(a, 0, 51.4)
    await a.db.photos.add(photo('pa', a.job.id, idA))
    const idB = await measure(b, 1, 51.2)
    await b.db.photos.add(photo('pb', b.job.id, idB, 2))
    const { jobId } = await importJobShare(lead, await send(a.db, a.job.id))
    const bFile = await send(b.db, b.job.id)
    expect((await importJobShare(lead, bFile)).merged).toBe(true)
    const job = (await lead.jobs.get(jobId))!
    let rows = (await repo.list(job, '')).rows
    expect(rows.map((m) => m.values)).toEqual([[51.4, 51.2]])
    expect(rows[0]!.photo?.id).toBe('pa')
    expect((await lead.photos.get('pb'))!.measureId).toBe(rows[0]!.id)
    // Sent again without changes: nothing new. Both phones correct or add later: neither loses its numbers.
    expect((await importJobShare(lead, bFile)).updated).toBe(0)
    await new Promise((r) => setTimeout(r, 3))
    await measure(a, 2, 51.3)
    await importJobShare(lead, await send(a.db, a.job.id))
    await new Promise((r) => setTimeout(r, 3))
    await measure(b, 1, 51.25)
    await importJobShare(lead, await send(b.db, b.job.id))
    rows = (await repo.list(job, '')).rows
    expect(rows.map((m) => m.values)).toEqual([[51.4, 51.25, 51.3]])
  })

  it('keeps both when two technicians got different numbers for the same gripper', async () => {
    const a = await phone('a'), b = await phone('b'), lead = await freshDb()
    for (const [p, v] of [[a, 51.4], [b, 49]] as const) {
      await p.repo.ensure(p.job, 'Punta a collar')
      await p.repo.setValue((await p.repo.list(p.job, '')).rows[0]!.id, 0, v)
    }
    const { jobId } = await importJobShare(lead, await send(a.db, a.job.id))
    await importJobShare(lead, await send(b.db, b.job.id))
    const rows = (await createMeasureRepo(lead).list((await lead.jobs.get(jobId))!, '')).rows
    expect(rows.map((m) => m.values[0]).sort()).toEqual([49, 51.4])
  })

  it('a file from before 1.55 still comes in, and erasing the job erases its measurements', async () => {
    const a = await phone('a')
    const old = await send(a.db, a.job.id)
    delete (old.tables as Partial<typeof old.tables>).measures
    const lead = await freshDb()
    expect((await importJobShare(lead, old)).jobId).toBe(a.job.id)
    await a.repo.ensure(a.job, 'Uno')
    await a.db.jobs.update(a.job.id, { deletedAt: 1 })
    await createJobRepo(a.db).purge(a.job.id)
    expect(await a.db.measures.count()).toBe(0)
  })
})
