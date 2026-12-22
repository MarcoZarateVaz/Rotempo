import type { RotempoDB } from './db'
import type { BaseEntity, Job } from '../domain/types'
import { findByName } from '../domain/names'
import { audit } from './audit'
import { now } from './ids'

/**
 * Correcting the names typed by hand on this device (1.49, Joker): customers and models of piece.
 * Jobs point to them by id, so a new name shows in every job at once, and a deleted one only leaves the lists to pick
 * from: its jobs keep showing it.
 */
export type NameKind = 'customers' | 'models'
export interface NamedItem extends BaseEntity {
  name: string
  /** Models only: the same name in another type is another model. */
  jobTypeId?: string
  /** Deleted by joining it to this other one: what still points here is that one (files sent before, other phones). */
  mergedInto?: string
  /** Ids of the same one on other phones (see matchCatalogs in jobShare.ts). */
  phoneIds?: string[]
}

const table = (db: RotempoDB, kind: NameKind) => db.table<NamedItem, string>(kind)
const FIELD = { customers: 'customerId', models: 'modelId' } as const

/** The one an item was joined to, however many times; itself when it was not. */
export function followMerged<T extends { id: string }>(all: readonly T[], item: T): T {
  const seen = new Set<string>()
  let at = item
  for (;;) {
    const next = (at as { mergedInto?: string }).mergedInto
    if (!next || seen.has(next)) return at
    seen.add(next)
    const to = all.find((x) => x.id === next)
    if (!to) return at
    at = to
  }
}

/** Another one in the list that already has that name (accents, spaces and dashes don't count). */
export async function nameTaken(db: RotempoDB, kind: NameKind, id: string, name: string): Promise<NamedItem | undefined> {
  const all = await table(db, kind).toArray()
  const me = all.find((x) => x.id === id)
  return findByName(all.filter((x) => !x.deletedAt && x.id !== id && x.jobTypeId === me?.jobTypeId), name)
}

export async function renameItem(db: RotempoDB, kind: NameKind, id: string, name: string): Promise<void> {
  const clean = name.trim()
  if (!clean) return
  await db.transaction('rw', [table(db, kind), db.auditLog], async () => {
    const before = await table(db, kind).get(id)
    if (!before || before.name === clean) return
    const after = { ...before, name: clean, updatedAt: now() }
    await table(db, kind).put(after)
    await audit(db, kind, id, 'update', before, after)
  })
}

/** Takes it off the lists. Its row stays, so the jobs that have it still show the name. */
export async function removeItem(db: RotempoDB, kind: NameKind, id: string): Promise<void> {
  await db.transaction('rw', [table(db, kind), db.auditLog], async () => {
    const before = await table(db, kind).get(id)
    if (!before || before.deletedAt) return
    const t = now()
    await table(db, kind).put({ ...before, deletedAt: t, updatedAt: t })
    await audit(db, kind, id, 'delete', before)
  })
}

/** The same customer or model written twice: everything of `from` goes to `into`, and `from` leaves the list. */
export async function mergeItems(db: RotempoDB, kind: NameKind, from: string, into: string): Promise<void> {
  if (from === into) return
  const field = FIELD[kind]
  const owned = kind === 'models'
    ? [db.photos, db.modelAttachments, db.checklistTemplates, db.stageConfigs, db.sheetFields, db.referenceSpecs, db.laserPresets]
    : [db.referenceSpecs]
  await db.transaction('rw', [table(db, kind), db.jobs, db.auditLog, ...owned], async () => {
    const [before, target] = await table(db, kind).bulkGet([from, into])
    if (!before || !target || target.deletedAt || before.jobTypeId !== target.jobTypeId) throw new Error('name-not-found')
    const t = now()
    const swap = (v: unknown) => (v === from ? into : v)
    /** What was last read from each phone holds ids of this device too: without this, the change would look like the lead's. */
    const swapSources = (job: Job): Job['sources'] => job.sources && Object.fromEntries(Object.entries(job.sources).map(([k, s]) => {
      const fields = { ...s.fields }
      if (kind === 'customers' && fields.customerId === from) fields.customerId = into
      if (kind === 'models' && typeof fields.model === 'string' && fields.model.endsWith(`|${from}`)) fields.model = `${fields.model.slice(0, -from.length)}${into}`
      return [k, { ...s, fields }]
    }))
    // The trash too: a restored job must not come back with the name that was joined.
    for (const job of await db.jobs.toArray()) {
      const uses = job[field] === from || (kind === 'models' && job.extraGroups?.some((g) => g.modelId === from))
      const sources = swapSources(job)
      if (!uses) {
        if (JSON.stringify(sources) !== JSON.stringify(job.sources)) await db.jobs.update(job.id, { sources })
        continue
      }
      const after: Job = { ...job, [field]: swap(job[field]), updatedAt: t, ...(sources ? { sources } : {}) }
      if (kind === 'models' && job.extraGroups) after.extraGroups = job.extraGroups.map((g) => ({ ...g, modelId: swap(g.modelId) as string | undefined }))
      await db.jobs.put(after)
      await audit(db, 'job', job.id, 'update', job, after)
    }
    for (const o of owned) {
      const own = db.table<BaseEntity & Record<string, unknown>, string>(o.name)
      const rows = (await own.toArray()).filter((r) => !r.deletedAt)
      const mine = rows.filter((r) => r[field] === from), theirs = rows.filter((r) => r[field] === into)
      // Settings of the model (its stages, its fields): the one that stays keeps its own, if it has any.
      if ((o === db.stageConfigs || o === db.sheetFields) && theirs.length) continue
      const hasMain = theirs.some((r) => r.isMain)
      for (const r of mine) await own.put({ ...r, [field]: into, updatedAt: t, ...(hasMain && r.isMain ? { isMain: false } : {}) })
    }
    await table(db, kind).put({ ...before, mergedInto: into, deletedAt: t, updatedAt: t })
    await audit(db, kind, from, 'delete', before, { mergedInto: into })
  })
}

/** How many jobs use each one (without the trash). */
export async function usesOf(db: RotempoDB, kind: NameKind): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  for (const j of await db.jobs.toArray()) {
    const id = j[FIELD[kind]]
    if (id && !j.deletedAt) out.set(id, (out.get(id) ?? 0) + 1)
  }
  return out
}
