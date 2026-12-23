import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import { isComplete } from '../../data/punchService'
import type { Job, JobStage, TimeEntry } from '../../domain/types'
import { orderCards } from '../../domain/orderCards'
import { shiftDayStart } from '../../domain/schedule'
import { useSettings } from '../../stores/settingsStore'

export interface ControlData {
  /** Open jobs, newest first (a stable order, so swiping does not jump around). */
  jobs: Job[]
  stages: Map<string, JobStage[]>
  /** The owner's open work session, if punched in. */
  mine?: TimeEntry
  /** Open waiting sessions, by job. */
  waiting: Map<string, TimeEntry>
  /** The owner's work sessions that touch today, for "today on this job". */
  today: TimeEntry[]
  /** The stage the owner worked on last, by job: with several started, the one to go on with. */
  last: Map<string, string>
}

/** What the quick control shows on a technician's phone: only the phone's owner. */
export function useControlData(ownerId?: string): ControlData | null | undefined {
  const schedule = useSettings((s) => s.settings.workSchedule)
  return useLiveQuery(async (): Promise<ControlData | null> => {
    if (!ownerId) return null
    const jobs = (await db.jobs.toArray())
      .filter((j) => !j.deletedAt && j.status !== 'done' && j.status !== 'shipped')
      .sort((a, b) => b.createdAt - a.createdAt)
    const stages = new Map<string, JobStage[]>()
    for (const j of jobs) stages.set(j.id, (await db.jobStages.where('jobId').equals(j.id).sortBy('order')).filter((s) => !s.deletedAt))
    const open = await repos.punch.openEntries()
    const from = shiftDayStart(Date.now(), schedule)
    const work = (await db.timeEntries.where('personId').equals(ownerId).toArray())
      .filter((e) => !e.deletedAt && e.kind === 'work')
      .sort((a, b) => a.startAt - b.startAt)
    const today = work.filter((e) => (e.endAt ?? Date.now()) > from)
    return {
      jobs,
      stages,
      mine: open.find((e) => e.kind === 'work' && e.personId === ownerId),
      waiting: new Map(open.filter((e) => e.kind === 'pause').map((e) => [e.jobId, e])),
      today,
      last: new Map(work.flatMap((e) => (e.jobStageId ? [[e.jobId, e.jobStageId] as const] : []))),
    }
  }, [ownerId, schedule])
}

const KEY = 'rotempo.controlJob'

/** The control opens on this job. */
export const selectControlJob = (id: string) => localStorage.setItem(KEY, id)

/**
 * The job shown on the control, remembered on this phone. Punching in on another one moves to it.
 * `keep` (Quick control, 1.52): it opens on the job touched in the list, even while they work on another.
 */
export function useSelectedJob(data: Pick<ControlData, 'jobs' | 'mine'> | null | undefined, keep = false): [Job | undefined, (id: string) => void] {
  const [sel, setSel] = useState(() => localStorage.getItem(KEY) ?? '')
  const pick = (id: string) => { setSel(id); selectControlJob(id) }
  const loaded = !!data
  const mineJob = data?.mine?.jobId
  const arrived = useRef(false)
  useEffect(() => {
    if (!loaded) return
    const first = !arrived.current
    arrived.current = true
    if (mineJob && !(keep && first)) pick(mineJob)
  }, [loaded, mineJob, keep])
  const job = data?.jobs.find((j) => j.id === sel) ?? data?.jobs.find((j) => j.id === mineJob) ?? orderCards(data?.jobs ?? [])[0]?.[0]
  return [job, pick]
}

/** Whether a job is timed stage by stage (otherwise as a whole). */
export const byStages = (job: Job, stages: JobStage[]) => job.timingMode === 'stages' && stages.length > 0

/** The stage the control works on: the one the owner is on, else the started one they were on last, else the job's current one. */
export function currentStage(job: Job, stages: JobStage[], mine?: TimeEntry, last?: string): JobStage | undefined {
  if (!byStages(job, stages)) return undefined
  const on = mine?.jobId === job.id && mine.jobStageId ? stages.find((s) => s.id === mine.jobStageId) : undefined
  return on ?? stages.find((s) => s.id === last && s.status === 'active') ?? stages.find((s) => s.status === 'active') ?? stages.find((s) => s.status === 'pending')
}

/** The next stage still to do after `stage` (or any other one left). */
export function nextStage(stages: JobStage[], stage: JobStage): JobStage | undefined {
  const i = stages.findIndex((s) => s.id === stage.id)
  return stages.slice(i + 1).find((s) => !isComplete(s)) ?? stages.find((s) => s.id !== stage.id && !isComplete(s))
}
