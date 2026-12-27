// @vitest-environment node
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { RotempoDB } from '../../src/data/db'
import { restoreBackup } from '../../src/data/backup'
import { buildHandoff, receiveHandoff } from '../../src/data/jobHandoff'
import { buildJobShare, importJobShare } from '../../src/data/jobShare'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import { trackJobChanges, unsentIds } from '../../src/data/sendState'
import { buildPayload, freshDb } from './helpers'

const NEW = ['disassembly', 'inspection', 'cleaning', 'partsCheck']
const keys = async (db: RotempoDB, jobId: string) => {
  const tpl = new Map((await db.stageTemplates.toArray()).map((s) => [s.id, s.builtinKey]))
  return (await db.jobStages.where('jobId').equals(jobId).sortBy('order')).map((s) => tpl.get(s.stageTemplateId)).slice(0, 4)
}
const newJob = async (db: RotempoDB, orderNumber = 'WO-100001') => {
  const type = (await db.jobTypes.toArray()).find((x) => x.builtinKey === 'head')!
  return createJobRepo(db).create({ jobTypeId: type.id, orderNumber, quantity: 1, timingMode: 'stages', status: 'received', isRework: false, excludeFromStats: false, receivedAt: 1 })
}
/** Puts one job back as a version before 1.57 left it. */
const old = async (db: RotempoDB, jobId: string) => {
  const s = await db.jobStages.where('jobId').equals(jobId).sortBy('order')
  await db.jobStages.update(s[1]!.id, { order: 2 })
  await db.jobStages.update(s[2]!.id, { order: 1 })
}

describe('inspection before polishing (1.57)', () => {
  it('an existing device gets it in its lists and in every job, moving nothing else', async () => {
    const name = `mig9-${Date.now()}`
    const v8 = new Dexie(name)
    v8.version(8).stores({ stageTemplates: 'id, builtinKey, order', stageConfigs: 'id, jobTypeId, modelId, stageTemplateId', jobs: 'id, status', jobStages: 'id, jobId, [jobId+order]', timeEntries: 'id, jobId' })
    await v8.open()
    const row = { createdAt: 1, updatedAt: 1 }
    await v8.table('stageTemplates').bulkAdd(['disassembly', 'cleaning', 'inspection', 'partsCheck'].map((k, i) => ({ ...row, id: k, builtinKey: k, active: true, order: i })))
    await v8.table('stageConfigs').bulkAdd(['cleaning', 'inspection'].map((k, i) => ({ ...row, id: `c-${k}`, jobTypeId: 'head', stageTemplateId: k, order: i, active: true })))
    await v8.table('jobs').bulkAdd([{ ...row, id: 'open', status: 'in_progress' }, { ...row, id: 'done', status: 'done' }, { ...row, id: 'own', status: 'received' }])
    for (const j of ['open', 'done']) await v8.table('jobStages').bulkAdd(['disassembly', 'cleaning', 'inspection', 'partsCheck'].map((k, i) => ({ ...row, id: `${j}-${k}`, jobId: j, stageTemplateId: k, order: i, status: i < 2 ? 'done' : 'pending' })))
    // Already the way Joker wants it: left alone.
    await v8.table('jobStages').bulkAdd(['inspection', 'cleaning'].map((k, i) => ({ ...row, id: `own-${k}`, jobId: 'own', stageTemplateId: k, order: i, status: 'pending' })))
    await v8.table('timeEntries').add({ ...row, id: 'e', jobId: 'open', jobStageId: 'open-cleaning', kind: 'work', startAt: 1, endAt: 5 })
    v8.close()

    const cur = new RotempoDB(name)
    trackJobChanges(cur)
    await cur.open()
    expect((await cur.stageTemplates.orderBy('order').toArray()).map((s) => s.id)).toEqual(NEW)
    expect((await cur.stageConfigs.toArray()).sort((a, b) => a.order - b.order).map((c) => c.stageTemplateId)).toEqual(['inspection', 'cleaning'])
    expect(await keys(cur, 'open')).toEqual(NEW)
    expect(await keys(cur, 'done')).toEqual(NEW)
    expect(await keys(cur, 'own')).toEqual(['inspection', 'cleaning'])
    expect(await cur.jobStages.get('open-cleaning')).toMatchObject({ order: 2, status: 'done', updatedAt: 1 })
    expect(await cur.timeEntries.get('e')).toMatchObject({ jobStageId: 'open-cleaning', startAt: 1, endAt: 5 })
    // Jobs the lead already has are not asked to be sent again.
    expect([...unsentIds()]).toEqual([])
    await cur.delete()
  })

  it('what comes from a phone not updated yet arrives in the new order; from an updated one, as it is', async () => {
    const tech = await freshDb()
    const job = await newJob(tech)
    await old(tech, job.id)
    const file = await buildJobShare(tech, job.id, 'Ana')
    const code = await buildHandoff(tech, job.id, 'Ana')

    const lead = await freshDb()
    expect(await keys(lead, (await importJobShare(lead, { ...file, schemaVersion: 8 })).jobId)).toEqual(NEW)
    const mate = await freshDb()
    expect(await keys(mate, await receiveHandoff(mate, { ...code, v: undefined }))).toEqual(NEW)
    // Someone who has updated and put Polishing first on purpose keeps it.
    const other = await freshDb()
    expect((await keys(other, await receiveHandoff(other, code)))[1]).toBe('cleaning')
  })

  it('an old backup is restored in the new order', async () => {
    const a = await freshDb()
    const job = await newJob(a)
    await old(a, job.id)
    const backup = { ...(await buildPayload(a)), schemaVersion: 8 }
    for (const mode of ['replace', 'merge'] as const) {
      const b = await freshDb()
      await restoreBackup(b, backup, mode)
      expect(await keys(b, job.id)).toEqual(NEW)
    }
  })
})
