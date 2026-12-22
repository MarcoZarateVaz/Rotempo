// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { fakeClock, freshDb } from './helpers'
import { createPunchService } from '../../src/data/punchService'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import { createPeopleRepo } from '../../src/data/repositories/peopleRepo'
import { buildJobShare, importJobShare, jobShareBytes, readJobShare } from '../../src/data/jobShare'
import { jobsMissingTime, perPieceTotals } from '../../src/domain/stats'
import type { RotempoDB } from '../../src/data/db'
import type { Job } from '../../src/domain/types'

const M = 60_000

async function setup() {
  const db = await freshDb()
  const clock = fakeClock()
  const punch = createPunchService(db, clock)
  const type = (await db.jobTypes.toArray())[0]!
  const job = await createJobRepo(db).create({ jobTypeId: type.id, quantity: 1, status: 'received', timingMode: 'stages', isRework: false, excludeFromStats: false, isRetroactive: false, receivedAt: clock() })
  const ana = await createPeopleRepo(db).create('Ana', 'technician')
  const stages = await db.jobStages.where('jobId').equals(job.id).sortBy('order')
  return { db, clock, punch, job, ana, stages }
}
const stage = (db: RotempoDB, id: string) => db.jobStages.get(id)

describe('"Lo hizo otro" (someone else did the stage)', () => {
  it('marks the stage done with who did it and no time; reopening clears it; one Undo reverts it', async () => {
    const { db, clock, punch, job, stages } = await setup()
    await punch.markByOther(job.id, stages[0]!.id, 'Beto')
    clock.advance(1000)
    expect(await stage(db, stages[0]!.id)).toMatchObject({ status: 'done', byOther: { name: 'Beto' } })
    expect(await db.timeEntries.where('jobId').equals(job.id).count()).toBe(0)
    await punch.reopenStage(job.id, stages[0]!.id)
    clock.advance(1000)
    const s = (await stage(db, stages[0]!.id))!
    expect(s.status).toBe('pending')
    expect(s.byOther).toBeUndefined()
    await punch.markByOther(job.id, stages[0]!.id)
    clock.advance(1000)
    expect((await stage(db, stages[0]!.id))!.byOther).toEqual({ at: expect.any(Number) })
    await punch.undo()
    expect((await stage(db, stages[0]!.id))!.status).toBe('pending')
  })

  it('a session that just started on the stage moves on to the next one; a long one stays as real time', async () => {
    const { db, clock, punch, job, ana, stages } = await setup()
    await punch.punchIn([ana.id], job.id, { stageId: stages[0]!.id })
    clock.advance(2 * M)
    const left = await punch.markByOther(job.id, stages[0]!.id, undefined, stages[1]!.id)
    expect(left).toEqual([])
    const open = (await punch.openEntries()).find((e) => e.personId === ana.id)!
    expect(open.jobStageId).toBe(stages[1]!.id)
    expect((await stage(db, stages[1]!.id))!.status).toBe('active')
    // One Undo puts the session back on stage 1 and the stage open again.
    await punch.undo()
    expect((await punch.openEntries()).find((e) => e.personId === ana.id)!.jobStageId).toBe(stages[0]!.id)
    clock.advance(30 * M)
    const left2 = await punch.markByOther(job.id, stages[0]!.id, undefined, stages[1]!.id)
    expect(left2).toEqual([ana.id])
    expect(await db.timeEntries.where('jobStageId').equals(stages[0]!.id).count()).toBe(1)
  })

  it('a job with such a stage and no time stays out of the job averages', async () => {
    const { db, clock, punch, job, ana, stages } = await setup()
    await punch.punchIn([ana.id], job.id, { stageId: stages[0]!.id })
    clock.advance(60 * M)
    await punch.markByOther(job.id, stages[1]!.id)
    await punch.finish(job.id)
    const input = { jobs: await db.jobs.toArray(), stages: await db.jobStages.toArray(), entries: await db.timeEntries.toArray() }
    expect(jobsMissingTime(input).has(job.id)).toBe(true)
    expect(perPieceTotals(input, {}, clock()).map((r) => r.job.id)).not.toContain(job.id)
  })

  it('on the lead\'s phone, real time sent by another technician wins over the mark', async () => {
    // Ana marks stage 1 "Lo hizo otro"; Beto (another phone) really did it and sends his time.
    const ana = await setup()
    await ana.punch.markByOther(ana.job.id, ana.stages[0]!.id, 'Beto')
    const beto = await freshDb()
    const lead = await freshDb()
    const file = await readJobShare(await jobShareBytes(await buildJobShare(ana.db, ana.job.id)))
    const r1 = await importJobShare(lead, file)
    expect((await lead.jobStages.where('jobId').equals(r1.jobId).toArray()).find((s) => s.order === 0)).toMatchObject({ status: 'done', byOther: { name: 'Beto' } })
    // Beto's phone: the same job (as if he got Ana's file), he finishes stage 1 for real with time.
    await importJobShare(beto, file)
    const bp = createPunchService(beto, fakeClock())
    const bstage = (await beto.jobStages.where('jobId').equals(ana.job.id).sortBy('order'))[0]!
    await bp.reopenStage(ana.job.id, bstage.id)
    const person = await createPeopleRepo(beto).create('Beto', 'technician')
    await bp.punchIn([person.id], ana.job.id, { stageId: bstage.id })
    await bp.finishStage(ana.job.id, bstage.id)
    await importJobShare(lead, await readJobShare(await jobShareBytes(await buildJobShare(beto, ana.job.id))), r1.jobId)
    const s = (await lead.jobStages.where('jobId').equals(r1.jobId).toArray()).find((x) => x.order === 0)!
    expect(s.status).toBe('done')
    expect(s.byOther).toBeUndefined()
    const job = (await lead.jobs.get(r1.jobId)) as Job
    expect(jobsMissingTime({ stages: [s], entries: await lead.timeEntries.toArray() }).has(job.id)).toBe(false)
  })
})
