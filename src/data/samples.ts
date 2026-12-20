import { RotempoDB } from './db'
import { loadDemoData } from './demo'
import type { Job } from '../domain/types'

/**
 * Five fictitious jobs to try the PDF report and its Share button without touching the
 * user's data: they live in a separate database on the device ("rotempo-samples"),
 * filled with the demo records and rebuilt once per session so dates stay current.
 */
export const SAMPLES_DB_NAME = __APP_CHANNEL__ === 'beta' ? 'rotempo-beta-samples' : 'rotempo-samples'

let ready: Promise<{ db: RotempoDB; jobs: Job[] }> | null = null

export function loadSamples(): Promise<{ db: RotempoDB; jobs: Job[] }> {
  ready ??= (async () => {
    const db = new RotempoDB(SAMPLES_DB_NAME)
    await loadDemoData(db)
    return { db, jobs: await pickSamples(db) }
  })().catch((e: unknown) => {
    ready = null
    throw e
  })
  return ready
}

/** Three finished jobs (with a piece sheet, a parts error and a rework) and two open ones. */
export async function pickSamples(db: RotempoDB): Promise<Job[]> {
  const all = (await db.jobs.toArray()).sort((a, b) => a.receivedAt - b.receivedAt)
  const done = all.filter((j) => j.status === 'done')
  const picks = [done[0], done[1], done.find((j) => j.isRework), all.find((j) => j.status === 'in_progress'), all.find((j) => j.status === 'waiting_parts')]
  const out: Job[] = []
  for (const j of [...picks, ...done]) if (j && !out.includes(j) && out.length < 5) out.push(j)
  return out
}
