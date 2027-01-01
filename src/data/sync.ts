import { create } from 'zustand'
import { useSettings } from '../stores/settingsStore'
import type { Job } from '../domain/types'
import { DB_NAME, db } from './db'
import { NewerFileError } from './backup'
import { renameOwner } from './device'
import { buildJobShare, importJobShare, jobShareBytes, nameDoubts, readJobShare, type JobImportResult, type JobSharePayload } from './jobShare'
import { changedAt, isFinished, markSent, unsentIds, wasSent } from './sendState'

/**
 * Automatic sync (1.64), off unless it is turned on in Settings: the same files of "Send to the lead", through the
 * server that serves the app (server/rotempo-server.mjs). A technician's phone leaves its jobs there every time one
 * changes, open or finished (1.65, Joker), and the lead's takes them and joins them as "Import" does.
 */

/** refused: the code is no longer good. newer: made with a newer app. failed: a job could not be sent or added. */
export type SyncProblem = 'refused' | 'newer' | 'failed'
export interface Held { key: string; at: number; payload: JobSharePayload; /** On the manager's: the team that sent it. */ team?: string }
export interface Arrived { name: string; payload: JobSharePayload; result: JobImportResult }

const ARRIVED = `${DB_NAME}.syncArrived`
const LAST = `${DB_NAME}.syncLast`
const ME = `${DB_NAME}.syncMe`
interface Me { /** What the server calls this phone (1.66). */ phone?: string; /** Its team there, when the shop has more than one (1.65). */ team?: string; /** The manager's code: it gets what every team sends. */ allTeams?: boolean; /** Who leads it (1.67). */ leads?: string[]; /** On a lead's: their technicians. */ techs?: string[]; /** Every team of the shop; the manager also gets who is in each. '' = those without one. */ teams?: Array<{ name: string; leads: string[]; techs?: string[] }> }
/** Also without a connection: the last thing the server said. */
const readMe = (): Me => { try { return JSON.parse(localStorage.getItem(ME) ?? '{}') as Me } catch { return {} } }
const readArrived = (): Arrived[] => { try { return JSON.parse(localStorage.getItem(ARRIVED) ?? '[]') as Arrived[] } catch { return [] } }
const readLast = () => { try { return Number(localStorage.getItem(LAST)) || undefined } catch { return undefined } }
const keepArrived = (a: Arrived[]) => { try { localStorage.setItem(ARRIVED, JSON.stringify(a)) } catch { /* storage full: shown until the app is closed */ } }

interface SyncState extends Me {
  busy: boolean
  /** Last time the server answered. */
  lastAt?: number
  offline: boolean
  problem?: SyncProblem
  /** The server calls this phone as someone else already here: its jobs still go out with the old name. */
  nameTaken?: boolean
  /** Someone in them has the name of a person here with another phone: only the lead knows if it is the same one. */
  held: Held[]
  /** Finished, or with something to check (repeated hours, differences…), and not looked at yet. */
  arrived: Arrived[]
  seen(): void
}
export const useSync = create<SyncState>((set) => ({
  busy: false, offline: false, held: [], arrived: readArrived(), lastAt: readLast(), ...readMe(),
  seen() { keepArrived([]); set({ arrived: [] }) },
}))

const synced = () => {
  const lastAt = Date.now()
  try { localStorage.setItem(LAST, String(lastAt)) } catch { /* storage full: shown until the app is closed */ }
  useSync.setState({ lastAt })
}

class Refused extends Error {}
const call = async (path: string, init: RequestInit = {}, timeout = 20_000) => {
  const code = useSettings.getState().settings.syncCode
  const res = await fetch(`./api/${path}`, { ...init, cache: 'no-store', signal: AbortSignal.timeout(timeout), headers: code ? { authorization: `Bearer ${code}` } : {} })
  if (res.status === 401 || res.status === 403) throw new Refused()
  return res
}
/** Photos over a slow connection. */
const FILE_TIMEOUT = 10 * 60_000

export interface ServerName { name: string; role: 'tech' | 'lead'; team?: string; all?: boolean }
/** What this address answers to a code (or to none): no Rotempo server here, a code it doesn't know, or whose it is. */
export async function askServer(code?: string): Promise<'none' | 'unknown' | ServerName> {
  try {
    const res = await fetch('./api/me', { cache: 'no-store', signal: AbortSignal.timeout(20_000), headers: code ? { authorization: `Bearer ${code}` } : {} })
    const me = (await res.json()) as ServerName & { app?: string }
    return me.app !== 'rotempo' ? 'none' : res.ok ? me : 'unknown'
  } catch { return 'none' }
}

export async function markReceived(key: string, at: number) {
  await useSettings.getState().update({ syncReceived: { ...useSettings.getState().settings.syncReceived, [key]: at } })
  useSync.setState((s) => ({ held: s.held.filter((h) => h.key !== key) }))
}

/** Which team sent it: only the server knows, and only tells the manager. */
export async function markTeam(jobId: string, payload: JobSharePayload, team?: string) {
  if (team) await db.jobs.where('id').equals(jobId).modify((j) => { const s = j.sources?.[payload.job.id]; if (s) s.team = team })
}

/** A deleted job goes beside its last copy on the server, under this name. */
const DELETED = '_deleted'

/** When it was deleted here; also if it was already taken out of the trash. Just not finding it (another backup restored) is not that. */
async function deletedAt(id: string, job?: Job): Promise<number | undefined> {
  return job ? job.deletedAt : (await db.auditLog.where('[entity+entityId]').equals(['job', id]).filter((a) => a.action === 'purge').first())?.at
}

/** A technician deleted this job (1.65, Joker): only asked once, until their phone sends the job again. */
async function markDeleted(id: string, at: number) {
  await db.jobs.filter((j) => !j.deletedAt && !!j.sources?.[id] && !j.sources[id].deleted).modify((j) => {
    const source = j.sources![id]!
    source.deleted = { at }
    delete source.since
  })
}

/** The lead keeps a job that technicians deleted. */
export async function keepDeleted(jobId: string) {
  await db.jobs.where('id').equals(jobId).modify((j) => { for (const s of Object.values(j.sources ?? {})) if (s.deleted) s.deleted.kept = true })
}

/** A change waits a moment, for a second thought (undo) and for the ones that follow it. */
const QUIET_MS = 15_000

// shortcut: each send is the whole job, photos included; send only what changed if jobs get too heavy for the WiFi.
async function sendChanged(all: boolean): Promise<SyncProblem | undefined> {
  const { ownerPersonId, workSchedule: shift } = useSettings.getState().settings
  const owner = await db.people.get(ownerPersonId ?? '')
  if (!owner || owner.deletedAt) return
  let problem: SyncProblem | undefined
  for (const id of unsentIds()) {
    const job = await db.jobs.get(id)
    if (!all && Date.now() - changedAt(id) < QUIET_MS) continue
    const at = Date.now()
    const gone = await deletedAt(id, job)
    // Never sent: the lead has nothing to decide.
    if (gone ? !wasSent(id) : !job) continue
    let body: BodyInit
    try {
      body = gone ? JSON.stringify({ at: gone }) : await jobShareBytes(await buildJobShare(db, id, owner.name, { id: owner.id, shift, team: useSync.getState().team }))
    } catch (e) {
      // One job that can't be read (a damaged photo) doesn't hold back the others.
      console.error(e)
      problem = 'failed'
      continue
    }
    const res = await call(`jobs/${id}${gone ? DELETED : job!.help ? `?help=${encodeURIComponent(job!.help)}` : ''}`, { method: 'PUT', body }, FILE_TIMEOUT)
    // Its own answer, not the page of some WiFi login in between: only then is it sent.
    if (res.ok && ((await res.json()) as { app?: string }).app === 'rotempo') { markSent(id, at); synced() }
    else problem = 'failed'
  }
  return problem
}

/** Files that could not be added, not downloaded again until the app is reopened or the person asks. */
const failed = new Map<string, { at: number; problem: SyncProblem }>()

async function receive(): Promise<SyncProblem | undefined> {
  const res = await call('jobs')
  if (!res.ok) return 'failed'
  let problem: SyncProblem | undefined
  for (const { key, at, team } of (await res.json()) as Array<{ key: string; at: number; team?: string }>) {
    if (useSettings.getState().settings.syncReceived?.[key] === at || useSync.getState().held.some((h) => h.key === key && h.at === at)) continue
    const before = failed.get(key)
    if (before?.at === at) { problem = before.problem; continue }
    const file = await call(`jobs/${key}`, {}, FILE_TIMEOUT)
    if (!file.ok) { problem = 'failed'; continue }
    try {
      if (key.endsWith(DELETED)) {
        const job = key.slice(0, -DELETED.length)
        // Its job waits for an answer, or could not be added: this one comes after it.
        if (useSync.getState().held.some((h) => h.key === job) || failed.has(job)) continue
        const { at: when } = (await file.json()) as { at: number }
        await markDeleted(job.slice(job.indexOf('/') + 1), when)
        await markReceived(key, at)
        continue
      }
      const bytes = new Uint8Array(await file.arrayBuffer())
      const payload = await readJobShare(bytes)
      if ((await nameDoubts(db, [payload])).length) {
        useSync.setState((s) => ({ held: [...s.held.filter((h) => h.key !== key), { key, at, payload, team }] }))
        continue
      }
      const result = await importJobShare(db, payload)
      await markTeam(result.jobId, payload, team)
      await markReceived(key, at)
      // An open job comes again with every punch: it is told only when there is something to look at.
      const check = result.overlaps.length || result.conflicts.length || result.kept.length || result.sameOrder.length || result.twin || result.extraPieces || result.late
      if (!isFinished(payload.job as unknown as Job) && !check) continue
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

/**
 * Sends or receives what is pending. `ask`: also looks whether the server is there, and tries again what failed.
 * `all`: the person asked for it, so what just changed goes too.
 */
export async function syncNow({ ask = false, all = false } = {}): Promise<void> {
  // One at a time, also with the app open in two windows.
  await navigator.locks.request(`${DB_NAME}.sync`, { ifAvailable: true }, async (lock) => {
    const { syncOn, deviceRole } = useSettings.getState().settings
    if (!lock || !syncOn) return
    useSync.setState({ busy: true })
    if (ask) failed.clear()
    try {
      if (ask) {
        const me = (await (await call('me')).json()) as { app?: string; name?: string; team?: string; all?: boolean; leads?: string[]; techs?: string[]; teams?: Me['teams'] }
        if (me.app !== 'rotempo') throw new Error('no server')
        const mine: Me = { phone: me.name, team: me.team, allTeams: me.all, leads: me.leads, techs: me.techs, teams: me.teams }
        useSync.setState(mine)
        // Names are given on the server (1.66, Joker): a technician's phone takes its own from there.
        useSync.setState({ nameTaken: deviceRole === 'tech' && !!me.name && !(await renameOwner(me.name)) })
        try { localStorage.setItem(ME, JSON.stringify(mine)) } catch { /* storage full: shown until the app is closed */ }
      }
      const problem = deviceRole === 'tech' ? await sendChanged(all) : await receive()
      useSync.setState({ offline: false, problem })
      if (ask || deviceRole !== 'tech') synced()
    } catch (e) {
      // No connection is nothing to worry about: what is pending waits for the next time.
      if (e instanceof Refused) useSync.setState({ offline: false, problem: 'refused' })
      else useSync.setState({ offline: true })
    } finally { useSync.setState({ busy: false }) }
  })
}
