import Dexie from 'dexie'
import { useSyncExternalStore } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type RotempoDB } from './db'
import type { Job } from '../domain/types'

/**
 * "Not sent to the lead yet" (1.40, Joker): on a technician's phone, which jobs changed after the last
 * "Send to the lead". Kept on this device only (localStorage): when each job last changed here, and when it
 * was last sent. Changes are seen through database hooks, so every screen that saves anything counts.
 *
 * Since 1.42 (Joker) a job is sent once, when the technician finishes it: only finished jobs are pending, and they
 * stay with the open ones until they are sent.
 */
export const isFinished = (j: Pick<Job, 'status'>) => j.status === 'done' || j.status === 'shipped'
const CHANGED = 'rotempo.jobChanged'
const SENT = 'rotempo.jobSent'
type Times = Record<string, number>

const read = (k: string): Times => {
  try { return JSON.parse(localStorage.getItem(k) ?? '{}') as Times } catch { return {} }
}
const write = (k: string, v: Times) => {
  try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* storage full or private mode: no reminder */ }
}

const listeners = new Set<() => void>()
let version = 0
let cache: { version: number; ids: Set<string> } = { version: -1, ids: new Set() }
const emit = () => { version++; listeners.forEach((l) => l()) }

/** Changes not written down yet: restoring a backup marks thousands of rows in one go, and each write is the whole list. */
let pending: Times = {}
function save() {
  if (!Object.keys(pending).length) return
  write(CHANGED, { ...read(CHANGED), ...pending })
  pending = {}
}
const readChanged = () => { save(); return read(CHANGED) }

let waiting = false
export function markChanged(jobId: unknown, at = Date.now()) {
  if (typeof jobId !== 'string' || !jobId) return
  pending[jobId] = at
  version++
  if (waiting) return
  waiting = true
  queueMicrotask(() => { waiting = false; save(); emit() })
}

/** Called when the file is shared or saved. `at` is when the file was made: later changes stay pending. */
export function markSent(jobId: string, at: number) {
  const all = read(SENT)
  all[jobId] = at
  write(SENT, all)
  emit()
}

/** When this job last changed here. */
export const changedAt = (jobId: string): number => readChanged()[jobId] ?? 0

/** Whether the lead was ever given this job. */
export const wasSent = (jobId: string): boolean => Object.hasOwn(read(SENT), jobId)

export function unsentIds(): Set<string> {
  if (cache.version === version) return cache.ids
  const changed = readChanged(), sent = read(SENT)
  const ids = new Set(Object.entries(changed).filter(([id, t]) => t > (sent[id] ?? 0)).map(([id]) => id))
  cache = { version, ids }
  return ids
}

export function useUnsent(): Set<string> {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, unsentIds)
}

/** Finished jobs the lead does not have yet (or not as they are now), the first finished first. */
export function useToSend(tech: boolean): Job[] {
  const ids = useUnsent()
  return useLiveQuery(async () => (tech ? (await db.jobs.bulkGet([...ids])).filter((j): j is Job => !!j && !j.deletedAt && isFinished(j)).sort((a, b) => (a.closedAt ?? 0) - (b.closedAt ?? 0)) : []), [ids, tech]) ?? NONE
}
const NONE: Job[] = []

const JOB_TABLES = ['jobItems', 'jobStages', 'timeEntries', 'photos', 'parts', 'torqueMeasurements', 'checklistResults', 'itemSheets', 'laserMarks', 'approvals', 'measures'] as const

/** Watches every write to a job or its rows. Installed once by the app (not in tests). */
export function trackJobChanges(db: RotempoDB) {
  // An app update rearranging what is stored is not a change of the job: nothing to send again.
  const mark = (jobId: unknown) => { if (Dexie.currentTransaction?.idbtrans?.mode !== 'versionchange') markChanged(jobId) }
  db.jobs.hook('creating', (pk) => { mark(pk) })
  db.jobs.hook('updating', (_m, pk) => { mark(pk) })
  for (const name of JOB_TABLES) {
    const table = db.table(name)
    table.hook('creating', (_pk, obj: { jobId?: string }) => { mark(obj?.jobId) })
    table.hook('updating', (mods: { jobId?: string }, _pk, obj: { jobId?: string }) => { mark(mods?.jobId ?? obj?.jobId) })
    table.hook('deleting', (_pk, obj: { jobId?: string }) => { mark(obj?.jobId) })
  }
}
