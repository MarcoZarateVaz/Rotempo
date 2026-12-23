import type { Table } from 'dexie'
import type { RotempoDB } from '../db'
import type { Job, JobItem, JobStage, StageTemplate, TimeEntry } from '../../domain/types'
import { newId, now } from '../ids'
import { audit } from '../audit'
import { live } from '../../domain/time'

export type NewJob = Omit<Job, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>

/** Stages for a job: model config, else type config, else all active templates. */
export async function resolveStageTemplates(db: RotempoDB, jobTypeId: string, modelId?: string): Promise<StageTemplate[]> {
  const templates = live(await db.stageTemplates.orderBy('order').toArray())
  const byId = new Map(templates.map((t) => [t.id, t]))
  const configs = live(await db.stageConfigs.where('jobTypeId').equals(jobTypeId).toArray())
  const pick = (m?: string) => configs.filter((c) => (c.modelId ?? undefined) === m)
  const chosen = (modelId && pick(modelId).length ? pick(modelId) : pick(undefined))
  if (!chosen.length) return templates.filter((t) => t.active)
  return chosen
    .filter((c) => c.active)
    .sort((a, b) => a.order - b.order)
    .map((c) => byId.get(c.stageTemplateId))
    .filter((t): t is StageTemplate => !!t && !t.deletedAt)
}

export const createJobRepo = (db: RotempoDB) => ({
  async create(data: NewJob, items: Array<Pick<JobItem, 'serialNumber' | 'position'>> = []): Promise<Job> {
    const t = now()
    const job: Job = { ...data, id: newId(), createdAt: t, updatedAt: t }
    await db.transaction('rw', [db.jobs, db.jobStages, db.jobItems, db.stageTemplates, db.stageConfigs, db.auditLog], async () => {
      await db.jobs.add(job)
      if (job.timingMode === 'stages') {
        const templates = await resolveStageTemplates(db, job.jobTypeId, job.modelId)
        await db.jobStages.bulkAdd(templates.map((tpl, i): JobStage => ({
          id: newId(), createdAt: t, updatedAt: t, jobId: job.id, stageTemplateId: tpl.id, order: i, status: 'pending', excludeFromStats: false,
        })))
      }
      // createdAt +i keeps the pieces in the order they were typed (they are listed by createdAt).
      if (items.length) await db.jobItems.bulkAdd(items.map((it, i) => ({ ...it, id: newId(), createdAt: t + i, updatedAt: t, jobId: job.id })))
      await audit(db, 'job', job.id, 'create', undefined, job)
    })
    return job
  },

  async update(id: string, patch: Partial<Job>): Promise<Job> {
    return db.transaction('rw', [db.jobs, db.auditLog], async () => {
      const before = await db.jobs.get(id)
      if (!before) throw new Error('job-not-found')
      const after: Job = { ...before, ...patch, id, updatedAt: now() }
      await db.jobs.put(after)
      await audit(db, 'job', id, 'update', before, after)
      return after
    })
  },

  async remove(id: string): Promise<void> {
    await db.transaction('rw', [db.jobs, db.auditLog, db.timeEntries], async () => {
      const before = await db.jobs.get(id)
      if (!before) return
      const t = now()
      await db.jobs.put({ ...before, deletedAt: t, updatedAt: t })
      // Its time goes with it: the sessions are marked deleted (closed if still open) so they
      // leave the timesheet, averages and reports. Nothing is erased from the device.
      for (const e of await db.timeEntries.where('jobId').equals(id).toArray()) {
        if (!e.deletedAt) await db.timeEntries.put({ ...e, endAt: e.endAt ?? t, deletedAt: t, updatedAt: t })
      }
      await audit(db, 'job', id, 'delete', before)
    })
  },

  /** Trash: deleted jobs, newest deletion first. */
  deleted: async () => (await db.jobs.toArray()).filter((j) => j.deletedAt).sort((a, b) => b.deletedAt! - a.deletedAt!),

  /**
   * Takes a job out of the trash with the sessions that were deleted with it (same deletion
   * time). Sessions deleted one by one before stay deleted. Sessions that were open when the
   * job was deleted stay closed at that moment: nobody is punched in again by a restore.
   */
  async restore(id: string): Promise<void> {
    await db.transaction('rw', [db.jobs, db.auditLog, db.timeEntries], async () => {
      const before = await db.jobs.get(id)
      if (!before?.deletedAt) return
      const t = now()
      const after: Job = { ...before, updatedAt: t }
      delete after.deletedAt
      await db.jobs.put(after)
      for (const e of await db.timeEntries.where('jobId').equals(id).toArray()) {
        if (e.deletedAt === before.deletedAt) {
          const back: TimeEntry = { ...e, updatedAt: t }
          delete back.deletedAt
          await db.timeEntries.put(back)
        }
      }
      await audit(db, 'job', id, 'restore', before, after)
    })
  },

  /** Erases a job in the trash for good, with everything that belongs to it (photos too). */
  async purge(id: string): Promise<void> {
    const tables = [db.jobs, db.jobItems, db.jobStages, db.timeEntries, db.timerEvents, db.itemSheets, db.laserMarks,
      db.photos, db.checklistResults, db.parts, db.approvals, db.torqueMeasurements, db.measures, db.auditLog]
    await db.transaction('rw', tables, async () => {
      const before = await db.jobs.get(id)
      if (!before?.deletedAt) return
      // Its change history goes too: the entries hold copies of the job and its sessions.
      const owned = new Set([id])
      for (const table of [db.jobItems, db.jobStages, db.timeEntries, db.itemSheets, db.laserMarks, db.photos, db.parts, db.approvals, db.torqueMeasurements, db.measures]) {
        for (const k of await (table as unknown as Table<{ id: string }, string>).where('jobId').equals(id).primaryKeys()) owned.add(k)
      }
      await db.auditLog.filter((a) => owned.has(a.entityId) || (a.after as { jobId?: string } | undefined)?.jobId === id || (a.before as { jobId?: string } | undefined)?.jobId === id).delete()
      for (const table of [db.jobItems, db.jobStages, db.timeEntries, db.timerEvents, db.itemSheets, db.laserMarks, db.photos, db.checklistResults, db.parts, db.approvals, db.torqueMeasurements, db.measures]) {
        await (table as unknown as Table<{ id: string }, string>).where('jobId').equals(id).delete()
      }
      await db.jobs.delete(id)
      await audit(db, 'job', id, 'purge')
    })
  },

  get: (id: string) => db.jobs.get(id),
  list: async () => live(await db.jobs.orderBy('updatedAt').reverse().toArray()),
  stages: async (jobId: string) => live(await db.jobStages.where('jobId').equals(jobId).sortBy('order')),
  items: async (jobId: string) => live(await db.jobItems.where('jobId').equals(jobId).toArray()).sort((a, b) => a.createdAt - b.createdAt),
  entries: async (jobId: string) => live(await db.timeEntries.where('jobId').equals(jobId).sortBy('startAt')),

  async updateStage(id: string, patch: Partial<JobStage>) {
    await db.transaction('rw', [db.jobStages, db.auditLog], async () => {
      const before = await db.jobStages.get(id)
      if (!before) return
      const after = { ...before, ...patch, id, updatedAt: now() }
      await db.jobStages.put(after)
      await audit(db, 'jobStage', id, 'update', before, after)
    })
  },

  async saveItems(jobId: string, items: JobItem[]) {
    const t = now()
    await db.transaction('rw', [db.jobItems], async () => {
      const existing = await db.jobItems.where('jobId').equals(jobId).toArray()
      const keep = new Set(items.map((i) => i.id))
      for (const e of existing) if (!keep.has(e.id) && !e.deletedAt) await db.jobItems.put({ ...e, deletedAt: t, updatedAt: t })
      for (const i of items) await db.jobItems.put({ ...i, jobId, updatedAt: t })
    })
  },
})

export type JobRepository = ReturnType<typeof createJobRepo>

/**
 * A session edited or deleted by hand must not come back with the board's Undo, which
 * restores the state saved before the last punch: drop recent punch actions that touched it.
 */
async function forgetUndo(db: RotempoDB, entryId: string) {
  // Undo only ever reverts the latest action, so the last few are enough.
  const recent = await db.timerEvents.orderBy('at').reverse().limit(20).toArray()
  for (const ev of recent) {
    const changes = (ev.payload as { changes?: Array<{ id: string }> } | undefined)?.changes ?? []
    if (changes.some((c) => c.id === entryId)) await db.timerEvents.delete(ev.id)
  }
}

/** Manual session capture & correction (retroactive time, forgotten clock-outs). */
export const createEntryRepo = (db: RotempoDB) => ({
  async add(data: Omit<TimeEntry, 'id' | 'createdAt' | 'updatedAt' | 'source'>): Promise<TimeEntry> {
    if (data.endAt !== undefined && data.endAt <= data.startAt) throw new Error('end-before-start')
    const t = now()
    const e: TimeEntry = { ...data, source: 'manual', id: newId(), createdAt: t, updatedAt: t }
    await db.transaction('rw', [db.timeEntries, db.people, db.auditLog], async () => {
      const shift = data.personId && (await db.people.get(data.personId))?.shift
      if (shift) e.shift = shift
      await db.timeEntries.add(e)
      await audit(db, 'timeEntry', e.id, 'create', undefined, e)
    })
    return e
  },
  async update(id: string, patch: Partial<TimeEntry>) {
    await db.transaction('rw', [db.timeEntries, db.people, db.auditLog, db.timerEvents], async () => {
      const before = await db.timeEntries.get(id)
      if (!before) return
      const after = { ...before, ...patch, id, updatedAt: now() }
      // Given to someone else: counted with that person's shift.
      if (after.personId !== before.personId) after.shift = after.personId ? (await db.people.get(after.personId))?.shift : undefined
      if (after.endAt !== undefined && after.endAt <= after.startAt) throw new Error('end-before-start')
      // A person can only be punched in one place at a time.
      if (after.kind === 'work' && after.endAt === undefined && after.personId) {
        const other = await db.timeEntries.filter((e) => e.id !== id && !e.deletedAt && e.kind === 'work' && e.endAt === undefined && e.personId === after.personId).first()
        if (other) throw new Error('already-open')
      }
      await forgetUndo(db, id)
      await db.timeEntries.put(after)
      await audit(db, 'timeEntry', id, 'update', before, after)
    })
  },
  async remove(id: string) {
    await db.transaction('rw', [db.timeEntries, db.auditLog, db.timerEvents], async () => {
      const before = await db.timeEntries.get(id)
      if (!before) return
      await forgetUndo(db, id)
      const t = now()
      await db.timeEntries.put({ ...before, deletedAt: t, updatedAt: t, endAt: before.endAt ?? t })
      await audit(db, 'timeEntry', id, 'delete', before)
    })
  },
  all: async () => live(await db.timeEntries.toArray()),
  between: async (from: number, to: number) =>
    live(await db.timeEntries.where('startAt').below(to).toArray()).filter((e) => (e.endAt ?? Date.now()) > from),
})
