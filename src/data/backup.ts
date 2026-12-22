import type { RotempoDB } from './db'
import { oneOpenPerPerson } from './oneOpen'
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

export async function buildPayload(db: RotempoDB, { photos = true }: { photos?: boolean } = {}): Promise<BackupPayload> {
  const tables: Record<string, unknown[]> = {}
  for (const table of db.tables) {
    if (EXCLUDED.has(table.name) || (!photos && PHOTO_TABLES.has(table.name))) continue
    tables[table.name] = (await encodeValue(await table.toArray())) as unknown[]
  }
  return { format: BACKUP_FORMAT, app: 'rotempo', createdAt: Date.now(), schemaVersion: db.verno, tables, ...(photos ? {} : { photos: false }) }
}

/** Encrypted backup as file bytes: everything (data + photos + attachments), or data only with { photos: false }. */
export async function createBackup(db: RotempoDB, password: string, opts: { photos?: boolean } = {}): Promise<Uint8Array<ArrayBuffer>> {
  const json = JSON.stringify(await buildPayload(db, opts))
  return encryptWithPassword(await gzip(new TextEncoder().encode(json)), password)
}

export async function readBackup(file: Uint8Array<ArrayBuffer>, password: string): Promise<BackupPayload> {
  const raw = await gunzip(await decryptWithPassword(file, password))
  const payload = JSON.parse(new TextDecoder().decode(raw)) as BackupPayload
  if (payload.app !== 'rotempo' || typeof payload.tables !== 'object') throw new InvalidBackupError()
  return payload
}

export const summarize = (p: BackupPayload): BackupSummary => ({
  createdAt: p.createdAt,
  counts: Object.fromEntries(Object.entries(p.tables).map(([k, v]) => [k, v.length])),
})

export type RestoreMode = 'replace' | 'merge'

/**
 * Restores a backup.
 *  - replace: wipes local data (except the PIN) and loads the backup.
 *  - merge: adds missing records and updates ones where the backup is newer (by
 *    updatedAt). Records share UUIDs across devices, so nothing is duplicated.
 * Local device settings (language, theme, lock) are kept when merging.
 */
export async function restoreBackup(db: RotempoDB, payload: BackupPayload, mode: RestoreMode): Promise<void> {
  // A table the file doesn't carry (photos in a data-only backup) is left as it is, even when replacing.
  const tables = db.tables.filter((t) => !EXCLUDED.has(t.name) && t.name in payload.tables)
  await db.transaction('rw', tables, async () => {
    for (const table of tables) {
      const incoming = (payload.tables[table.name] ?? []).map(decodeValue) as Array<{ id: string; updatedAt?: number; at?: number }>
      if (mode === 'replace') {
        if (table.name === 'settings') {
          const local = (await table.get('app')) as Record<string, Json> | undefined
          const remote = incoming[0] as Record<string, Json> | undefined
          if (remote) await table.put({ ...remote, setupCompleted: true, language: local?.language ?? remote.language })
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
  })
  // Merging a backup can bring back a session left open in it while another one is open here.
  await oneOpenPerPerson(db)
}

export const backupFileName = (date = new Date(), photos = true) =>
  `rotempo-respaldo-${photos ? 'con-fotos' : 'datos'}-${date.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.rtbk`
