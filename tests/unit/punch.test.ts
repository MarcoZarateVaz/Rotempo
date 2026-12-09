// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { fakeClock, freshDb } from './helpers'
import { createPunchService } from '../../src/data/punchService'
import { createEntryRepo, createJobRepo } from '../../src/data/repositories/jobRepo'
import { createPeopleRepo } from '../../src/data/repositories/peopleRepo'
import { sumMs } from '../../src/domain/time'
import type { RotempoDB } from '../../src/data/db'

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

  it('moves the crew to the next stage and records time per stage and person', async () => {
    const { clock, punch, jobs, mk, ana, bea } = await setup()
    const job = await mk('stages')
    await punch.punchIn([ana.id, bea.id], job.id)
    clock.advance(20 * M)
    await punch.nextStage(job.id)
    clock.advance(40 * M)
    await punch.punchOut([ana.id, bea.id])
    const stages = await jobs.stages(job.id)
    expect(stages[0]!.status).toBe('done')
    expect(stages[1]!.status).toBe('active')
    const entries = await jobs.entries(job.id)
    expect(entries).toHaveLength(4)
    expect(entries.filter((e) => e.jobStageId === stages[0]!.id).map((e) => (e.endAt ?? 0) - e.startAt)).toEqual([20 * M, 20 * M])
    expect(entries.filter((e) => e.jobStageId === stages[1]!.id).map((e) => (e.endAt ?? 0) - e.startAt)).toEqual([40 * M, 40 * M])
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

  it('jumps the crew to any stage: forward finishes the stage left, back reopens the target', async () => {
    const { db, clock, punch, jobs, mk, ana, bea } = await setup()
    const job = await mk()
    const st = await jobs.stages(job.id)
    await punch.punchIn([ana.id, bea.id], job.id)
    clock.advance(H)
    await punch.moveToStage(job.id, st[3]!.id)
    let now = await jobs.stages(job.id)
    expect(now.map((s) => s.status).slice(0, 4)).toEqual(['done', 'pending', 'pending', 'active'])
    expect((await open(db)).every((e) => e.jobStageId === st[3]!.id)).toBe(true)
    expect(await open(db)).toHaveLength(2)
    clock.advance(H)
    await punch.moveToStage(job.id, st[0]!.id)
    now = await jobs.stages(job.id)
    expect(now.map((s) => s.status).slice(0, 4)).toEqual(['active', 'pending', 'pending', 'pending'])
    expect(await work(db, job.id, clock())).toBe(4 * H)
  })
})
