// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { fakeClock, freshDb } from './helpers'
import { createTimerService } from '../../src/data/timerService'
import { createEntryRepo, createJobRepo } from '../../src/data/repositories/jobRepo'
import { sumMs } from '../../src/domain/time'
import type { RotempoDB } from '../../src/data/db'

const H = 3_600_000
const M = 60_000

async function setup() {
  const db = await freshDb()
  const clock = fakeClock()
  const timer = createTimerService(db, clock)
  const jobs = createJobRepo(db)
  const type = (await db.jobTypes.toArray())[0]!
  const mk = (timingMode: 'stages' | 'total' = 'stages', quantity = 1) =>
    jobs.create({ jobTypeId: type.id, quantity, status: 'received', timingMode, isRework: false, excludeFromStats: false, isRetroactive: false, receivedAt: clock() })
  return { db, clock, timer, jobs, mk }
}
const work = async (db: RotempoDB, jobId: string, now: number) => sumMs(await db.timeEntries.where('jobId').equals(jobId).toArray(), now, (e) => e.kind === 'work')

describe('timer', () => {
  it('computes from stored timestamps, even after the app is closed', async () => {
    const { db, clock, timer, mk } = await setup()
    const job = await mk()
    await timer.start(job.id)
    clock.advance(2 * H)
    // Simulate closing and reopening the app: a brand-new service instance.
    const reopened = createTimerService(db, clock)
    const active = await reopened.active()
    expect(active?.job.id).toBe(job.id)
    expect(clock() - active!.entry.startAt).toBe(2 * H)
    expect(await work(db, job.id, clock())).toBe(2 * H)
  })

  it('allows only one active timer across jobs', async () => {
    const { db, clock, timer, mk } = await setup()
    const a = await mk()
    const b = await mk()
    await timer.start(a.id)
    clock.advance(30 * M)
    await timer.start(b.id)
    clock.advance(10 * M)
    const open = await db.timeEntries.filter((e) => e.endAt === undefined).toArray()
    expect(open).toHaveLength(1)
    expect(open[0]!.jobId).toBe(b.id)
    expect(await work(db, a.id, clock())).toBe(30 * M)
    expect(await work(db, b.id, clock())).toBe(10 * M)
  })

  it('separates work time from pause time with a reason', async () => {
    const { db, clock, timer, mk } = await setup()
    const job = await mk()
    const reason = (await db.pauseReasons.toArray()).find((r) => r.builtinKey === 'missingParts')!
    await timer.start(job.id)
    clock.advance(1 * H)
    await timer.pause(job.id, reason.id)
    clock.advance(45 * M)
    await timer.resume(job.id)
    clock.advance(15 * M)
    await timer.stop(job.id)
    const entries = await db.timeEntries.where('jobId').equals(job.id).toArray()
    expect(sumMs(entries, clock(), (e) => e.kind === 'work')).toBe(75 * M)
    expect(sumMs(entries, clock(), (e) => e.kind === 'pause')).toBe(45 * M)
    expect(entries.find((e) => e.kind === 'pause')?.pauseReasonId).toBe(reason.id)
  })

  it('spans several days with clock-in / clock-out sessions', async () => {
    const { db, clock, timer, mk } = await setup()
    const job = await mk('total')
    for (let day = 0; day < 3; day++) {
      await timer.start(job.id)
      clock.advance(8 * H)
      await timer.stop(job.id)
      clock.advance(16 * H)
    }
    expect(await work(db, job.id, clock())).toBe(24 * H)
    expect(await db.timeEntries.where('jobId').equals(job.id).count()).toBe(3)
  })

  it('moves through stages and records time per stage', async () => {
    const { clock, timer, jobs, mk } = await setup()
    const job = await mk('stages')
    await timer.start(job.id)
    clock.advance(20 * M)
    await timer.nextStage(job.id)
    clock.advance(40 * M)
    await timer.stop(job.id)
    const stages = await jobs.stages(job.id)
    expect(stages[0]!.status).toBe('done')
    expect(stages[1]!.status).toBe('active')
    const entries = await jobs.entries(job.id)
    expect(entries.map((e) => [e.jobStageId, (e.endAt ?? 0) - e.startAt])).toEqual([[stages[0]!.id, 20 * M], [stages[1]!.id, 40 * M]])
  })

  it('undoes the last action', async () => {
    const { db, clock, timer, mk } = await setup()
    const job = await mk()
    await timer.start(job.id)
    clock.advance(10 * M)
    await timer.stop(job.id)
    expect(await timer.undo()).toBe(true)
    // Running again as if stop never happened.
    expect((await timer.active())?.job.id).toBe(job.id)
    expect(await timer.undo()).toBe(true)
    expect(await timer.active()).toBeNull()
    expect(await db.timeEntries.count()).toBe(0)
    expect((await db.jobs.get(job.id))?.status).toBe('received')
  })

  it('refuses undo after the 10 minute window', async () => {
    const { clock, timer, mk } = await setup()
    const job = await mk()
    await timer.start(job.id)
    clock.advance(11 * M)
    expect(await timer.undo()).toBe(false)
  })
})

describe('manual and retroactive entries', () => {
  it('adds past sessions, edits them with an audit trail and rejects bad ranges', async () => {
    const { db, mk } = await setup()
    const job = await mk('total')
    const entries = createEntryRepo(db)
    const start = new Date(2025, 11, 1, 8, 0).getTime()
    const e = await entries.add({ jobId: job.id, kind: 'work', startAt: start, endAt: start + 4 * H })
    await entries.update(e.id, { endAt: start + 5 * H })
    expect((await db.timeEntries.get(e.id))?.endAt).toBe(start + 5 * H)
    const log = await db.auditLog.where('[entity+entityId]').equals(['timeEntry', e.id]).toArray()
    expect(log.map((l) => l.action).sort()).toEqual(['create', 'update'])
    await expect(entries.add({ jobId: job.id, kind: 'work', startAt: start, endAt: start - 1 })).rejects.toThrow()
  })
})
