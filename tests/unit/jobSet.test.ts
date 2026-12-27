// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { joinJobs, orderFollowers, sameWork, setJobOrder, setJobOrders } from '../../src/data/jobSet'
import { buildJobShare, importJobShare, jobShareBytes, readJobShare, sameModelJobs } from '../../src/data/jobShare'
import { orderCards } from '../../src/domain/orderCards'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import type { RotempoDB } from '../../src/data/db'

const HOUR = 3_600_000
const START = new Date(2026, 11, 14, 8).getTime()

/** A technician's phone with one job of model HSK-63 without its order, and one hour on it. */
async function phone(name: string, start = START, setId?: string) {
  const db = await freshDb()
  const type = (await db.jobTypes.toArray()).find((x) => x.builtinKey === 'head')!
  await db.models.add({ id: `m-${name}`, createdAt: 1, updatedAt: 1, jobTypeId: type.id, name: 'HSK-63', active: true })
  await db.people.add({ id: `p-${name}`, createdAt: 1, updatedAt: 1, name, role: 'technician', countsForStats: true, active: true })
  const job = await createJobRepo(db).create({ jobTypeId: type.id, modelId: `m-${name}`, quantity: 4, status: 'in_progress', timingMode: 'stages', isRework: false, excludeFromStats: false, receivedAt: start, setId })
  const stage = (await createJobRepo(db).stages(job.id))[0]!
  await db.timeEntries.add({ id: `e-${name}`, createdAt: 1, updatedAt: 1, jobId: job.id, jobStageId: stage.id, personId: `p-${name}`, kind: 'work', startAt: start, endAt: start + HOUR, source: 'live' })
  return { db, id: job.id }
}
const send = async (p: { db: RotempoDB; id: string }) => readJobShare(await jobShareBytes(await buildJobShare(p.db, p.id)))
const jobs = async (db: RotempoDB) => (await db.jobs.toArray()).filter((j) => !j.deletedAt)
const hours = async (db: RotempoDB) => (await db.timeEntries.toArray()).filter((e) => !e.deletedAt).reduce((a, e) => a + (e.endAt! - e.startAt), 0) / HOUR

describe('work order added later', () => {
  it('goes to the jobs written down together, and corrects them together, but not one with another order', async () => {
    const { db, id } = await phone('Ana', START, 'set')
    const repo = createJobRepo(db)
    const base = (await db.jobs.get(id))!
    const other = await repo.create({ ...base, orderNumber: undefined })
    const apart = await repo.create({ ...base, orderNumber: 'WO-999999' })
    const loose = await repo.create({ ...base, setId: undefined })
    expect((await orderFollowers(db, base)).map((j) => j.id)).toEqual([other.id])
    const order = async (x: string) => (await db.jobs.get(x))!.orderNumber
    await setJobOrder(db, id, 'WO-100001')
    expect([await order(id), await order(other.id), await order(apart.id), await order(loose.id)]).toEqual(['WO-100001', 'WO-100001', 'WO-999999', undefined])
    await setJobOrder(db, other.id, 'WO-100002')
    expect([await order(id), await order(other.id)]).toEqual(['WO-100002', 'WO-100002'])
  })

  it('reaches the lead with the next send, into the same job', async () => {
    const ana = await phone('Ana'), lead = await freshDb()
    await importJobShare(lead, await send(ana))
    await setJobOrder(ana.db, ana.id, 'WO-100001')
    const r = await importJobShare(lead, await send(ana))
    expect(r.merged).toBe(true)
    expect(r.conflicts).toEqual([])
    expect((await jobs(lead)).map((j) => j.orderNumber)).toEqual(['WO-100001'])
  })

  it('two sends without order stay apart, but the lead is told about the open job of that model', async () => {
    const ana = await phone('Ana'), beto = await phone('Beto', START + 2 * HOUR), lead = await freshDb()
    const { jobId } = await importJobShare(lead, await send(ana))
    expect((await sameModelJobs(lead, await send(beto))).map((j) => j.id)).toEqual([jobId])
    await importJobShare(lead, await send(beto))
    expect(await jobs(lead)).toHaveLength(2)
  })

  it('is taken from any phone of a joined job that had none, and not lost when the lead wrote it', async () => {
    const ana = await phone('Ana'), beto = await phone('Beto', START + 2 * HOUR), lead = await freshDb()
    const { jobId } = await importJobShare(lead, await send(ana))
    await importJobShare(lead, await send(beto), jobId)
    await setJobOrder(beto.db, beto.id, 'WO-100001')
    await importJobShare(lead, await send(beto))
    expect((await lead.jobs.get(jobId))!.orderNumber).toBe('WO-100001')
    const r = await importJobShare(lead, await send(ana))
    expect(r.conflicts).toEqual([])
    expect((await lead.jobs.get(jobId))!.orderNumber).toBe('WO-100001')
  })
})

describe('joining two jobs on the lead\'s phone', () => {
  it('sums both, sends the other to the trash, and later files land on the joined job without repeating hours', async () => {
    const ana = await phone('Ana'), beto = await phone('Beto', START + 2 * HOUR), lead = await freshDb()
    await setJobOrder(beto.db, beto.id, 'WO-100001')
    const a = (await importJobShare(lead, await send(ana))).jobId
    const b = (await importJobShare(lead, await send(beto))).jobId
    await setJobOrder(ana.db, ana.id, 'WO-100001')
    const r = await importJobShare(lead, await send(ana))
    expect(r.twin).toBe(b)
    expect((await sameWork(lead, (await lead.jobs.get(b))!)).map((j) => j.id)).toEqual([a])

    const joined = await joinJobs(lead, a, b)
    expect(joined.overlaps).toEqual([])
    expect((await jobs(lead)).map((j) => j.id)).toEqual([b])
    expect(await hours(lead)).toBe(2)
    const stages = (await lead.jobStages.where('jobId').equals(b).toArray()).length
    expect(stages).toBe((await ana.db.jobStages.toArray()).length)

    // Ana goes on and sends again: only her new hour comes in.
    const stage = (await createJobRepo(ana.db).stages(ana.id))[0]!
    await ana.db.timeEntries.add({ id: 'e-Ana-2', createdAt: 2, updatedAt: 2, jobId: ana.id, jobStageId: stage.id, personId: 'p-Ana', kind: 'work', startAt: START + 5 * HOUR, endAt: START + 6 * HOUR, source: 'live' })
    const again = await importJobShare(lead, await send(ana))
    expect([again.jobId, again.merged, again.added]).toEqual([b, true, 1])
    await importJobShare(lead, await send(beto))
    expect(await jobs(lead)).toHaveLength(1)
    expect(await hours(lead)).toBe(3)
  })

  it('keeps in whoever is punched in on the job that goes away', async () => {
    const { db, id } = await phone('Ana')
    const repo = createJobRepo(db)
    const into = await repo.create({ ...(await db.jobs.get(id))! })
    await db.timeEntries.add({ id: 'open', createdAt: 2, updatedAt: 2, jobId: id, personId: 'p-Ana', kind: 'work', startAt: Date.now() - 60_000, source: 'live' })
    await joinJobs(db, id, into.id)
    const open = (await db.timeEntries.toArray()).filter((e) => !e.deletedAt && e.endAt === undefined)
    expect(open.map((e) => e.jobId)).toEqual([into.id])
  })
})

describe('one order that turned out to be several', () => {
  const three = async () => {
    const p = await phone('Ana', START, 'set')
    await setJobOrder(p.db, p.id, 'WO-100001')
    const base = (await p.db.jobs.get(p.id))!
    const repo = createJobRepo(p.db)
    const b = await repo.create({ ...base, modelId: undefined, quantity: 2 }), c = await repo.create({ ...base, modelId: undefined, quantity: 3 })
    return { ...p, ids: [p.id, b.id, c.id] as [string, string, string] }
  }
  const cards = async (db: RotempoDB) => orderCards(await jobs(db)).map((x) => `${x[0]!.orderNumber ?? '-'} x${x.length}`).sort()

  it('splits three pieces in two or in three orders, swaps numbers, and joins them again', async () => {
    const { db, ids: [a, b, c] } = await three()
    expect(await cards(db)).toEqual(['WO-100001 x3'])
    await setJobOrders(db, new Map([[c, 'WO-100002']]))
    expect(await cards(db)).toEqual(['WO-100001 x2', 'WO-100002 x1'])
    await setJobOrders(db, new Map([[b, 'WO-100003']]))
    expect(await cards(db)).toEqual(['WO-100001 x1', 'WO-100002 x1', 'WO-100003 x1'])
    await setJobOrders(db, new Map([[b, 'WO-100002'], [c, 'WO-100003']]))
    expect([(await db.jobs.get(b))!.orderNumber, (await db.jobs.get(c))!.orderNumber]).toEqual(['WO-100002', 'WO-100003'])
    await setJobOrders(db, new Map([[b, 'WO-100001'], [c, 'WO-100001']]))
    expect(await cards(db)).toEqual(['WO-100001 x3'])
    expect((await db.jobs.get(a))!.orderNumber).toBe('WO-100001')
  })

  it('changes only the order: time and stages stay, also with someone punched in', async () => {
    const { db, id } = await three()
    await db.timeEntries.toCollection().modify((e) => { delete e.endAt })
    const before = { job: (await db.jobs.get(id))!, stages: await db.jobStages.toArray(), entries: await db.timeEntries.toArray() }
    await setJobOrders(db, new Map([[id, 'WO-100009']]))
    expect(await db.jobStages.toArray()).toEqual(before.stages)
    expect(await db.timeEntries.toArray()).toEqual(before.entries)
    expect(await db.jobs.get(id)).toEqual({ ...before.job, orderNumber: 'WO-100009', updatedAt: expect.any(Number) as number })
  })

  it('can leave a piece without a number, apart from the rest, and give it one later', async () => {
    const { db, ids: [, , c] } = await three()
    await setJobOrders(db, new Map([[c, undefined]]))
    expect(await cards(db)).toEqual(['- x1', 'WO-100001 x2'])
    await setJobOrder(db, c, 'WO-100002')
    expect(await cards(db)).toEqual(['WO-100001 x2', 'WO-100002 x1'])
  })

  it('reaches a lead who already had it with the old number, without repeating hours', async () => {
    const p = await three(), lead = await freshDb()
    await importJobShare(lead, await send(p))
    await setJobOrders(p.db, new Map([[p.id, 'WO-100002']]))
    const r = await importJobShare(lead, await send(p))
    expect(r.conflicts).toEqual([])
    expect((await jobs(lead)).map((j) => j.orderNumber)).toEqual(['WO-100002'])
    expect(await hours(lead)).toBe(1)
  })
})

describe('sent again after the trash was emptied (1.63)', () => {
  const empty = async (db: RotempoDB) => { const repo = createJobRepo(db); for (const j of await repo.deleted()) await repo.purge(j.id) }

  it('a joined job keeps its hours once', async () => {
    const ana = await phone('Ana'), beto = await phone('Beto', START + 3 * HOUR), lead = await freshDb()
    const a = await importJobShare(lead, await send(ana), null), b = await importJobShare(lead, await send(beto), null)
    await joinJobs(lead, b.jobId, a.jobId)
    await empty(lead)
    for (let i = 0; i < 2; i++) await importJobShare(lead, await send(beto))
    expect(await hours(lead)).toBe(2)
    expect(await jobs(lead)).toHaveLength(1)
  })

  it('a job deleted and imported anew too', async () => {
    const ana = await phone('Ana'), lead = await freshDb()
    await createJobRepo(lead).remove((await importJobShare(lead, await send(ana))).jobId)
    await importJobShare(lead, await send(ana))
    await empty(lead)
    await importJobShare(lead, await send(ana))
    expect(await hours(lead)).toBe(1)
  })
})
