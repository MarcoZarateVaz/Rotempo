import { followMerged } from './nameList'
import { db as appDb, type RotempoDB } from './db'
import { oneOpenPerPerson } from './oneOpen'
import { INSPECTION_FIRST, inspectionFirst } from './stageOrder'
import { findByName, knownPerson } from '../domain/names'
import { orderKey } from '../domain/workOrder'
import { toLocalInput } from '../domain/time'
import type { Job } from '../domain/types'
import { importJobShare, JOB_SHARE_FORMAT, OWNED, type JobSharePayload } from './jobShare'
import { decryptWithPassword, encryptWithPassword, fromB64, InvalidBackupError, toB64 } from '../security/crypto'

/** Tables never written to a backup file: the PIN stays on its own device. */
const EXCLUDED = new Set(['security'])
/** Tables that hold pictures. A "data only" backup leaves them out (1.40, Joker): small, quick, weekly. */
export const PHOTO_TABLES = new Set(['photos', 'modelAttachments', 'approvals'])
export const BACKUP_FORMAT = 1

export interface BackupPayload {
  format: number
  app: 'rotempo'
  createdAt: number
  schemaVersion: number
  tables: Record<string, unknown[]>
  /** false = data only: the photo tables are not in the file (and a restore leaves this device's photos alone). */
  photos?: boolean
}

export interface BackupSummary {
  createdAt: number
  counts: Record<string, number>
}

/** Made by a newer version of the app: this one would drop what it doesn't know, without a word. */
export class NewerFileError extends Error { constructor() { super('newer-file') } }

type Json = null | boolean | number | string | Json[] | { [k: string]: Json }

/** Blobs (photos, attachments) become base64 so the payload is plain JSON. */
export async function encodeValue(v: unknown): Promise<unknown> {
  if (v instanceof Blob) return { __blob: toB64(new Uint8Array(await v.arrayBuffer())), type: v.type }
  if (Array.isArray(v)) return Promise.all(v.map(encodeValue))
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, val] of Object.entries(v)) out[k] = await encodeValue(val)
    return out
  }
  return v
}
export function decodeValue(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(decodeValue)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (typeof o.__blob === 'string') return new Blob([fromB64(o.__blob)], { type: String(o.type ?? '') })
    const out: Record<string, unknown> = {}
    for (const [k, val] of Object.entries(o)) out[k] = decodeValue(val)
    return out
  }
  return v
}

export async function gzip(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
export async function gunzip(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Rows written at a time: few enough that their photos fit in memory, and never one string for the whole backup. */
const CHUNK = 20

/**
 * Encrypted backup as file bytes: everything (data + photos + attachments), or data only with { photos: false }.
 * The JSON is written with one row per line: with a few hundred photos it is longer than the longest string a browser allows.
 */
export async function createBackup(db: RotempoDB, password: string, { photos = true }: { photos?: boolean } = {}): Promise<Uint8Array<ArrayBuffer>> {
  const head = { format: BACKUP_FORMAT, app: 'rotempo', createdAt: Date.now(), schemaVersion: db.verno, ...(photos ? {} : { photos: false }) }
  const parts = [new Blob([`${JSON.stringify(head).slice(0, -1)},"tables":{`])]
  let firstTable = true
  for (const table of db.tables) {
    if (EXCLUDED.has(table.name) || (!photos && PHOTO_TABLES.has(table.name))) continue
    parts.push(new Blob([`${firstTable ? '' : ','}${JSON.stringify(table.name)}:[`]))
    firstTable = false
    let firstRow = true
    const keys = await table.toCollection().primaryKeys()
    for (let i = 0; i < keys.length; i += CHUNK) {
      const rows = (await table.bulkGet(keys.slice(i, i + CHUNK))).filter((r) => r !== undefined)
      for (const r of (await encodeValue(rows)) as unknown[]) {
        parts.push(new Blob([`${firstRow ? '' : ','}\n${JSON.stringify(r)}`]))
        firstRow = false
      }
    }
    parts.push(new Blob(['\n]']))
  }
  parts.push(new Blob(['}}']))
  const zipped = new Blob(parts).stream().pipeThrough(new CompressionStream('gzip'))
  return encryptWithPassword(new Uint8Array(await new Response(zipped).arrayBuffer()), password)
}

/** The lines of a gzipped text, without ever holding all of it in one string. */
async function* linesOf(data: Uint8Array<ArrayBuffer>): AsyncGenerator<string> {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')).pipeThrough(new TextDecoderStream()).getReader()
  let line: string[] = []
  for (let r = await reader.read(); !r.done; r = await reader.read()) {
    const [first = '', ...rest] = r.value.split('\n')
    line.push(first)
    for (const next of rest) { yield line.join(''); line = [next] }
  }
  yield line.join('')
}

export async function readBackup(file: Uint8Array<ArrayBuffer>, password: string): Promise<BackupPayload> {
  // Everything but the rows, and the rows of each table. Up to 1.62 the whole backup was a single line: all of it is `frame`.
  let frame = ''
  const rows: unknown[][] = []
  let inTable = false
  for await (const line of linesOf(await decryptWithPassword(file, password))) {
    if (inTable && !line.startsWith(']')) { rows.at(-1)!.push(JSON.parse(line.endsWith(',') ? line.slice(0, -1) : line)); continue }
    frame += line
    inTable = line.endsWith(':[')
    if (inTable) rows.push([])
  }
  const payload = JSON.parse(frame) as BackupPayload
  if (payload.app !== 'rotempo' || typeof payload.tables !== 'object') throw new InvalidBackupError()
  if (payload.schemaVersion > appDb.verno) throw new NewerFileError()
  Object.keys(payload.tables).forEach((name, i) => { if (rows[i]) payload.tables[name] = rows[i] })
  return payload
}

export const summarize = (p: BackupPayload): BackupSummary => ({
  createdAt: p.createdAt,
  counts: Object.fromEntries(Object.entries(p.tables).map(([k, v]) => [k, v.length])),
})

type AnyRow = Record<string, unknown> & { id: string }
/** Lists every device can fill in by itself, and the fields of other tables that point to them. */
const LISTS = { jobTypes: 'jobTypeId', stageTemplates: 'stageTemplateId', pauseReasons: 'pauseReasonId', customers: 'customerId', people: 'personId', models: 'modelId' } as const

/**
 * For merging: an item of the backup that is already here under another id (same built-in key, or same name) is the
 * same one. It is left out, and what the backup hangs from it (its sessions, its jobs) goes to the one here. Without
 * this, restoring on a new phone where "Marco" was already typed left two Marcos, each with half of the time.
 */
async function matchLists(db: RotempoDB, tables: BackupPayload['tables']): Promise<BackupPayload['tables']> {
  const maps = new Map<string, Map<string, string>>()
  const point = (row: AnyRow): AnyRow => {
    const out = { ...row }
    for (const [field, map] of maps) if (typeof out[field] === 'string') out[field] = map.get(out[field]) ?? out[field]
    return out
  }
  const out = { ...tables }
  for (const [name, field] of Object.entries(LISTS)) {
    const all = (await db.table(name).toArray()) as AnyRow[]
    const here = all.filter((r) => !r.deletedAt)
    // Joined to another one on this device (1.49): what the backup still hangs from it goes to that one.
    const map = new Map(all.filter((r) => r.mergedInto).map((r) => [r.id, followMerged(all, r).id]))
    out[name] = ((tables[name] ?? []) as AnyRow[]).map(point).filter((r) => {
      if (r.deletedAt || here.some((l) => l.id === r.id)) return true
      const list = name === 'models' ? here.filter((l) => l.jobTypeId === r.jobTypeId) : here
      const phones = (x: AnyRow) => ((x.phoneIds as string[] | undefined) ?? []).length > 0
      const known = name === 'people' ? (knownPerson(list as Array<AnyRow & { phoneIds?: string[] }>, r as AnyRow & { phoneIds?: string[] })) : undefined
      // Two people whose time comes from different phones are two people, also with the same name.
      const named = name === 'people' && phones(r) ? list.filter((l) => !phones(l)) : list
      const same = known ?? (r.builtinKey ? list.find((l) => l.builtinKey === r.builtinKey) : undefined) ?? findByName(named, r.name)
      if (!same) return true
      map.set(r.id, same.id)
      return false
    })
    maps.set(field, map)
  }
  // Each type's list of stages: with the type already here, the list here stays (both together would repeat every stage).
  const key = (r: AnyRow) => `${String(r.jobTypeId)}|${String(r.modelId ?? '')}`
  const configs = ((await db.stageConfigs.toArray()) as unknown as AnyRow[]).filter((r) => !r.deletedAt)
  const configIds = new Set(configs.map((r) => r.id)), listed = new Set(configs.map(key))
  const mapped = maps.get('jobTypeId')!
  if (tables.stageConfigs) out.stageConfigs = (tables.stageConfigs as AnyRow[]).filter((r) => configIds.has(r.id) || !mapped.has(String(r.jobTypeId)) || !listed.has(key(point(r)))).map(point)
  for (const name of Object.keys(tables)) if (!(name in LISTS) && name !== 'stageConfigs' && name !== 'auditLog' && name !== 'timerEvents') out[name] = (tables[name] as AnyRow[]).map(point)
  return out
}

/**
 * Jobs of the backup that are already here as another job (same order, type and model, other id), taken out of its
 * tables with everything that hangs from them, to be joined afterwards.
 */
async function takeTwins(db: RotempoDB, payload: BackupPayload) {
  const here = (await db.jobs.toArray()).filter((j) => !j.deletedAt)
  const jobs = (payload.tables.jobs ?? []) as unknown as Job[]
  const key = (j: Job) => `${orderKey(j.orderNumber)}|${j.jobTypeId}|${j.modelId ?? ''}`
  const into = new Map<string, string>()
  for (const j of jobs) {
    if (j.deletedAt || !orderKey(j.orderNumber) || here.some((h) => h.id === j.id) || (await db.jobs.get(j.id))) continue
    const same = here.find((h) => h.mergedFrom?.includes(j.id) || j.mergedFrom?.includes(h.id) || key(h) === key(j))
    if (same) into.set(j.id, same.id)
  }
  const tables = { ...payload.tables }
  if (!into.size) return { tables, twins: [] }
  const rows = (name: string) => (tables[name] ?? []) as Array<{ id: string; jobId?: string }>
  const twins = jobs.filter((j) => into.has(j.id)).map((j) => ({
    into: into.get(j.id)!,
    job: {
      format: JOB_SHARE_FORMAT, app: 'rotempo', kind: 'job', createdAt: payload.createdAt, schemaVersion: payload.schemaVersion, job: j,
      tables: Object.fromEntries(OWNED.map((n) => [n, rows(n).filter((r) => r.jobId === j.id)])), catalogs: {},
    } as unknown as JobSharePayload,
  }))
  tables.jobs = jobs.filter((j) => !into.has(j.id))
  for (const n of OWNED) if (tables[n]) tables[n] = rows(n).filter((r) => !into.has(r.jobId ?? ''))
  return { tables, twins }
}

/** Joins one of them. Its lists are all here already, so they match by id; what it remembers of each phone comes along. */
async function joinTwin(db: RotempoDB, into: string, job: JobSharePayload) {
  const lists = ['jobTypes', 'models', 'customers', 'stageTemplates', 'pauseReasons', 'people', 'checklistTemplates'] as const
  job.catalogs = Object.fromEntries(await Promise.all(lists.map(async (n) => [n, ((await db.table(n).toArray()) as AnyRow[]).filter((r) => !r.deletedAt || n === 'customers' || n === 'models').map((r) => ({ ...r, attachments: undefined }))]))) as JobSharePayload['catalogs']
  const theirs = job.job as unknown as Job
  const { jobId } = await importJobShare(db, job, into)
  const now = (await db.jobs.get(jobId))!
  await db.jobs.update(jobId, {
    mergedFrom: [...new Set([...(now.mergedFrom ?? []), ...(theirs.mergedFrom ?? [])])].filter((id) => id !== jobId),
    sources: { ...theirs.sources, ...now.sources },
  })
}

/**
 * What a backup without photos had already received from the server, less its jobs: they are received again, to bring
 * their photos. The ones in the trash, or deleted for good, stay as received, or they would come back.
 */
function receivedWithoutPhotos(received: Record<string, number>, jobs: Job[]) {
  const here = new Set(jobs.filter((j) => !j.deletedAt).flatMap((j) => [j.id, ...(j.mergedFrom ?? []), ...Object.keys(j.sources ?? {})]))
  return Object.fromEntries(Object.entries(received).filter(([key]) => !here.has(key.slice(key.indexOf('/') + 1).replace(/_deleted$/, ''))))
}

export type RestoreMode = 'replace' | 'merge'

/**
 * Restores a backup.
 *  - replace: wipes local data (except the PIN) and loads the backup.
 *  - merge: adds missing records and updates ones where the backup is newer (by
 *    updatedAt). Records share UUIDs across devices, so nothing is duplicated; what each device makes by itself
 *    (the built-in lists, and the person, model or customer typed on a new phone) is matched by key or name.
 * Local device settings (language, theme, lock) are kept when merging.
 * Two leads' backups can hold the same work as two jobs (same order, type and model): they are joined into one,
 * as "Importar trabajo" does (1.42). Returns how many were joined.
 */
export async function restoreBackup(db: RotempoDB, payload: BackupPayload, mode: RestoreMode): Promise<number> {
  let twins: Array<{ into: string; job: JobSharePayload }> = []
  if ((payload.schemaVersion ?? 0) < INSPECTION_FIRST) payload = { ...payload, tables: inspectionFirst(payload.tables, payload.tables.stageTemplates ?? []) }
  // A table the file doesn't carry (photos in a data-only backup) is left as it is, even when replacing.
  const tables = db.tables.filter((t) => !EXCLUDED.has(t.name) && t.name in payload.tables)
  await db.transaction('rw', tables, async () => {
    const before = mode === 'replace' ? await db.settings.get('app') : undefined
    const owner = before?.syncOn && before.ownerPersonId ? await db.people.get(before.ownerPersonId) : undefined
    if (mode === 'merge') {
      payload = { ...payload, tables: await matchLists(db, payload.tables) }
      const split = await takeTwins(db, payload)
      twins = split.twins
      payload = { ...payload, tables: split.tables }
    }
    for (const table of tables) {
      const incoming = (payload.tables[table.name] ?? []).map(decodeValue) as Array<{ id: string; updatedAt?: number; at?: number }>
      if (mode === 'replace') {
        if (table.name === 'settings') {
          const local = (await table.get('app')) as Record<string, Json> | undefined
          const remote = incoming[0] as Record<string, Json> | undefined
          if (remote) {
            // The work mode and the code are of this device: with the backup's, two phones would be the same one on the server.
            delete remote.syncCode
            await table.put({ ...remote, setupCompleted: true, language: local?.language ?? remote.language, syncOn: !!local?.syncOn,
              ...(local?.syncCode ? { syncCode: local.syncCode } : {}),
              // Synced: whose phone it is was given on the server, and a backup doesn't change it (1.66).
              ...(local?.syncOn ? { deviceRole: local.deviceRole! } : {}),
              ...(payload.photos === false && remote.syncReceived ? { syncReceived: receivedWithoutPhotos(remote.syncReceived as Record<string, number>, (payload.tables.jobs ?? []) as unknown as Job[]) } : {}) })
          }
          continue
        }
        await table.clear()
        await table.bulkPut(incoming)
        continue
      }
      if (table.name === 'settings') continue
      const existing = new Map(
        ((await table.bulkGet(incoming.map((r) => r.id))) as Array<{ id: string; updatedAt?: number; at?: number } | undefined>)
          .filter((r): r is { id: string; updatedAt?: number } => !!r)
          .map((r) => [r.id, r]),
      )
      const toPut = incoming.filter((r) => {
        const local = existing.get(r.id)
        return !local || (r.updatedAt ?? r.at ?? 0) > (local.updatedAt ?? 0)
      })
      if (toPut.length) await table.bulkPut(toPut)
    }
    // A backup of a lead, or of someone else, may not say who this technician is: without an owner nothing would sync.
    if (owner) {
      const people = (await db.people.toArray()).filter((p) => !p.deletedAt), id = (await db.settings.get('app'))?.ownerPersonId
      if (!people.some((p) => p.id === id)) {
        const same = findByName(people, owner.name)
        if (!same) await db.people.put(owner)
        await db.settings.update('app', { ownerPersonId: (same ?? owner).id })
      }
    }
  })
  for (const { into, job } of twins) await joinTwin(db, into, job)
  // Merging a backup can bring back a session left open in it while another one is open here.
  await oneOpenPerPerson(db)
  return twins.length
}

export const backupFileName = (date = new Date(), photos = true) =>
  `rotempo-respaldo-${photos ? 'con-fotos' : 'datos'}-${toLocalInput(date.getTime()).replace(/[:T]/g, '-')}.rtbk`
