// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { fakeClock, freshDb } from './helpers'
import { createPunchService } from '../../src/data/punchService'
import { createEntryRepo, createJobRepo } from '../../src/data/repositories/jobRepo'
import { createPeopleRepo } from '../../src/data/repositories/peopleRepo'
import { entryMs } from '../../src/domain/time'
import type { RotempoDB } from '../../src/data/db'
import type { TimeEntry } from '../../src/domain/types'

const H = 3_600_000
const M = 60_000

async function setup() {
  const db = await freshDb()
  // Monday 2026-01-05 08:00 local
  const clock = fakeClock()
  const punch = createPunchService(db, clock)
  const jobs = createJobRepo(db)
  const people = createPeopleRepo(db)
  const type = (await db.jobTypes.toArray())[0]!
  const mk = (timingMode: 'stages' | 'total' = 'stages', quantity = 1) =>
    jobs.create({ jobTypeId: type.id, quantity, status: 'received', timingMode, isRework: false, excludeFromStats: false, isRetroactive: false, receivedAt: clock() })
  const ana = await people.create('Técnico Demo A', 'technician')
  const bea = await people.create('Técnico Demo B', 'technician')
  return { db, clock, punch, jobs, people, mk, ana, bea }
}
const sumMs = (es: TimeEntry[], now: number, pred: (e: TimeEntry) => boolean) => es.filter((e) => !e.deletedAt && pred(e)).reduce((a, e) => a + entryMs(e, now), 0)
const work = async (db: RotempoDB, jobId: string, now: number, personId?: string) =>
  sumMs(await db.timeEntries.where('jobId').equals(jobId).toArray(), now, (e) => e.kind === 'work' && (!personId || e.personId === personId))
const open = (db: RotempoDB) => db.timeEntries.filter((e) => e.endAt === undefined && !e.deletedAt).toArray()

describe('punch per person', () => {
  it('computes from stored timestamps, even after the app is closed', async () => {
    const { db, clock, punch, mk, ana } = await setup()
    const job = await mk()
    await punch.punchIn([ana.id], job.id)
    clock.advance(2 * H)
    const reopened = createPunchService(db, clock)
    const o = await reopened.openEntries()
    expect(o).toHaveLength(1)
    expect(o[0]).toMatchObject({ personId: ana.id, jobId: job.id })
    expect(await work(db, job.id, clock())).toBe(2 * H)
    expect((await db.jobs.get(job.id))?.status).toBe('in_progress')
  })

  it('keeps one open punch per person: punching into another job closes the previous one', async () => {
    const { db, clock, punch, mk, ana, bea } = await setup()
    const a = await mk()
    const b = await mk()
    await punch.punchIn([ana.id, bea.id], a.id)
    clock.advance(30 * M)
    await punch.punchIn([ana.id], b.id)
    clock.advance(10 * M)
    const o = await open(db)
    expect(o).toHaveLength(2)
    expect(o.find((e) => e.personId === ana.id)?.jobId).toBe(b.id)
    expect(o.find((e) => e.personId === bea.id)?.jobId).toBe(a.id)
    expect(await work(db, a.id, clock(), ana.id)).toBe(30 * M)
    expect(await work(db, a.id, clock(), bea.id)).toBe(40 * M)
    expect(await work(db, b.id, clock(), ana.id)).toBe(10 * M)
  })

  it('keeps several jobs open; a job on hold punches its people out and records waiting time', async () => {
    const { db, clock, punch, mk, ana } = await setup()
    const a = await mk()
    const b = await mk()
    const reason = (await db.pauseReasons.toArray()).find((r) => r.builtinKey === 'missingParts')!
    await punch.punchIn([ana.id], a.id)
    clock.advance(H)
    await punch.setWaiting(a.id, reason.id)
    expect((await db.jobs.get(a.id))?.status).toBe('waiting_parts')
    await punch.punchIn([ana.id], b.id)
    clock.advance(2 * H)
    await punch.punchIn([ana.id], a.id) // back on A: the hold ends by itself
    clock.advance(H)
    await punch.punchOut([ana.id])
    const es = await db.timeEntries.where('jobId').equals(a.id).toArray()
    expect(sumMs(es, clock(), (e) => e.kind === 'work')).toBe(2 * H)
    expect(sumMs(es, clock(), (e) => e.kind === 'pause')).toBe(2 * H)
    expect(es.find((e) => e.kind === 'pause')).toMatchObject({ pauseReasonId: reason.id })
    expect(es.find((e) => e.kind === 'pause')?.personId).toBeUndefined()
    expect(await open(db)).toHaveLength(0)
    expect((await db.jobs.get(a.id))?.status).toBe('in_progress')
  })

  it('keeps only the actions that can still be undone', async () => {
    const { db, clock, punch, mk, ana } = await setup()
    const job = await mk()
    for (let i = 0; i < 5; i++) { await punch.punchIn([ana.id], job.id); clock.advance(M); await punch.punchOut([ana.id]); clock.advance(H) }
    expect(await db.timerEvents.count()).toBe(2)
  })

  it('finishes a stage on its own: whoever is on it is punched out and returned', async () => {
    const { db, clock, punch, jobs, mk, ana, bea } = await setup()
    const job = await mk('stages')
    await punch.punchIn([ana.id, bea.id], job.id)
    clock.advance(20 * M)
    const st = await jobs.stages(job.id)
    expect((await punch.finishStage(job.id, st[0]!.id)).sort()).toEqual([ana.id, bea.id].sort())
    expect(await open(db)).toHaveLength(0)
    const now = await jobs.stages(job.id)
    expect(now[0]!.status).toBe('done')
    expect(now[1]!.status).toBe('pending')
    const entries = await jobs.entries(job.id)
    expect(entries.map((e) => [e.jobStageId, (e.endAt ?? 0) - e.startAt])).toEqual([[st[0]!.id, 20 * M], [st[0]!.id, 20 * M]])
    // Undo brings the stage and both punches back.
    await punch.undo()
    expect((await jobs.stages(job.id))[0]!.status).toBe('active')
    expect(await open(db)).toHaveLength(2)
  })

  it('punches in and out of a stage several times (out pauses it) and adds up every session', async () => {
    const { db, clock, punch, jobs, mk, ana } = await setup()
    const job = await mk('stages')
    const st = await jobs.stages(job.id)
    await punch.punchIn([ana.id], job.id, { stageId: st[1]!.id })
    clock.advance(H)
    await punch.punchOut([ana.id]) // paused: goes to do something else
    expect((await db.jobStages.get(st[1]!.id))?.status).toBe('active')
    clock.advance(2 * H)
    await punch.punchIn([ana.id], job.id, { stageId: st[1]!.id })
    clock.advance(30 * M)
    await punch.punchOut([ana.id])
    const es = (await jobs.entries(job.id)).filter((e) => e.jobStageId === st[1]!.id)
    expect(es).toHaveLength(2)
    expect(await work(db, job.id, clock())).toBe(H + 30 * M)
  })

  it('works several stages of one job at once', async () => {
    const { db, punch, jobs, mk, ana, bea } = await setup()
    const job = await mk('stages')
    const st = await jobs.stages(job.id)
    await punch.punchIn([ana.id], job.id, { stageId: st[0]!.id })
    await punch.punchIn([bea.id], job.id, { stageId: st[2]!.id })
    expect((await open(db)).map((e) => e.jobStageId).sort()).toEqual([st[0]!.id, st[2]!.id].sort())
    expect(await punch.finishStage(job.id, st[2]!.id)).toEqual([bea.id])
    expect(await open(db)).toMatchObject([{ personId: ana.id, jobStageId: st[0]!.id }])
  })

  it('reopens a finished stage when someone punches into it; all stages done sends the job to testing', async () => {
    const { db, punch, jobs, mk, ana } = await setup()
    const job = await mk('stages')
    const st = await jobs.stages(job.id)
    for (const s of st) await punch.finishStage(job.id, s.id)
    expect((await db.jobs.get(job.id))?.status).toBe('testing')
    await punch.punchIn([ana.id], job.id, { stageId: st[0]!.id })
    expect((await db.jobStages.get(st[0]!.id))?.status).toBe('active')
    expect((await db.jobs.get(job.id))?.status).toBe('in_progress')
  })

  it('deleting a job takes its time out of the timesheet', async () => {
    const { db, clock, punch, jobs, mk, ana } = await setup()
    const keep = await mk()
    const gone = await mk()
    await punch.punchIn([ana.id], gone.id)
    clock.advance(H)
    await punch.punchIn([ana.id], keep.id) // closes the first session, opens one on the kept job
    clock.advance(H)
    await punch.punchIn([ana.id], gone.id) // still open when the job is deleted
    clock.advance(H)
    await jobs.remove(gone.id)
    const entries = createEntryRepo(db)
    const live = await entries.all()
    expect(live.map((e) => e.jobId)).toEqual([keep.id])
    expect(await open(db)).toHaveLength(0)
    // Kept on the device, only marked deleted.
    expect(await db.timeEntries.where('jobId').equals(gone.id).count()).toBe(2)
  })

  it('restores a job from the trash with the sessions deleted with it, and purges it for good', async () => {
    const { db, clock, punch, jobs, mk, ana } = await setup()
    const job = await mk()
    await punch.punchIn([ana.id], job.id)
    clock.advance(H)
    await punch.punchOut([ana.id])
    await punch.punchIn([ana.id], job.id) // open when the job is deleted
    clock.advance(H)
    const entries = createEntryRepo(db)
    const [first] = await jobs.entries(job.id)
    await entries.remove(first!.id) // deleted by hand before: must stay deleted
    await db.timeEntries.update(first!.id, { deletedAt: 1 })
    await jobs.remove(job.id)
    expect((await jobs.list()).map((j) => j.id)).not.toContain(job.id)
    expect((await jobs.deleted()).map((j) => j.id)).toEqual([job.id])

    await jobs.restore(job.id)
    expect((await jobs.list()).map((j) => j.id)).toContain(job.id)
    expect(await jobs.deleted()).toHaveLength(0)
    const back = await jobs.entries(job.id)
    expect(back).toHaveLength(1)
    expect(back[0]!.endAt).toBeDefined() // nobody is punched in again by a restore
    expect(await open(db)).toHaveLength(0)
    expect((await db.auditLog.toArray()).some((a) => a.entityId === job.id && a.action === 'restore')).toBe(true)

    await jobs.purge(job.id) // only jobs in the trash can be purged
    expect(await db.jobs.get(job.id)).toBeDefined()
    await jobs.remove(job.id)
    await jobs.purge(job.id)
    expect(await db.jobs.get(job.id)).toBeUndefined()
    expect(await db.timeEntries.where('jobId').equals(job.id).count()).toBe(0)
    expect(await db.jobStages.where('jobId').equals(job.id).count()).toBe(0)
    // Only the purge record stays in the history, without copies of the job.
    const left = (await db.auditLog.toArray()).filter((a) => a.entityId === job.id || back.some((e) => e.id === a.entityId))
    expect(left.map((a) => a.action)).toEqual(['purge'])
    expect(left[0]!.before).toBeUndefined()
  })

  it('punches into a chosen stage with overtime', async () => {
    const { db, punch, jobs, mk, ana } = await setup()
    const job = await mk('stages')
    const stages = await jobs.stages(job.id)
    await punch.punchIn([ana.id], job.id, { stageId: stages[2]!.id, overtime: true })
    const [e] = await open(db)
    expect(e).toMatchObject({ jobStageId: stages[2]!.id, overtime: true })
    expect((await db.jobStages.get(stages[2]!.id))?.status).toBe('active')
  })

  it('undoes the last action', async () => {
    const { db, clock, punch, mk, ana } = await setup()
    const job = await mk()
    await punch.punchIn([ana.id], job.id)
    clock.advance(10 * M)
    await punch.punchOut([ana.id])
    expect(await punch.undo()).toBe(true)
    expect(await open(db)).toHaveLength(1)
    expect(await punch.undo()).toBe(true)
    expect(await open(db)).toHaveLength(0)
    expect(await db.timeEntries.count()).toBe(0)
    expect((await db.jobs.get(job.id))?.status).toBe('received')
  })

  it('refuses undo after the 10 minute window', async () => {
    const { clock, punch, mk, ana } = await setup()
    const job = await mk()
    await punch.punchIn([ana.id], job.id)
    clock.advance(11 * M)
    expect(await punch.undo()).toBe(false)
  })

  it('finishing a job closes everyone on it', async () => {
    const { db, clock, punch, mk, ana, bea } = await setup()
    const job = await mk()
    await punch.punchIn([ana.id, bea.id], job.id)
    clock.advance(H)
    await punch.finish(job.id)
    expect(await open(db)).toHaveLength(0)
    expect((await db.jobs.get(job.id))?.status).toBe('done')
  })

  it('removing a person keeps their hours and closes their open punch', async () => {
    const { db, clock, punch, people, mk, ana } = await setup()
    const job = await mk()
    await punch.punchIn([ana.id], job.id)
    clock.advance(H)
    await people.remove(ana.id)
    expect(await open(db)).toHaveLength(0)
    expect((await people.list()).map((p) => p.id)).not.toContain(ana.id)
    expect(await db.timeEntries.where('personId').equals(ana.id).count()).toBe(1)
  })

  it('area leads and managers do not count toward averages by default', async () => {
    const { people } = await setup()
    expect((await people.create('Jefe Demo', 'area_lead')).countsForStats).toBe(false)
    expect((await people.create('Manager Demo', 'manager')).countsForStats).toBe(false)
  })
})

describe('manual and retroactive entries', () => {
  it('adds past sessions, edits them with an audit trail and rejects bad ranges', async () => {
    const { db, mk, ana } = await setup()
    const job = await mk('total')
    const entries = createEntryRepo(db)
    const start = new Date(2025, 11, 1, 8, 0).getTime()
    const e = await entries.add({ jobId: job.id, personId: ana.id, kind: 'work', startAt: start, endAt: start + 4 * H })
    await entries.update(e.id, { endAt: start + 5 * H })
    expect((await db.timeEntries.get(e.id))?.endAt).toBe(start + 5 * H)
    const log = await db.auditLog.where('[entity+entityId]').equals(['timeEntry', e.id]).toArray()
    expect(log.map((l) => l.action).sort()).toEqual(['create', 'update'])
    await expect(entries.add({ jobId: job.id, kind: 'work', startAt: start, endAt: start - 1 })).rejects.toThrow()
  })

  it('punches in and out at a forgotten time, never in the future', async () => {
    const { db, clock, punch, mk, ana } = await setup()
    const job = await mk()
    clock.advance(2 * H)
    await punch.punchIn([ana.id], job.id, { at: clock() - 90 * M })
    const [e] = await open(db)
    expect(e).toMatchObject({ startAt: clock() - 90 * M, source: 'manual' })
    await punch.punchOut([ana.id], clock() - 30 * M)
    expect(await work(db, job.id, clock())).toBe(H)
    await punch.punchIn([ana.id], job.id, { at: clock() + H })
    expect((await open(db))[0]!.startAt).toBe(clock())
  })
})

describe('skip, reopen and delete stages', () => {
  it('skips a stage: it counts as complete, punches out whoever was on it, and can be undone', async () => {
    const { db, clock, punch, jobs, mk, ana } = await setup()
    const job = await mk()
    const st = await jobs.stages(job.id)
    await punch.punchIn([ana.id], job.id, { stageId: st[0]!.id })
    clock.advance(5 * M)
    expect(await punch.skipStage(job.id, st[0]!.id)).toEqual([ana.id])
    expect((await db.jobStages.get(st[0]!.id))?.status).toBe('skipped')
    expect(await open(db)).toHaveLength(0)
    expect((await punch.currentStage(job.id))?.id).toBe(st[1]!.id)
    await punch.undo()
    expect((await db.jobStages.get(st[0]!.id))?.status).toBe('active')
    expect(await open(db)).toHaveLength(1)
  })

  it('sends the job to testing when the rest are done or skipped, and reopening brings it back', async () => {
    const { db, punch, jobs, mk, ana } = await setup()
    const job = await mk()
    const st = await jobs.stages(job.id)
    await punch.punchIn([ana.id], job.id, { stageId: st[0]!.id })
    for (const [i, s] of st.entries()) await (i % 2 ? punch.skipStage(job.id, s.id) : punch.finishStage(job.id, s.id))
    expect((await db.jobs.get(job.id))?.status).toBe('testing')
    await punch.reopenStage(job.id, st[0]!.id)
    expect((await db.jobStages.get(st[0]!.id))?.status).toBe('active')
    expect((await db.jobs.get(job.id))?.status).toBe('in_progress')
    // A skipped stage that was never worked goes back to pending.
    await punch.reopenStage(job.id, st[1]!.id)
    expect((await db.jobStages.get(st[1]!.id))?.status).toBe('pending')
  })

  it('deletes a stage added by mistake but keeps its time on the job', async () => {
    const { db, clock, punch, jobs, mk, ana } = await setup()
    const job = await mk()
    const st = await jobs.stages(job.id)
    await punch.punchIn([ana.id], job.id, { stageId: st[1]!.id })
    clock.advance(20 * M)
    await punch.removeStage(job.id, st[1]!.id)
    expect((await jobs.stages(job.id)).map((s) => s.id)).not.toContain(st[1]!.id)
    expect(await open(db)).toHaveLength(0)
    const entries = await db.timeEntries.where('jobId').equals(job.id).toArray()
    expect(entries.every((e) => e.jobStageId === undefined)).toBe(true)
    expect(await work(db, job.id, clock())).toBe(20 * M)
    await punch.undo()
    expect((await jobs.stages(job.id)).map((s) => s.id)).toContain(st[1]!.id)
    expect((await open(db))[0]?.jobStageId).toBe(st[1]!.id)
  })
})

describe('job time runs across days, overtime is added by hand', () => {
  it('counts only schedule hours while someone stays punched in: Mon 14:00 to Wed 9:00 = 12 h', async () => {
    const { db, clock, punch, mk, ana } = await setup()
    const { effectiveMs } = await import('../../src/domain/worktime')
    const schedule = (await db.settings.get('app'))!.workSchedule
    const job = await mk()
    clock.set(new Date(2026, 11, 7, 14, 0).getTime()) // Monday
    await punch.punchIn([ana.id], job.id)
    clock.set(new Date(2026, 11, 9, 9, 0).getTime()) // Wednesday
    await punch.punchOut([ana.id])
    const [e] = await db.timeEntries.where('jobId').equals(job.id).toArray()
    expect(effectiveMs(e!, clock(), schedule)).toBe(12 * H)
  })

  it('adds overtime per stage and person after the shift, stacking a second capture the same day; undo removes it', async () => {
    const { db, clock, punch, jobs, mk, ana, bea } = await setup()
    const { effectiveMs } = await import('../../src/domain/worktime')
    const schedule = (await db.settings.get('app'))!.workSchedule
    const job = await mk()
    const st = await jobs.stages(job.id)
    const day = new Date(2026, 0, 5).getTime()
    await punch.addOvertime([ana.id, bea.id], job.id, st[0]!.id, day, 2 * H, 'pedido urgente')
    clock.advance(M)
    await punch.addOvertime([ana.id], job.id, st[1]!.id, day, 90 * M)
    const list = (await db.timeEntries.where('jobId').equals(job.id).toArray()).filter((e) => e.personId === ana.id).sort((a, b) => a.startAt - b.startAt)
    expect(list.map((e) => new Date(e.startAt).getHours())).toEqual([16, 18])
    expect(list.every((e) => e.overtime && e.source === 'manual')).toBe(true)
    expect(list.reduce((a, e) => a + effectiveMs(e, clock(), schedule), 0)).toBe(3.5 * H)
    expect(await open(db)).toHaveLength(0)
    await punch.undo()
    expect((await db.timeEntries.where('jobId').equals(job.id).toArray())).toHaveLength(2)
  })

  it('puts overtime added by hand after the overtime already punched that day', async () => {
    const { db, clock, punch, mk, ana } = await setup()
    const job = await mk()
    const at = (h: number) => new Date(2026, 0, 5, h).getTime()
    await db.timeEntries.add({ id: 'live', createdAt: 1, updatedAt: 1, jobId: job.id, personId: ana.id, kind: 'work', startAt: at(15), endAt: at(18), source: 'live', overtime: true })
    clock.set(at(19))
    await punch.addOvertime([ana.id], job.id, undefined, at(0), H)
    expect((await db.timeEntries.toArray()).find((e) => e.source === 'manual')!.startAt).toBe(at(18))
  })
})

describe('correcting times from the board', () => {
  it('deletes a session started by mistake: it stops counting and Undo cannot bring it back', async () => {
    const { db, clock, punch, mk, ana } = await setup()
    const entries = createEntryRepo(db)
    const job = await mk()
    await punch.punchIn([ana.id], job.id)
    clock.advance(20 * M)
    const [e] = await open(db)
    await entries.remove(e!.id)
    expect(await open(db)).toHaveLength(0)
    expect(await work(db, job.id, clock())).toBe(0)
    expect(await punch.lastUndoable()).toBeNull()
    expect(await punch.undo()).toBe(false)
    expect((await db.timeEntries.get(e!.id))?.deletedAt).toBeDefined()
  })

  it('edits an open session (start and end), which also works as a punch out at the real time', async () => {
    const { db, clock, punch, mk, ana } = await setup()
    const entries = createEntryRepo(db)
    const job = await mk()
    const t0 = clock()
    await punch.punchIn([ana.id], job.id)
    clock.advance(2 * H)
    const [e] = await open(db)
    await entries.update(e!.id, { startAt: t0 + 15 * M, endAt: t0 + H })
    expect(await open(db)).toHaveLength(0)
    expect(await work(db, job.id, clock())).toBe(45 * M)
    expect(await punch.lastUndoable()).toBeNull()
    const log = (await db.auditLog.toArray()).filter((a) => a.entityId === e!.id)
    expect(log.some((a) => a.action === 'update')).toBe(true)
  })

  it('an older punch action cannot bring back a session corrected by hand, however many came after', async () => {
    const { db, clock, punch, mk, ana, bea } = await setup()
    const entries = createEntryRepo(db)
    const job = await mk()
    await punch.punchIn([ana.id], job.id)
    const [e] = await open(db)
    // Many punch actions by someone else, all inside the undo window.
    for (let i = 0; i < 30; i++) {
      clock.advance(5_000)
      if (i % 2) await punch.punchOut([bea.id], clock())
      else await punch.punchIn([bea.id], job.id)
    }
    clock.advance(5_000)
    await entries.remove(e!.id)
    // Undo everything that can be undone: Ana's deleted session must stay deleted.
    for (let i = 0; i < 40; i++) await punch.undo()
    expect((await db.timeEntries.get(e!.id))?.deletedAt).toBeDefined()
    expect(await punch.lastUndoable()).toBeNull()
  })

  it('refuses to leave a person punched in twice when editing', async () => {
    const { db, clock, punch, mk, ana } = await setup()
    const entries = createEntryRepo(db)
    const a = await mk()
    const b = await mk()
    const old = await entries.add({ jobId: a.id, personId: ana.id, kind: 'work', startAt: clock() - 2 * H, endAt: clock() - H })
    await punch.punchIn([ana.id], b.id)
    await expect(entries.update(old.id, { endAt: undefined })).rejects.toThrow('already-open')
  })
})

describe('one job at a time', () => {
  it('a backup or an undo that leaves someone open on two jobs keeps only the newest', async () => {
    const { oneOpenPerPerson } = await import('../../src/data/oneOpen')
    const { db, clock, punch, mk, ana } = await setup()
    const a = await mk()
    const b = await mk()
    await punch.punchIn([ana.id], a.id)
    clock.advance(30 * M)
    // As a merged backup would leave it: a second open session on another job.
    await db.timeEntries.add({ id: 'x', createdAt: clock(), updatedAt: clock(), jobId: b.id, personId: ana.id, kind: 'work', startAt: clock(), source: 'live' })
    expect(await oneOpenPerPerson(db)).toBe(1)
    const o = await open(db)
    expect(o).toHaveLength(1)
    expect(o[0]!.jobId).toBe(b.id)
    expect(await work(db, a.id, clock() + H, ana.id)).toBe(30 * M)
    expect(await oneOpenPerPerson(db)).toBe(0)
  })
})
