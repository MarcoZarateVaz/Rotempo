import { oneOpenPerPerson } from './oneOpen'
import type { Table } from 'dexie'
import type { RotempoDB } from './db'
import type { Job, JobStage, TimeEntry, TimerEvent } from '../domain/types'
import { newId } from './ids'
import { GREASE_STAGE } from './greaseStage'
import { addDays, startOfDay } from '../domain/time'
import { shiftEndOn } from '../domain/schedule'
import { shiftOf } from '../domain/worktime'

/**
 * Punch engine (clock in / clock out per person). It never counts in memory:
 * every action writes timestamps, so worked time is always recomputed from the
 * database and survives closing the app or rebooting the device.
 *
 * Time is punched per stage: each person punches in and out of a stage as many
 * times as needed (going out of a stage is how it is paused), and finishing a stage
 * is a separate action. Several stages of one job can be worked at once.
 *
 * Invariants:
 *  - At most ONE open work session per person: punching someone into another stage
 *    or job closes their previous session at the same instant.
 *  - Any number of jobs can be open at once. A job "on hold" (waiting for parts,
 *    customer approval…) has one open pause session without a person.
 * Every action records its changes so the last one can be undone.
 */

export const UNDO_WINDOW_MS = 10 * 60_000
/** "Lo hizo otro": a session opened on the stage less than this ago is moved on, not counted there. */
export const BY_OTHER_GRACE_MS = 5 * 60_000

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

const TABLES = (db: RotempoDB) => [db.timeEntries, db.jobStages, db.jobs, db.timerEvents, db.pauseReasons, db.people, db.settings, db.stageTemplates]

export interface PunchOptions {
  /** Stage to punch into; defaults to the job's current stage. */
  stageId?: string
  /** Count time outside the schedule as overtime. */
  overtime?: boolean
  /** When the punch happened, if it was forgotten (never later than now). */
  at?: number
}

/** Finished or skipped: nothing left to do on the stage. */
export const isComplete = (s: Pick<JobStage, 'status'>) => s.status === 'done' || s.status === 'skipped'

export function createPunchService(db: RotempoDB, clock: () => number = Date.now) {
  const openEntries = async (): Promise<TimeEntry[]> => db.timeEntries.filter((e) => e.endAt === undefined && !e.deletedAt).toArray()

  async function run(jobId: string, type: TimerEvent['type'], fn: (r: Recorder, t: number) => Promise<void>) {
    await db.transaction('rw', TABLES(db), async () => {
      const r = new Recorder(db)
      const t = clock()
      await fn(r, t)
      if (r.changes.length) {
        // Only for the undo: older ones can't be undone any more.
        await db.timerEvents.where('at').below(t - UNDO_WINDOW_MS).delete()
        await db.timerEvents.add({ id: newId(), createdAt: t, updatedAt: t, jobId, type, at: t, payload: { changes: r.changes } })
      }
    })
  }

  const close = (r: Recorder, e: TimeEntry, t: number) => r.put('timeEntries', { ...e, endAt: Math.max(t, e.startAt), updatedAt: t })

  /** True when a record this punch action changed was modified afterwards by something else. */
  async function isStale(ev: TimerEvent): Promise<boolean> {
    for (const c of (ev.payload as { changes?: Change[] })?.changes ?? []) {
      const table = db[c.table] as unknown as Table<{ id: string; updatedAt?: number }, string>
      const cur = await table.get(c.id)
      if (cur?.updatedAt !== undefined && cur.updatedAt > ev.at) return true
    }
    return false
  }

  async function stages(jobId: string): Promise<JobStage[]> {
    return (await db.jobStages.where('jobId').equals(jobId).sortBy('order')).filter((s) => !s.deletedAt)
  }

  async function currentStage(jobId: string): Promise<JobStage | undefined> {
    const list = await stages(jobId)
    return list.find((s) => s.status === 'active') ?? list.find((s) => s.status === 'pending')
  }

  /** The shift of whoever has their own (the lead's phone knows it from their files), to go with their new time. */
  const shiftsOf = async (ids: string[]) =>
    new Map((await db.people.bulkGet(ids)).flatMap((p) => (p?.shift ? [[p.id, { shift: p.shift }] as const] : [])))

  const getJob = async (id: string) => {
    const j = await db.jobs.get(id)
    if (!j || j.deletedAt) throw new Error('job-not-found')
    return j
  }

  const toTesting = (r: Recorder, job: Job, t: number) => r.put('jobs', { ...job, status: 'testing', updatedAt: t })

  async function endWaitingIn(r: Recorder, jobId: string, t: number) {
    for (const e of (await openEntries()).filter((x) => x.jobId === jobId && x.kind === 'pause')) await close(r, e, t)
  }

  /**
   * Finish one stage, independently of punching: whoever is still on it is punched out
   * and their ids are returned (so the board can offer to move them on). The stage can
   * be reopened by punching into it again. With every stage done the job goes to testing.
   * `skipped` marks it as not needed instead (it does not count toward averages).
   */
  async function finishStage(jobId: string, stageId: string, as: 'done' | 'skipped' = 'done', byOther?: { name?: string },
    prep?: (r: Recorder, t: number) => Promise<void>): Promise<string[]> {
    let left: string[] = []
    await run(jobId, 'nextStage', async (r, t) => {
      // Same transaction, so one Undo reverts all of it.
      if (prep) await prep(r, t)
      const job = await getJob(jobId)
      const list = await stages(jobId)
      const st = list.find((s) => s.id === stageId)
      if (!st || isComplete(st)) return
      await r.put('jobStages', { ...st, status: as, updatedAt: t, ...(byOther ? { byOther: { ...(byOther.name ? { name: byOther.name } : {}), at: t } } : {}) })
      // 1.40 (S10): finishing "Grease filling" answers the grease question (yes); skipping it answers no.
      let next = job
      if ((await db.stageTemplates.get(st.stageTemplateId))?.builtinKey === GREASE_STAGE && job.greaseFilled !== (as === 'done')) {
        next = { ...job, greaseFilled: as === 'done', updatedAt: t }
        await r.put('jobs', next)
      }
      const onStage = (await openEntries()).filter((e) => e.kind === 'work' && e.jobId === jobId && e.jobStageId === stageId)
      for (const e of onStage) await close(r, e, t)
      left = onStage.flatMap((e) => (e.personId ? [e.personId] : []))
      if (list.every((s) => s.id === stageId || isComplete(s))) await toTesting(r, next, t)
    })
    return left
  }

  return {
    openEntries,
    currentStage,

    /** Punch one or more people into a job stage (a finished stage reopens). Closes whatever each person had open. */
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
        const shifts = await shiftsOf(personIds)
        for (const pid of personIds) {
          for (const e of open.filter((x) => x.kind === 'work' && x.personId === pid)) await close(r, e, t)
          await r.put('timeEntries', {
            id: newId(), createdAt: now, updatedAt: now, jobId, jobStageId: stageId, personId: pid, kind: 'work', startAt: t, source: t < now - 60_000 ? 'manual' : 'live',
            ...(opts.overtime ? { overtime: true } : {}), ...shifts.get(pid),
          } satisfies TimeEntry)
        }
        await endWaitingIn(r, jobId, t)
        // Back to work on a job that was waiting or whose stages were all done (a reopened stage).
        if (job.status === 'received' || job.status === 'waiting_parts' || job.status === 'testing') await r.put('jobs', { ...job, status: 'in_progress', updatedAt: now })
      })
    },

    /** Correct when someone still working punched in (never later than now). Undone in one step. */
    async movePunchIn(entryId: string, at: number, overtime?: boolean) {
      const e = await db.timeEntries.get(entryId)
      if (!e || e.deletedAt || e.endAt !== undefined) return
      await run(e.jobId, 'manualEntry', (r, t) =>
        r.put('timeEntries', { ...e, startAt: Math.min(at, t), source: 'manual', overtime: overtime || undefined, updatedAt: t }))
    },

    /** Punch people out (at `at`, e.g. the end of the shift, or now). */
    async punchOut(personIds: string[], at?: number) {
      const open = (await openEntries()).filter((e) => e.kind === 'work' && e.personId && personIds.includes(e.personId))
      if (!open.length) return
      await run(open[0]!.jobId, 'stop', async (r, t) => {
        for (const e of open) await close(r, e, Math.min(at ?? t, t))
      })
    },

    /** The time outside the schedule of these sessions is overtime (asked when punching out late). */
    async markOvertime(entryIds: string[]) {
      const list = (await db.timeEntries.bulkGet(entryIds)).filter((e): e is TimeEntry => !!e && !e.deletedAt && !e.overtime)
      if (!list.length) return
      await run(list[0]!.jobId, 'manualEntry', async (r, t) => {
        for (const e of list) await r.put('timeEntries', { ...e, overtime: true, updatedAt: t })
      })
    },

    /**
     * A punch out forgotten for one or more days: the open session becomes one session per day, the first
     * one being the original. Without `endAt` they are still working that day. Undone in one step.
     */
    async splitForgotten(entryId: string, days: Array<{ startAt: number; endAt?: number; overtime?: boolean }>) {
      const e = await db.timeEntries.get(entryId)
      if (!e || e.deletedAt || e.endAt !== undefined || !days.length) return
      await run(e.jobId, 'manualEntry', async (r, t) => {
        for (const [i, d] of days.entries()) {
          await r.put('timeEntries', {
            ...e, ...(i ? { id: newId(), createdAt: t, source: 'manual' as const } : {}), startAt: d.startAt, endAt: d.endAt, updatedAt: t,
            // Overtime of the punch in (a Saturday) belongs to that day only.
            overtime: d.overtime || (i === 0 && e.overtime) || undefined,
          })
        }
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

    finishStage,

    /** Skip a stage that is not needed on this job: it counts as complete but not as worked. */
    skipStage(jobId: string, stageId: string): Promise<string[]> {
      return finishStage(jobId, stageId, 'skipped')
    },

    /**
     * "Lo hizo otro": someone else did the stage and its time is not known here. It is marked done
     * (without adding any time); whoever is on it here is punched out, as when finishing.
     */
    async markByOther(jobId: string, stageId: string, name?: string, carryTo?: string): Promise<string[]> {
      // Just arrived on it (e.g. carried on from the stage before): those few minutes are not this
      // stage's time. With `carryTo` the session moves on to that stage and keeps running.
      const prep = carryTo ? async (r: Recorder, t: number) => {
        const fresh = (await openEntries()).filter((e) => e.kind === 'work' && e.jobId === jobId && e.jobStageId === stageId && t - e.startAt < BY_OTHER_GRACE_MS)
        for (const e of fresh) await r.put('timeEntries', { ...e, jobStageId: carryTo, updatedAt: t })
        const next = await db.jobStages.get(carryTo)
        if (fresh.length && next && next.status !== 'active') await r.put('jobStages', { ...next, status: 'active', updatedAt: t })
      } : undefined
      return finishStage(jobId, stageId, 'done', { name: name?.trim() || undefined }, prep)
    },

    /** Cancel a finish or a skip tapped by mistake: the stage is open again, its times kept. */
    async reopenStage(jobId: string, stageId: string) {
      await run(jobId, 'nextStage', async (r, t) => {
        const job = await getJob(jobId)
        const st = (await stages(jobId)).find((s) => s.id === stageId)
        if (!st || !isComplete(st)) return
        const worked = (await db.timeEntries.where('jobStageId').equals(stageId).toArray()).some((e) => !e.deletedAt && e.kind === 'work')
        const { byOther: _drop, ...open } = st
        await r.put('jobStages', { ...open, status: worked ? 'active' : 'pending', updatedAt: t })
        if (job.status === 'testing') await r.put('jobs', { ...job, status: 'in_progress', updatedAt: t })
      })
    },

    /**
     * Remove a stage added by mistake. Whoever is on it is punched out; its sessions stay
     * on the job (without a stage) so no worked time is lost. Can be undone.
     */
    async removeStage(jobId: string, stageId: string) {
      await run(jobId, 'nextStage', async (r, t) => {
        const job = await getJob(jobId)
        const list = await stages(jobId)
        const st = list.find((s) => s.id === stageId)
        if (!st) return
        await r.put('jobStages', { ...st, deletedAt: t, updatedAt: t })
        for (const e of (await db.timeEntries.where('jobStageId').equals(stageId).toArray()).filter((x) => !x.deletedAt)) {
          await r.put('timeEntries', { ...e, jobStageId: undefined, endAt: e.kind === 'work' && e.endAt === undefined ? Math.max(t, e.startAt) : e.endAt, updatedAt: t })
        }
        const rest = list.filter((s) => s.id !== stageId)
        if (rest.length && rest.every(isComplete)) await toTesting(r, job, t)
      })
    },

    /**
     * Record overtime worked on a stage on some day, by hand (punching only counts time
     * inside the schedule). Each person gets a closed overtime session placed right after
     * that day's shift end, after any overtime already recorded for them that day, so two
     * captures for the same person add up instead of overlapping. Can be undone.
     */
    async addOvertime(personIds: string[], jobId: string, stageId: string | undefined, day: number, ms: number, note?: string) {
      if (!personIds.length || !(ms > 0)) return
      await run(jobId, 'manualEntry', async (r, now) => {
        await getJob(jobId)
        const shop = (await db.settings.get('app'))?.workSchedule ?? { workDays: [], start: '07:00', end: '16:00' }
        const shifts = await shiftsOf(personIds)
        const sameDay = (await db.timeEntries.where('startAt').between(startOfDay(day), addDays(startOfDay(day), 2), true, false).toArray())
          .filter((e) => !e.deletedAt && e.kind === 'work' && e.overtime)
        for (const pid of personIds) {
          const shiftEnd = shiftEndOn(day, shiftOf({ ...shifts.get(pid), startAt: day }, shop))
          const start = Math.max(shiftEnd, ...sameDay.filter((e) => e.startAt < addDays(startOfDay(shiftEnd), 1)).filter((e) => e.personId === pid).map((e) => e.endAt ?? now))
          await r.put('timeEntries', {
            id: newId(), createdAt: now, updatedAt: now, jobId, jobStageId: stageId, personId: pid, kind: 'work',
            startAt: start, endAt: start + ms, source: 'manual', overtime: true, ...(note ? { note } : {}), ...shifts.get(pid),
          } satisfies TimeEntry)
        }
      })
    },

    /**
     * Mark the job finished: closes every open session on it and sets status "done". `whole` = nothing is left to do on
     * it: the stages nobody started were not needed (a technician may also finish only their part).
     */
    async finish(jobId: string, whole = false) {
      await run(jobId, 'stop', async (r, t) => {
        const job = await getJob(jobId)
        for (const e of (await openEntries()).filter((x) => x.jobId === jobId)) await close(r, e, t)
        for (const s of await db.jobStages.where('jobId').equals(jobId).toArray()) {
          if (s.status === 'active') await r.put('jobStages', { ...s, status: 'done', updatedAt: t })
          else if (whole && s.status === 'pending' && !s.deletedAt) await r.put('jobStages', { ...s, status: 'skipped', updatedAt: t })
        }
        await r.put('jobs', { ...job, status: 'done', closedAt: t, updatedAt: t })
      })
    },

    async lastUndoable(): Promise<TimerEvent | null> {
      const last = await db.timerEvents.orderBy('at').last()
      if (!last || clock() - last.at > UNDO_WINDOW_MS || (await isStale(last))) return null
      return last
    },

    /** Reverts the last punch action (within 10 minutes). */
    async undo(): Promise<boolean> {
      let done = false
      await db.transaction('rw', TABLES(db), async () => {
        const last = await db.timerEvents.orderBy('at').last()
        if (!last || clock() - last.at > UNDO_WINDOW_MS) return
        // Something it touched was changed by hand since (a session edited or deleted):
        // restoring its old state would undo that correction, so the action is dropped.
        if (await isStale(last)) return void (await db.timerEvents.delete(last.id))
        const changes = ((last.payload as { changes?: Change[] })?.changes ?? []).slice().reverse()
        for (const c of changes) {
          const table = db[c.table] as unknown as Table<{ id: string }, string>
          if (c.before === undefined) await table.delete(c.id)
          else await table.put(c.before as { id: string })
        }
        await db.timerEvents.delete(last.id)
        // Undoing an older action must never leave someone on two jobs at once.
        await oneOpenPerPerson(db)
        done = true
      })
      return done
    },
  }
}

export type PunchService = ReturnType<typeof createPunchService>

