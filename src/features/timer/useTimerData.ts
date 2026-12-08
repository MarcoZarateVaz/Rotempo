import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'

/** Live view of the active timer, open jobs and the last undoable action. */
export function useTimerData() {
  return useLiveQuery(async () => {
    const active = await repos.timer.active()
    const jobs = (await db.jobs.toArray()).filter((j) => !j.deletedAt && j.status !== 'done' && j.status !== 'shipped')
      .sort((a, b) => b.updatedAt - a.updatedAt)
    const entries = active ? await db.timeEntries.where('jobId').equals(active.job.id).toArray() : []
    const stages = active ? (await db.jobStages.where('jobId').equals(active.job.id).sortBy('order')).filter((s) => !s.deletedAt) : []
    const undo = await repos.timer.lastUndoable()
    return { active, jobs, entries, stages, undo }
  }, [])
}
