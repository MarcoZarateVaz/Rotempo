import { create } from 'zustand'
import { useSettings } from '../stores/settingsStore'
import { DB_NAME, db } from './db'
import { NewerFileError } from './backup'
import { buildJobShare, importJobShare, jobShareBytes, nameDoubts, readJobShare, type JobImportResult, type JobSharePayload } from './jobShare'
import { changedAt, isFinished, markSent, unsentIds } from './sendState'

/**
 * Automatic sync (1.64), off unless it is turned on in Settings: the same files of "Send to the lead", through the
 * server that serves the app (server/rotempo-server.mjs). A technician's phone leaves its finished jobs there, and the
 * lead's takes them and joins them as "Import" does. Nothing else leaves the phone.
 */

/** refused: the code is no longer good. newer: made with a newer app. failed: a job could not be sent or added. */
export type SyncProblem = 'refused' | 'newer' | 'failed'
export interface Held { key: string; at: number; payload: JobSharePayload }
export interface Arrived { name: string; payload: JobSharePayload; result: JobImportResult }

const ARRIVED = `${DB_NAME}.syncArrived`
const readArrived = (): Arrived[] => { try { return JSON.parse(localStorage.getItem(ARRIVED) ?? '[]') as Arrived[] } catch { return [] } }
const keepArrived = (a: Arrived[]) => { try { localStorage.setItem(ARRIVED, JSON.stringify(a)) } catch { /* storage full: shown until the app is closed */ } }

interface SyncState {
  busy: boolean
  /** Last time the server answered, since the app was opened. */
  lastAt?: number
  offline: boolean
  problem?: SyncProblem
  /** Someone in them has the name of a person here with another phone: only the lead knows if it is the same one. */
  held: Held[]
  /** Added by themselves and not looked at yet, with what to check (repeated hours, differences…). */
  arrived: Arrived[]
  seen(): void
}
export const useSync = create<SyncState>((set) => ({
  busy: false, offline: false, held: [], arrived: readArrived(),
  seen() { keepArrived([]); set({ arrived: [] }) },
}))

class Refused extends Error {}
const call = async (path: string, init: RequestInit = {}, timeout = 20_000) => {
  const code = useSettings.getState().settings.syncCode
  const res = await fetch(`./api/${path}`, { ...init, cache: 'no-store', signal: AbortSignal.timeout(timeout), headers: code ? { authorization: `Bearer ${code}` } : {} })
  if (res.status === 401 || res.status === 403) throw new Refused()
  return res
}
/** Photos over a slow connection. */
const FILE_TIMEOUT = 10 * 60_000

/** What this address answers to a code (or to none): no Rotempo server here, a code it doesn't know, or whose it is. */
export async function askServer(code?: string): Promise<'none' | 'unknown' | { name: string; role: 'tech' | 'lead' }> {
  try {
    const res = await fetch('./api/me', { cache: 'no-store', signal: AbortSignal.timeout(20_000), headers: code ? { authorization: `Bearer ${code}` } : {} })
    const me = (await res.json()) as { app?: string; name: string; role: 'tech' | 'lead' }
    return me.app !== 'rotempo' ? 'none' : res.ok ? me : 'unknown'
  } catch { return 'none' }
}

export async function markReceived(key: string, at: number) {
  await useSettings.getState().update({ syncReceived: { ...useSettings.getState().settings.syncReceived, [key]: at } })
  useSync.setState((s) => ({ held: s.held.filter((h) => h.key !== key) }))
}

/** A job just finished waits a moment, for a second thought (undo). */
const QUIET_MS = 15_000

async function sendFinished(): Promise<SyncProblem | undefined> {
  const { ownerPersonId, workSchedule: shift } = useSettings.getState().settings
  const owner = await db.people.get(ownerPersonId ?? '')
  if (!owner || owner.deletedAt) return
  let problem: SyncProblem | undefined
  for (const id of unsentIds()) {
    const job = await db.jobs.get(id)
    if (!job || job.deletedAt || !isFinished(job) || Date.now() - changedAt(id) < QUIET_MS) continue
    // Still punched in on it: it goes when they leave.
    if ((await db.timeEntries.where('jobId').equals(id).toArray()).some((e) => !e.deletedAt && e.kind === 'work' && e.endAt === undefined)) continue
    const at = Date.now()
    let body: Awaited<ReturnType<typeof jobShareBytes>>
    try {
      body = await jobShareBytes(await buildJobShare(db, id, owner.name, { id: owner.id, shift }))
    } catch (e) {
      // One job that can't be read (a damaged photo) doesn't hold back the others.
      console.error(e)
      problem = 'failed'
      continue
    }
    const res = await call(`jobs/${id}`, { method: 'PUT', body }, FILE_TIMEOUT)
    // Its own answer, not the page of some WiFi login in between: only then is it sent.
    if (res.ok && ((await res.json()) as { app?: string }).app === 'rotempo') markSent(id, at)
    else problem = 'failed'
    useSync.setState({ lastAt: Date.now() })
  }
  return problem
}

/** Files that could not be added, not downloaded again until the app is reopened or the person asks. */
const failed = new Map<string, { at: number; problem: SyncProblem }>()

async function receive(): Promise<SyncProblem | undefined> {
  const res = await call('jobs')
  if (!res.ok) return 'failed'
  let problem: SyncProblem | undefined
  for (const { key, at } of (await res.json()) as Array<{ key: string; at: number }>) {
    if (useSettings.getState().settings.syncReceived?.[key] === at || useSync.getState().held.some((h) => h.key === key && h.at === at)) continue
    const before = failed.get(key)
    if (before?.at === at) { problem = before.problem; continue }
    const file = await call(`jobs/${key}`, {}, FILE_TIMEOUT)
    if (!file.ok) { problem = 'failed'; continue }
    const bytes = new Uint8Array(await file.arrayBuffer())
    try {
      const payload = await readJobShare(bytes)
      if ((await nameDoubts(db, [payload])).length) {
        useSync.setState((s) => ({ held: [...s.held.filter((h) => h.key !== key), { key, at, payload }] }))
        continue
      }
      const result = await importJobShare(db, payload)
      await markReceived(key, at)
      // Only what the summary shows: no photos or sessions.
      const bare = { ...payload, tables: {}, catalogs: Object.fromEntries(Object.entries(payload.catalogs).map(([k, rows]) => [k, rows.map(({ id, name, builtinKey }) => ({ id, name, builtinKey }))])) } as unknown as JobSharePayload
      const arrived = [...useSync.getState().arrived, { name: key, payload: bare, result }]
      keepArrived(arrived)
      useSync.setState({ arrived })
    } catch (e) {
      console.error(e)
      problem = e instanceof NewerFileError ? 'newer' : 'failed'
      failed.set(key, { at, problem })
    }
  }
  return problem
}

/** Sends or receives what is pending. `ask`: also looks whether the server is there, and tries again what failed. */
export async function syncNow({ ask = false } = {}): Promise<void> {
  // One at a time, also with the app open in two windows.
  await navigator.locks.request(`${DB_NAME}.sync`, { ifAvailable: true }, async (lock) => {
    const { syncOn, deviceRole } = useSettings.getState().settings
    if (!lock || !syncOn) return
    useSync.setState({ busy: true })
    if (ask) failed.clear()
    try {
      if (ask) { if (((await (await call('me')).json()) as { app?: string }).app !== 'rotempo') throw new Error('no server') }
      const problem = deviceRole === 'tech' ? await sendFinished() : await receive()
      useSync.setState((s) => ({ offline: false, problem, lastAt: ask || deviceRole !== 'tech' ? Date.now() : s.lastAt }))
    } catch (e) {
      // No connection is nothing to worry about: what is pending waits for the next time.
      if (e instanceof Refused) useSync.setState({ offline: false, problem: 'refused' })
      else useSync.setState({ offline: true })
    } finally { useSync.setState({ busy: false }) }
  })
}
