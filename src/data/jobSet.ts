import type { RotempoDB } from './db'
import { audit } from './audit'
import { buildJobShare, importJobShare, type JobImportResult } from './jobShare'
import { createJobRepo } from './repositories/jobRepo'
import { orderKey } from '../domain/workOrder'
import type { Job } from '../domain/types'

/**
 * Jobs written down together (1.43, Joker): 4 grippers and 4 heads of one order are one job each, with their own stages
 * and time, so each counts in the average of its own model. `Job.setId` ties them, because the work order may not be
 * known yet: whoever writes it on one of them later writes it on all.
 */

/** The other jobs of its set that follow its order number: those that have the same one now (or none, like it). */
export async function orderFollowers(db: RotempoDB, job: Pick<Job, 'id' | 'setId' | 'orderNumber'>): Promise<Job[]> {
  if (!job.setId) return []
  return (await db.jobs.toArray()).filter((j) => !j.deletedAt && j.id !== job.id && j.setId === job.setId && orderKey(j.orderNumber) === orderKey(job.orderNumber))
}

/** Writes the work order on a job and on those that were created with it. undefined = not known (yet). */
export async function setJobOrder(db: RotempoDB, jobId: string, orderNumber: string | undefined): Promise<void> {
  await db.transaction('rw', [db.jobs, db.auditLog], async () => {
    const job = await db.jobs.get(jobId)
    if (!job || job.orderNumber === orderNumber) return
    const t = Date.now()
    for (const before of [job, ...(await orderFollowers(db, job))]) {
      const after: Job = { ...before, orderNumber, updatedAt: t }
      if (orderNumber === undefined) delete after.orderNumber
      await db.jobs.put(after)
      await audit(db, 'job', before.id, 'update', before, after)
    }
  })
}

/**
 * Gives each of these jobs its own work order (1.47): one order that turned out to be two or more. Unlike setJobOrder,
 * nothing else follows; the jobs keep everything else, and the ones left with the same number stay on one card.
 */
export async function setJobOrders(db: RotempoDB, orders: ReadonlyMap<string, string | undefined>): Promise<void> {
  await db.transaction('rw', [db.jobs, db.auditLog], async () => {
    const t = Date.now()
    for (const [id, orderNumber] of orders) {
      const before = await db.jobs.get(id)
      if (!before || before.deletedAt || before.orderNumber === orderNumber) continue
      const after: Job = { ...before, orderNumber, updatedAt: t }
      if (orderNumber === undefined) delete after.orderNumber
      await db.jobs.put(after)
      await audit(db, 'job', id, 'update', before, after)
    }
  })
}

/** Other jobs here with the same order, type and model: usually one job that two technicians wrote down before the order was known. */
export async function sameWork(db: RotempoDB, job: Job): Promise<Job[]> {
  const key = orderKey(job.orderNumber)
  if (!key) return []
  return (await db.jobs.toArray()).filter((j) => !j.deletedAt && j.id !== job.id && orderKey(j.orderNumber) === key && j.jobTypeId === job.jobTypeId && (j.modelId ?? '') === (job.modelId ?? ''))
}

/**
 * Joins job `from` into job `into`, both on this device, as if `from` had arrived in a file. `from` goes to the trash,
 * and the phones it came from are remembered, so what they send later lands on the joined job.
 */
export async function joinJobs(db: RotempoDB, from: string, into: string): Promise<JobImportResult> {
  const source = await db.jobs.get(from)
  if (!source || from === into) throw new Error('job-not-found')
  const payload = await buildJobShare(db, from)
  const running = (await db.timeEntries.where('jobId').equals(from).toArray()).filter((e) => !e.deletedAt && e.endAt === undefined)
  const repo = createJobRepo(db)
  // First to the trash: its own sessions must not count as overlapping with themselves.
  await repo.remove(from)
  let result: JobImportResult
  try {
    result = await importJobShare(db, payload, into)
  } catch (e) {
    await repo.restore(from)
    throw e
  }
  const now = (await db.jobs.get(into))!
  const old = source.sources?.[from], fresh = now.sources?.[from]
  await db.jobs.update(into, {
    mergedFrom: [...new Set([...(now.mergedFrom ?? []), ...(source.mergedFrom ?? [])])].filter((id) => id !== into),
    sources: { ...source.sources, ...now.sources, ...(fresh ? { [from]: { ...fresh, ...(old?.who ? { who: old.who } : {}), ...(old?.personId ? { personId: old.personId } : {}), ...(old?.team ? { team: old.team } : {}), ...(old?.help ? { help: old.help } : {}) } } : {}) },
  })
  // Whoever is punched in on it right now stays in: a file closes open sessions, joining here does not.
  for (const e of running) {
    const copy = (await db.timeEntries.where('jobId').equals(into).toArray()).find((x) => !x.deletedAt && x.startAt === e.startAt && x.kind === e.kind && x.personId === e.personId)
    if (copy) await db.timeEntries.where('id').equals(copy.id).modify((x) => { delete x.endAt })
  }
  return result
}
