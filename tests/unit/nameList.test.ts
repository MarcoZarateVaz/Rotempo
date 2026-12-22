// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { mergeItems, nameTaken, removeItem, renameItem, usesOf } from '../../src/data/nameList'
import { buildJobShare, importJobShare, jobShareBytes, readJobShare } from '../../src/data/jobShare'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import type { RotempoDB } from '../../src/data/db'

/** A phone with one job of customer "Niagra" and model "PK 77". */
async function phone(id: string, customer = 'Niagra', model = 'PK 77') {
  const db = await freshDb()
  const type = (await db.jobTypes.toArray()).find((x) => x.builtinKey === 'head')!
  await db.customers.add({ id: `c-${id}`, createdAt: 1, updatedAt: 1, name: customer })
  await db.models.add({ id: `m-${id}`, createdAt: 1, updatedAt: 1, jobTypeId: type.id, name: model, active: true })
  await db.people.add({ id: `p-${id}`, createdAt: 1, updatedAt: 1, name: id, role: 'technician', countsForStats: true, active: true })
  const job = await add(db, type.id, `c-${id}`, `m-${id}`)
  return { db, id: job.id, typeId: type.id, person: `p-${id}` }
}
const add = (db: RotempoDB, jobTypeId: string, customerId: string, modelId: string) =>
  createJobRepo(db).create({ jobTypeId, customerId, modelId, quantity: 1, status: 'in_progress', timingMode: 'stages', isRework: false, excludeFromStats: false, receivedAt: 1 })
const send = async (p: { db: RotempoDB; id: string; person: string }) =>
  readJobShare(await jobShareBytes(await buildJobShare(p.db, p.id, p.person.slice(2), { id: p.person, shift: (await p.db.settings.get('app'))!.workSchedule })))
const listed = async (db: RotempoDB, kind: 'customers' | 'models') => (await db.table(kind).toArray()).filter((x) => !x.deletedAt).map((x) => x.name).sort()
const customerOf = async (db: RotempoDB, jobId: string) => (await db.customers.get((await db.jobs.get(jobId))!.customerId!))!.name
const modelOf = async (db: RotempoDB, jobId: string) => (await db.models.get((await db.jobs.get(jobId))!.modelId!))!.name

describe('correcting customers and models', () => {
  it('a new name shows on the jobs that have it; an empty one is not taken', async () => {
    const { db, id } = await phone('a')
    await renameItem(db, 'customers', 'c-a', '  Niagara ')
    await renameItem(db, 'models', 'm-a', ' ')
    expect([await customerOf(db, id), await modelOf(db, id)]).toEqual(['Niagara', 'PK 77'])
  })

  it('a deleted one leaves the list and its jobs keep the name', async () => {
    const { db, id } = await phone('a')
    expect((await usesOf(db, 'customers')).get('c-a')).toBe(1)
    await removeItem(db, 'customers', 'c-a')
    await removeItem(db, 'models', 'm-a')
    expect([await listed(db, 'customers'), await listed(db, 'models')]).toEqual([[], []])
    expect([await customerOf(db, id), await modelOf(db, id)]).toEqual(['Niagra', 'PK 77'])
  })

  it('knows when another one has that name, but not in another type nor itself', async () => {
    const { db, typeId } = await phone('a')
    const other = (await db.jobTypes.toArray()).find((x) => x.id !== typeId)!
    await db.models.bulkAdd([{ id: 'm2', createdAt: 1, updatedAt: 1, jobTypeId: typeId, name: 'PK-775', active: true }, { id: 'm3', createdAt: 1, updatedAt: 1, jobTypeId: other.id, name: 'HSK', active: true }])
    expect((await nameTaken(db, 'models', 'm-a', 'pk 775'))?.id).toBe('m2')
    expect(await nameTaken(db, 'models', 'm-a', 'HSK')).toBeUndefined()
    expect(await nameTaken(db, 'models', 'm-a', 'pk-77')).toBeUndefined()
  })

  it('joining moves the jobs, the trash too, and the stages chosen for the model', async () => {
    const { db, id, typeId } = await phone('a')
    await db.customers.add({ id: 'c2', createdAt: 1, updatedAt: 1, name: 'Niagara' })
    await db.models.add({ id: 'm2', createdAt: 1, updatedAt: 1, jobTypeId: typeId, name: 'PK 775', active: true })
    const stage = (await db.stageTemplates.toArray())[0]!
    await db.stageConfigs.add({ id: 's', createdAt: 1, updatedAt: 1, jobTypeId: typeId, modelId: 'm-a', stageTemplateId: stage.id, order: 0, active: true })
    const trashed = await add(db, typeId, 'c-a', 'm-a')
    await createJobRepo(db).remove(trashed.id)
    await mergeItems(db, 'customers', 'c-a', 'c2')
    await mergeItems(db, 'models', 'm-a', 'm2')
    for (const j of [id, trashed.id]) expect([await customerOf(db, j), await modelOf(db, j)]).toEqual(['Niagara', 'PK 775'])
    expect((await db.jobs.get(trashed.id))!.deletedAt).toBeDefined()
    expect((await db.stageConfigs.get('s'))!.modelId).toBe('m2')
    expect([await listed(db, 'customers'), await listed(db, 'models')]).toEqual([['Niagara'], ['PK 775']])
  })
})

describe('files from a phone that still has the old name', () => {
  it('renamed, joined or deleted on the lead: the next file changes nothing and adds nothing', async () => {
    for (const how of ['rename', 'join', 'delete'] as const) {
      // Beto wrote the same customer on his own: on the lead it is the one that came with Ana.
      const ana = await phone('Ana'), beto = await phone('Beto'), lead = await freshDb()
      const jobs = [(await importJobShare(lead, await send(ana))).jobId, (await importJobShare(lead, await send(beto))).jobId]
      expect(await listed(lead, 'customers')).toEqual(['Niagra'])
      if (how === 'join') {
        await lead.customers.add({ id: 'good', createdAt: 1, updatedAt: 1, name: 'Niagara' })
        await lead.models.add({ id: 'good', createdAt: 1, updatedAt: 1, jobTypeId: (await lead.jobs.get(jobs[0]!))!.jobTypeId, name: 'PK 775', active: true })
      }
      const from = (await lead.jobs.get(jobs[0]!))!
      for (const [kind, id, name] of [['customers', from.customerId!, 'Niagara'], ['models', from.modelId!, 'PK 775']] as const) {
        if (how === 'rename') await renameItem(lead, kind, id, name)
        else if (how === 'join') await mergeItems(lead, kind, id, 'good')
        else await removeItem(lead, kind, id)
      }
      const list = [await listed(lead, 'customers'), await listed(lead, 'models')]
      const expected = how === 'delete' ? ['Niagra', 'PK 77'] : ['Niagara', 'PK 775']
      for (const p of [ana, beto]) {
        const r = await importJobShare(lead, await send(p))
        expect([how, r.merged, r.conflicts, r.changed, r.newCatalogs]).toEqual([how, true, [], [], 0])
        // A new job of theirs too.
        const more = { ...p, id: (await add(p.db, p.typeId, `c-${p.person.slice(2)}`, `m-${p.person.slice(2)}`)).id }
        const fresh = await importJobShare(lead, await send(more))
        expect([await customerOf(lead, fresh.jobId), await modelOf(lead, fresh.jobId)]).toEqual(expected)
      }
      for (const j of jobs) expect([await customerOf(lead, j), await modelOf(lead, j)]).toEqual(expected)
      expect([await listed(lead, 'customers'), await listed(lead, 'models')]).toEqual(list)
    }
  })

  it('a technician who joins two on their phone corrects the job on the lead with the next file', async () => {
    const ana = await phone('Ana'), lead = await freshDb()
    const { jobId } = await importJobShare(lead, await send(ana))
    await ana.db.customers.add({ id: 'c2', createdAt: 1, updatedAt: 1, name: 'Niagara' })
    await mergeItems(ana.db, 'customers', 'c-Ana', 'c2')
    const r = await importJobShare(lead, await send(ana))
    expect(r.conflicts).toEqual([])
    expect(await customerOf(lead, jobId)).toBe('Niagara')
  })
})
