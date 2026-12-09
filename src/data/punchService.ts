import type { Table } from 'dexie'
import type { RotempoDB } from './db'
import type { JobStage, TimeEntry, TimerEvent } from '../domain/types'
import { newId } from './ids'

/**
 * Punch engine (clock in / clock out per person). It never counts in memory:
 * every action writes timestamps, so worked time is always recomputed from the
 * database and survives closing the app or rebooting the device.
 *
 * Invariants:
 *  - At most ONE open work session per person: punching someone into another job
 *    closes their previous session at the same instant.
 *  - Any number of jobs can be open at once. A job "on hold" (waiting for parts,
 *    customer approval…) has one open pause session without a person.
 * Every action records its changes so the last one can be undone.
 */

export const UNDO_WINDOW_MS = 10 * 60_000

type TableName = 'timeEntries' | 'jobStages' | 'jobs'
interface Change { table: TableName; id: string; before?: unknown }

class Recorder {
  changes: Change[] = []
  private db: RotempoDB
  constructor(db: RotempoDB) {
    this.db = db
  }
  private table(name: TableName) {
    return this.db[name] as unknown as Table<{ id: string }, string>
  }
  async put<T extends { id: string }>(name: TableName, obj: T) {
    const before = await this.table(name).get(obj.id)
    if (!this.changes.some((c) => c.table === name && c.id === obj.id)) this.changes.push({ table: name, id: obj.id, before })
    await this.table(name).put(obj)
  }
}

const TABLES = (db: RotempoDB) => [db.timeEntries, db.jobStages, db.jobs, db.timerEvents, db.pauseReasons, db.people]

export interface PunchOptions {
  /** Stage to punch into; defaults to the job's current stage. */
  stageId?: string
  /** Count time outside the schedule as overtime. */
  overtime?: boolean
  /** When the punch happened, if it was forgotten (never later than now). */
  at?: number
}

export function createPunchService(db: RotempoDB, clock: () => number = Date.now) {
  const openEntries = async (): Promise<TimeEntry[]> => db.timeEntries.filter((e) => e.endAt === undefined && !e.deletedAt).toArray()

  async function run(jobId: string, type: TimerEvent['type'], fn: (r: Recorder, t: number) => Promise<void>) {
    await db.transaction('rw', TABLES(db), async () => {
      const r = new Recorder(db)
      const t = clock()
      await fn(r, t)
      if (r.changes.length) {
        await db.timerEvents.add({ id: newId(), createdAt: t, updatedAt: t, jobId, type, at: t, payload: { changes: r.changes } })
      }
    })
  }

  const close = (r: Recorder, e: TimeEntry, t: number) => r.put('timeEntries', { ...e, endAt: Math.max(t, e.startAt), updatedAt: t })

  async function stages(jobId: string): Promise<JobStage[]> {
    return (await db.jobStages.where('jobId').equals(jobId).sortBy('order')).filter((s) => !s.deletedAt)
  }

  async function currentStage(jobId: string): Promise<JobStage | undefined> {
    const list = await stages(jobId)
    return list.find((s) => s.status === 'active') ?? list.find((s) => s.status === 'pending')
  }

  const getJob = async (id: string) => {
    const j = await db.jobs.get(id)
    if (!j || j.deletedAt) throw new Error('job-not-found')
    return j
  }

  async function endWaitingIn(r: Recorder, jobId: string, t: number) {
    for (const e of (await openEntries()).filter((x) => x.jobId === jobId && x.kind === 'pause')) await close(r, e, t)
  }

  return {
    openEntries,
    currentStage,

    /** Punch one or more people into a job stage. Closes whatever each person had open. */
    async punchIn(personIds: string[], jobId: string, opts: PunchOptions = {}) {
      if (!personIds.length) return
      await run(jobId, 'start', async (r, now) => {
        const t = Math.min(opts.at ?? now, now)
        const job = await getJob(jobId)
        let stageId: string | undefined
        if (job.timingMode === 'stages') {
          const st = opts.stageId ? (await db.jobStages.get(opts.stageId)) : await currentStage(jobId)
          if (st && st.jobId === jobId) {
            stageId = st.id
            if (st.status !== 'active') await r.put('jobStages', { ...st, status: 'active', updatedAt: now })
          }
        }
        const open = await openEntries()
        for (const pid of personIds) {
          for (const e of open.filter((x) => x.kind === 'work' && x.personId === pid)) await close(r, e, t)
          await r.put('timeEntries', {
            id: newId(), createdAt: now, updatedAt: now, jobId, jobStageId: stageId, personId: pid, kind: 'work', startAt: t, source: t < now - 60_000 ? 'manual' : 'live',
            ...(opts.overtime ? { overtime: true } : {}),
          } satisfies TimeEntry)
        }
        await endWaitingIn(r, jobId, t)
        if (job.status === 'received' || job.status === 'waiting_parts') await r.put('jobs', { ...job, status: 'in_progress', updatedAt: now })
      })
    },

    /**
     * Jump the job's crew to any stage. Moving forward finishes the stage they leave;
     * moving back returns it to pending. Without a crew it only makes that stage current.
     */
    async moveToStage(jobId: string, stageId: string) {
      await run(jobId, 'nextStage', async (r, t) => {
        await getJob(jobId)
        const list = await stages(jobId)
        const target = list.find((s) => s.id === stageId)
        if (!target) return
        const crew = (await openEntries()).filter((e) => e.kind === 'work' && e.jobId === jobId)
        for (const s of list.filter((x) => x.status === 'active' && x.id !== stageId)) {
          await r.put('jobStages', { ...s, status: s.order < target.order ? 'done' : 'pending', updatedAt: t })
        }
        if (target.status !== 'active') await r.put('jobStages', { ...target, status: 'active', updatedAt: t })
        for (const e of crew.filter((x) => x.jobStageId !== stageId)) {
          await close(r, e, t)
          await r.put('timeEntries', {
            id: newId(), createdAt: t, updatedAt: t, jobId, jobStageId: stageId, personId: e.personId, kind: 'work', startAt: t, source: 'live',
            ...(e.overtime ? { overtime: true } : {}),
          } satisfies TimeEntry)
        }
      })
    },

    /** Punch people out (at `at`, e.g. the end of the shift, or now). */
    async punchOut(personIds: string[], at?: number) {
      const open = (await openEntries()).filter((e) => e.kind === 'work' && e.personId && personIds.includes(e.personId))
      if (!open.length) return
      await run(open[0]!.jobId, 'stop', async (r, t) => {
        for (const e of open) await close(r, e, Math.min(at ?? t, t))
      })
    },

    /** Put a job on hold with a reason: everyone on it is punched out and a waiting session opens. */
    async setWaiting(jobId: string, pauseReasonId: string, note?: string) {
      await run(jobId, 'pause', async (r, t) => {
        const job = await getJob(jobId)
        const open = (await openEntries()).filter((e) => e.jobId === jobId)
        if (open.some((e) => e.kind === 'pause')) return
        for (const e of open) await close(r, e, t)
        const st = await currentStage(jobId)
        await r.put('timeEntries', { id: newId(), createdAt: t, updatedAt: t, jobId, jobStageId: st?.id, kind: 'pause', pauseReasonId, startAt: t, source: 'live', note } satisfies TimeEntry)
        const reason = await db.pauseReasons.get(pauseReasonId)
        if (reason?.builtinKey === 'missingParts' || reason?.builtinKey === 'wrongPart') await r.put('jobs', { ...job, status: 'waiting_parts', updatedAt: t })
      })
    },

    /** Take a job off hold (it stays open; people punch in again when they resume). */
    async endWaiting(jobId: string) {
      await run(jobId, 'resume', async (r, t) => {
        const job = await getJob(jobId)
        await endWaitingIn(r, jobId, t)
        if (job.status === 'waiting_parts') await r.put('jobs', { ...job, status: 'in_progress', updatedAt: t })
      })
    },

    /** Finish the current stage; people working on it move to the next stage. */
    async nextStage(jobId: string) {
      await run(jobId, 'nextStage', async (r, t) => {
        const job = await getJob(jobId)
        const st = await currentStage(jobId)
        if (!st) return
        await r.put('jobStages', { ...st, status: 'done', updatedAt: t })
        const next = (await stages(jobId)).find((s) => s.order > st.order && s.status === 'pending')
        const onStage = (await openEntries()).filter((e) => e.kind === 'work' && e.jobId === jobId && e.jobStageId === st.id)
        if (next) {
          await r.put('jobStages', { ...next, status: 'active', updatedAt: t })
          for (const e of onStage) {
            await close(r, e, t)
            await r.put('timeEntries', {
              id: newId(), createdAt: t, updatedAt: t, jobId, jobStageId: next.id, personId: e.personId, kind: 'work', startAt: t, source: 'live',
              ...(e.overtime ? { overtime: true } : {}),
            } satisfies TimeEntry)
          }
        } else {
          for (const e of onStage) await close(r, e, t)
          await r.put('jobs', { ...job, status: 'testing', updatedAt: t })
        }
      })
    },

    /** Mark the job finished: closes every open session on it and sets status "done". */
    async finish(jobId: string) {
      await run(jobId, 'stop', async (r, t) => {
        const job = await getJob(jobId)
        for (const e of (await openEntries()).filter((x) => x.jobId === jobId)) await close(r, e, t)
        for (const s of await db.jobStages.where('jobId').equals(jobId).toArray()) {
          if (s.status === 'active') await r.put('jobStages', { ...s, status: 'done', updatedAt: t })
        }
        await r.put('jobs', { ...job, status: 'done', closedAt: t, updatedAt: t })
      })
    },

    async lastUndoable(): Promise<TimerEvent | null> {
      const last = await db.timerEvents.orderBy('at').last()
      if (!last || clock() - last.at > UNDO_WINDOW_MS) return null
      return last
    },

    /** Reverts the last punch action (within 10 minutes). */
    async undo(): Promise<boolean> {
      let done = false
      await db.transaction('rw', TABLES(db), async () => {
        const last = await db.timerEvents.orderBy('at').last()
        if (!last || clock() - last.at > UNDO_WINDOW_MS) return
        const changes = ((last.payload as { changes?: Change[] })?.changes ?? []).slice().reverse()
        for (const c of changes) {
          const table = db[c.table] as unknown as Table<{ id: string }, string>
          if (c.before === undefined) await table.delete(c.id)
          else await table.put(c.before as { id: string })
        }
        await db.timerEvents.delete(last.id)
        done = true
      })
      return done
    },
  }
}

export type PunchService = ReturnType<typeof createPunchService>

