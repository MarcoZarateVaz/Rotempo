import type { RotempoDB } from './db'

/**
 * Up to 1.34 the job form let the "Received" field be cleared, which saved receivedAt as NaN: the Jobs list
 * then showed "Invalid Date", the job sorted at random and its date filters failed. Such a job gets the
 * start of its first session, or the moment it was created. Runs when the app opens and after importing a
 * job; a job with a valid date is left alone, so it does nothing the second time.
 */
export async function repairJobDates(db: RotempoDB): Promise<number> {
  const broken = (await db.jobs.toArray()).filter((j) => !Number.isFinite(j.receivedAt))
  for (const job of broken) {
    const starts = (await db.timeEntries.where('jobId').equals(job.id).toArray()).map((e) => e.startAt).filter(Number.isFinite)
    const fallback = [job.createdAt, job.updatedAt, Date.now()].find(Number.isFinite)!
    await db.jobs.update(job.id, { receivedAt: starts.length ? Math.min(...starts) : fallback })
  }
  return broken.length
}
