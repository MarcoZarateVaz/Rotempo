import type { Table } from 'dexie'
import type { RotempoDB } from './db'
import type { Job, JobStage, TimeEntry, TimerEvent } from '../domain/types'
import { newId } from './ids'

/**
 * Timer engine. It never counts in memory: every action writes timestamps
 * (sessions with startAt/endAt) so elapsed time is always recomputed from the
 * database. It survives closing the app, locking the phone or rebooting.
 *
 * Invariant: at most ONE open session (endAt undefined) exists in the whole DB.
 * Every action records its changes so the last action can be undone.
 */

export const UNDO_WINDOW_MS = 10 * 60_000

type TableName = 'timeEntries' | 'jobStages' | 'jobs'
interface Change { table: TableName; id: string; before?: unknown }

export interface ActiveTimer {
  entry: TimeEntry
  job: Job
  stage?: JobStage
}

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

const TABLES = (db: RotempoDB) => [db.timeEntries, db.jobStages, db.jobs, db.timerEvents, db.pauseReasons]

export function createTimerService(db: RotempoDB, clock: () => number = Date.now) {
  async function openEntries(): Promise<TimeEntry[]> {
    return (await db.timeEntries.filter((e) => e.endAt === undefined && !e.deletedAt).toArray())
  }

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

  async function closeAllOpen(r: Recorder, t: number) {
    for (const e of await openEntries()) await r.put('timeEntries', { ...e, endAt: Math.max(t, e.startAt), updatedAt: t })
  }

  async function currentStage(jobId: string): Promise<JobStage | undefined> {
    const stages = (await db.jobStages.where('jobId').equals(jobId).sortBy('order')).filter((s) => !s.deletedAt)
    return stages.find((s) => s.status === 'active') ?? stages.find((s) => s.status === 'pending')
  }

  async function openWork(r: Recorder, job: Job, t: number) {
    let stageId: string | undefined
    if (job.timingMode === 'stages') {
      const st = await currentStage(job.id)
      if (st) {
        stageId = st.id
        if (st.status !== 'active') await r.put('jobStages', { ...st, status: 'active', updatedAt: t })
      }
    }
    await r.put('timeEntries', { id: newId(), createdAt: t, updatedAt: t, jobId: job.id, jobStageId: stageId, kind: 'work', startAt: t, source: 'live' } satisfies TimeEntry)
    if (job.status === 'received' || job.status === 'waiting_parts') await r.put('jobs', { ...job, status: 'in_progress', updatedAt: t })
  }

  const getJob = async (id: string) => {
    const j = await db.jobs.get(id)
    if (!j || j.deletedAt) throw new Error('job-not-found')
    return j
  }

  return {
    async active(): Promise<ActiveTimer | null> {
      const open = (await openEntries()).sort((a, b) => b.startAt - a.startAt)[0]
      if (!open) return null
      const job = await db.jobs.get(open.jobId)
      if (!job) return null
      // For a pause, show the stage the job is on.
      const stage = open.jobStageId ? await db.jobStages.get(open.jobStageId) : await currentStage(job.id)
      return { entry: open, job, stage }
    },

    /** "Iniciar" (clock in). Stops whatever else was running first. */
    async start(jobId: string) {
      await run(jobId, 'start', async (r, t) => {
        const job = await getJob(jobId)
        await closeAllOpen(r, t)
        await openWork(r, job, t)
      })
    },

    /** Pause with a reason: closes work and opens a pause session. */
    async pause(jobId: string, pauseReasonId: string, note?: string) {
      await run(jobId, 'pause', async (r, t) => {
        const open = (await openEntries()).find((e) => e.jobId === jobId && e.kind === 'work')
        if (!open) return
        await closeAllOpen(r, t)
        await r.put('timeEntries', { id: newId(), createdAt: t, updatedAt: t, jobId, jobStageId: open.jobStageId, kind: 'pause', pauseReasonId, startAt: t, source: 'live', note } satisfies TimeEntry)
        if (pauseReasonId) {
          const reason = await db.pauseReasons.get(pauseReasonId)
          const job = await getJob(jobId)
          if (reason?.builtinKey === 'missingParts' || reason?.builtinKey === 'wrongPart') await r.put('jobs', { ...job, status: 'waiting_parts', updatedAt: t })
        }
      })
    },

    async resume(jobId: string) {
      await run(jobId, 'resume', async (r, t) => {
        const job = await getJob(jobId)
        await closeAllOpen(r, t)
        await openWork(r, job, t)
      })
    },

    /** "Terminar" (clock out for today). The job stays open for the next session. */
    async stop(jobId: string, at?: number) {
      await run(jobId, 'stop', async (r, t) => {
        for (const e of (await openEntries()).filter((x) => x.jobId === jobId)) {
          await r.put('timeEntries', { ...e, endAt: Math.max(at ?? t, e.startAt), updatedAt: t })
        }
      })
    },

    /** Finish the current stage and move to the next one (keeps running if it was). */
    async nextStage(jobId: string) {
      await run(jobId, 'nextStage', async (r, t) => {
        const job = await getJob(jobId)
        const st = await currentStage(jobId)
        if (!st) return
        const wasRunning = (await openEntries()).some((e) => e.jobId === jobId && e.kind === 'work')
        await closeAllOpen(r, t)
        await r.put('jobStages', { ...st, status: 'done', updatedAt: t })
        const next = (await db.jobStages.where('jobId').equals(jobId).sortBy('order')).find((s) => !s.deletedAt && s.order > st.order && s.status === 'pending')
        if (next && wasRunning) {
          await r.put('jobStages', { ...next, status: 'active', updatedAt: t })
          await r.put('timeEntries', { id: newId(), createdAt: t, updatedAt: t, jobId, jobStageId: next.id, kind: 'work', startAt: t, source: 'live' } satisfies TimeEntry)
        }
        if (!next) await r.put('jobs', { ...job, status: 'testing', updatedAt: t })
      })
    },

    /** Mark the job finished: closes sessions and sets status "done". */
    async finish(jobId: string) {
      await run(jobId, 'stop', async (r, t) => {
        const job = await getJob(jobId)
        for (const e of (await openEntries()).filter((x) => x.jobId === jobId)) await r.put('timeEntries', { ...e, endAt: t, updatedAt: t })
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

    /** Reverts the last timer action (within 10 minutes). */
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

export type TimerService = ReturnType<typeof createTimerService>
