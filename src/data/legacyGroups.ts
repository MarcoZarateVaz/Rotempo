import type { RotempoDB } from './db'
import { createJobRepo } from './repositories/jobRepo'
import type { Job } from '../domain/types'

/**
 * Versions 1.28-1.32 let one job hold several models (e.g. 13 spindles and 13 heads). 1.33 took that out
 * because the averages are per type and model, and Joker prefers two jobs with the same work order.
 * A job saved that way is split here: the first model stays in the job (with its sessions, photos…),
 * every other model becomes its own job with the same order, customer, dates and status, and takes
 * its torque readings along. Nothing is deleted. Runs when the app opens and after importing a job;
 * a job without other models is left alone, so it does nothing the second time.
 */
export async function splitLegacyGroups(db: RotempoDB): Promise<number> {
  const jobs = (await db.jobs.toArray()).filter((j) => j.extraGroups?.length)
  if (!jobs.length) return 0
  const repo = createJobRepo(db)
  let made = 0
  for (const job of jobs) {
    await db.transaction('rw', [db.jobs, db.jobStages, db.jobItems, db.stageTemplates, db.stageConfigs, db.auditLog, db.torqueMeasurements], async () => {
      const fresh = await db.jobs.get(job.id)
      if (!fresh?.extraGroups?.length) return
      const rows = await db.torqueMeasurements.where('jobId').equals(job.id).toArray()
      for (const g of fresh.extraGroups) {
        const { id: _id, createdAt: _c, updatedAt: _u, extraGroups: _e, ...rest } = fresh
        const data: Omit<Job, 'id' | 'createdAt' | 'updatedAt'> = { ...rest, jobTypeId: g.jobTypeId, modelId: g.modelId, quantity: Math.max(1, g.quantity || 1) }
        if (!data.modelId) delete data.modelId
        const created = await repo.create(data)
        made++
        for (const r of rows.filter((x) => x.groupId === g.id)) {
          const { groupId: _g, ...moved } = r
          await db.torqueMeasurements.put({ ...moved, jobId: created.id })
        }
      }
      // The first model stays; its rows lose the group mark.
      for (const r of rows.filter((x) => x.groupId && !fresh.extraGroups!.some((g) => g.id === x.groupId))) {
        const { groupId: _g, ...kept } = r
        await db.torqueMeasurements.put(kept)
      }
      const { extraGroups: _e, ...plain } = fresh
      await db.jobs.put(plain)
    })
  }
  return made
}
