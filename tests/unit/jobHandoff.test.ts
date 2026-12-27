// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { alreadyHere, buildHandoff, handoffFile, handoffText, progress, readHandoff, receiveHandoff, type Handoff } from '../../src/data/jobHandoff'
import { buildJobShare, importJobShare, jobShareBytes, readJobShare } from '../../src/data/jobShare'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import type { RotempoDB } from '../../src/data/db'
import { freshDb } from './helpers'

const DAY = new Date(2026, 11, 22, 8).getTime()
const HOUR = 3_600_000

/** Marco's phone: a spindle job with stage 1 finished (1 h) and stage 2 started (2 h). */
async function marco() {
  const db = await freshDb()
  const type = (await db.jobTypes.toArray()).find((x) => x.builtinKey === 'spindle')!
  const base = { createdAt: 1, updatedAt: 1 }
  await db.models.add({ ...base, id: 'm1', jobTypeId: type.id, name: 'PK 870', active: true })
  await db.customers.add({ ...base, id: 'c1', name: 'The J.M. Smucker Company' })
  await db.people.add({ ...base, id: 'marco', name: 'Marco', role: 'technician', countsForStats: true, active: true })
  const job = await createJobRepo(db).create({ jobTypeId: type.id, modelId: 'm1', customerId: 'c1', orderNumber: 'WO-104501', quantity: 6, status: 'in_progress', timingMode: 'stages', isRework: false, excludeFromStats: false, receivedAt: DAY, receivedUnknown: true })
  const stages = await db.jobStages.where('jobId').equals(job.id).sortBy('order')
  await db.jobStages.update(stages[0]!.id, { status: 'done' })
  await db.jobStages.update(stages[1]!.id, { status: 'active' })
  await work(db, job.id, stages[0]!.id, 'marco', DAY, 1)
  await work(db, job.id, stages[1]!.id, 'marco', DAY + HOUR, 2)
  return { db, job, stages }
}
const work = (db: RotempoDB, jobId: string, jobStageId: string, personId: string, startAt: number, hours: number) =>
  db.timeEntries.add({ id: `${personId}-${startAt}`, createdAt: startAt, updatedAt: startAt, jobId, jobStageId, personId, kind: 'work', startAt, endAt: startAt + hours * HOUR, source: 'live' })
const stagesOf = (db: RotempoDB, jobId: string) => db.jobStages.where('jobId').equals(jobId).sortBy('order')

describe('passing the format of a job to another technician', () => {
  it('carries order, customer, model, quantity and stages, and no time', async () => {
    const a = await marco()
    const text = handoffText(await buildHandoff(a.db, a.job.id, 'Marco'))
    // It goes in a QR code: small enough to be read from a phone's screen.
    expect(new TextEncoder().encode(text).length).toBeLessThan(500)
    const h = readHandoff(text)!
    expect(progress(h)).toEqual({ current: 1, done: [{ n: 1, by: 'Marco' }] })

    const luis = await freshDb()
    const types = await luis.jobTypes.count(), templates = await luis.stageTemplates.count()
    const id = await receiveHandoff(luis, h)
    const job = (await luis.jobs.get(id))!
    expect(job).toMatchObject({ orderNumber: 'WO-104501', quantity: 6, status: 'in_progress', timingMode: 'stages', receivedUnknown: true })
    // A job of its own: with the same id, the lead would take both phones for one.
    expect(id).not.toBe(a.job.id)
    expect(job.sources).toBeUndefined()
    expect((await luis.customers.get(job.customerId!))!.name).toBe('The J.M. Smucker Company')
    expect((await luis.models.get(job.modelId!))!.name).toBe('PK 870')
    expect([await luis.jobTypes.count(), await luis.stageTemplates.count()]).toEqual([types, templates])
    expect(await luis.timeEntries.count()).toBe(0)
    expect(await luis.people.count()).toBe(0)
    const stages = await stagesOf(luis, id)
    expect(stages.map((s) => s.status)).toEqual((await stagesOf(a.db, a.job.id)).map((s) => s.status))
    expect(stages[0]!.byOther?.name).toBe('Marco')

    // Read again: the same job, not another one.
    expect((await alreadyHere(luis, h))?.id).toBe(id)
    expect(await receiveHandoff(luis, h)).toBe(id)
    expect(await luis.jobs.count()).toBe(1)
    await a.db.delete(); await luis.delete()
  })

  it.each([['the sender first', false], ['the receiver first', true]])('both files join on the lead with everyone\'s hours: %s', async (_n, luisFirst) => {
    const a = await marco()
    const luis = await freshDb()
    const id = await receiveHandoff(luis, await buildHandoff(a.db, a.job.id, 'Marco'))
    await luis.people.add({ id: 'luis', createdAt: 1, updatedAt: 1, name: 'Luis', role: 'technician', countsForStats: true, active: true })
    const mine = await stagesOf(luis, id)
    await work(luis, id, mine[1]!.id, 'luis', DAY + HOUR, 2)
    // Between the two, every stage is finished.
    for (const s of mine) if (s.status !== 'done') await luis.jobStages.update(s.id, { status: 'done', updatedAt: Date.now() })
    await luis.jobs.update(id, { status: 'done', closedAt: Date.now() })
    await a.db.jobs.update(a.job.id, { status: 'done', closedAt: Date.now() })

    const lead = await freshDb()
    const file = async (db: RotempoDB, jobId: string, who: string) => readJobShare(await jobShareBytes(await buildJobShare(db, jobId, who)))
    const files = [await file(a.db, a.job.id, 'Marco'), await file(luis, id, 'Luis')]
    if (luisFirst) files.reverse()
    for (const f of files) await importJobShare(lead, f)

    const jobs = await lead.jobs.toArray()
    expect(jobs).toHaveLength(1)
    expect(jobs[0]!.status).toBe('done')
    const hours = (await lead.timeEntries.toArray()).reduce((s, e) => s + (e.endAt! - e.startAt), 0) / HOUR
    expect(hours).toBe(5)
    // Marco's real time on stage 1 is there, so it no longer says "done by someone else".
    expect((await stagesOf(lead, jobs[0]!.id))[0]!.byOther).toBeUndefined()
    for (const db of [a.db, luis, lead]) await db.delete()
  })

  it('keeps who did a stage, names typed by hand and jobs without stages', async () => {
    const a = await marco()
    await a.db.jobStages.update(a.stages[0]!.id, { byOther: { name: 'Carlos', at: 1 } })
    await a.db.stageTemplates.add({ id: 'own', createdAt: 1, updatedAt: 1, name: 'Ñandú «especial»', active: true, order: 50 })
    await a.db.jobStages.update(a.stages[2]!.id, { stageTemplateId: 'own', status: 'skipped' })
    const luis = await freshDb()
    const id = await receiveHandoff(luis, readHandoff(handoffText(await buildHandoff(a.db, a.job.id, 'Marco')))!)
    const stages = await stagesOf(luis, id)
    expect(stages[0]!.byOther?.name).toBe('Carlos')
    expect(stages[2]!.status).toBe('skipped')
    expect((await luis.stageTemplates.get(stages[2]!.stageTemplateId))!.name).toBe('Ñandú «especial»')

    await a.db.jobs.update(a.job.id, { timingMode: 'total', orderNumber: undefined })
    await a.db.jobStages.clear()
    const whole = (await luis.jobs.get(await receiveHandoff(luis, await buildHandoff(a.db, a.job.id, 'Marco'))))!
    expect(whole).toMatchObject({ timingMode: 'total', status: 'received' })
    expect(whole.id).not.toBe(id)
    await a.db.delete(); await luis.delete()
  })

  it('refuses anything else, and the file says the same as the code', async () => {
    const ok: Handoff = { from: 'Marco', type: '#spindle', qty: 1, order: 'WO-104501', stages: [['#assembly', 'p']] }
    expect(readHandoff(await handoffFile(ok).text())).toEqual(ok)
    expect(handoffFile(ok).name).toBe('rotempo-formato-WO-104501.txt')
    for (const bad of ['', 'https://example.com', 'ROTEMPO-RTJOB-B64\nabcd', 'ROTEMPO-FORMATO-1\n{', 'ROTEMPO-FORMATO-1\nnull', handoffText({ ...ok, qty: 0 }), handoffText({ ...ok, stages: [['#x', 'z' as 'p']] })])
      expect(readHandoff(bad), bad).toBeUndefined()
  })
})
