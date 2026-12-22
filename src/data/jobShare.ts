import type { RotempoDB } from './db'
import { fromB64, toB64 } from '../security/crypto'
import { newId } from './ids'
import { audit } from './audit'
import { decodeValue, encodeValue, gunzip, gzip } from './backup'
import { splitLegacyGroups } from './legacyGroups'
import { repairJobDates } from './repairJobDates'
import { oneOpenPerPerson } from './oneOpen'
import type { Job, JobItem, JobSource, JobStage, Person } from '../domain/types'
import { exactName, findByName } from '../domain/names'
import { orderKey } from '../domain/workOrder'

/**
 * Sharing ONE job with another device (1.30): its stages, sessions, waits, photos, sheets, parts,
 * checklists, approval and torque readings, in a small .rtjob file (gzip JSON, not encrypted:
 * it is meant to be sent by e-mail or Drive). Since 1.40 ("Enviar al líder") importing joins the file to the
 * same job when it is here already (same job, or same order and model) and keeps the rows' ids, so sending
 * again adds only what is new; otherwise it comes in as a new job. Types, models, customers,
 * stages, wait reasons and people are matched on the other device (same id, built-in key or name)
 * and only created when missing; people created this way start inactive (they are off the punch board).
 */
export const JOB_SHARE_FORMAT = 1
export const JOB_SHARE_EXT = '.rtjob'

/** Tables whose rows belong to one job (by jobId). */
const OWNED = ['jobItems', 'jobStages', 'timeEntries', 'itemSheets', 'laserMarks', 'photos', 'checklistResults', 'parts', 'approvals', 'torqueMeasurements'] as const
type Owned = (typeof OWNED)[number]
const CATALOGS = ['jobTypes', 'models', 'customers', 'stageTemplates', 'pauseReasons', 'people', 'checklistTemplates'] as const
type Catalog = (typeof CATALOGS)[number]

type Row = { id: string; deletedAt?: number; [k: string]: unknown }
export interface JobSharePayload {
  format: number
  app: 'rotempo'
  kind: 'job'
  createdAt: number
  schemaVersion: number
  job: Row
  tables: Record<Owned, Row[]>
  catalogs: Record<Catalog, Row[]>
  /** Who sent it: the technician who owns the phone (1.40). Older files don't have it. */
  from?: string
}
export class InvalidJobFileError extends Error { constructor() { super('invalid-job-file') } }

const live = <T extends { deletedAt?: number }>(a: T[]) => a.filter((x) => !x.deletedAt)
const uniq = (a: Array<string | undefined>) => [...new Set(a.filter((x): x is string => !!x))]

export async function buildJobShare(db: RotempoDB, jobId: string, from?: string): Promise<JobSharePayload> {
  const job = await db.jobs.get(jobId)
  if (!job || job.deletedAt) throw new Error('job-not-found')
  const tables = {} as Record<Owned, Row[]>
  // Deleted rows go too, as bare ids, so a device that already has them deletes them as well (1.40).
  for (const name of OWNED) tables[name] = ((await db.table(name).where('jobId').equals(jobId).toArray()) as Row[])
    .map((r) => (r.deletedAt ? { id: r.id, jobId, deletedAt: r.deletedAt, updatedAt: r.updatedAt } : r))
  const typeIds = uniq([job.jobTypeId, ...(job.extraGroups ?? []).map((g) => g.jobTypeId)])
  const modelIds = uniq([job.modelId, ...(job.extraGroups ?? []).map((g) => g.modelId), ...live(tables.photos).map((p) => p.modelId as string | undefined)])
  const templates = await db.checklistTemplates.bulkGet(uniq(tables.checklistResults.map((r) => r.templateId as string)))
  const catalogs: Record<Catalog, Row[]> = {
    jobTypes: (await db.jobTypes.bulkGet(typeIds)).filter(Boolean) as unknown as Row[],
    models: (await db.models.bulkGet(modelIds)).filter(Boolean) as unknown as Row[],
    customers: (await db.customers.bulkGet(uniq([job.customerId]))).filter(Boolean) as unknown as Row[],
    stageTemplates: (await db.stageTemplates.bulkGet(uniq(tables.jobStages.map((s) => s.stageTemplateId as string)))).filter(Boolean) as unknown as Row[],
    pauseReasons: (await db.pauseReasons.bulkGet(uniq(tables.timeEntries.map((e) => e.pauseReasonId as string | undefined)))).filter(Boolean) as unknown as Row[],
    people: (await db.people.bulkGet(uniq(tables.timeEntries.map((e) => e.personId as string | undefined)))).filter(Boolean) as unknown as Row[],
    checklistTemplates: templates.filter(Boolean) as unknown as Row[],
  }
  return {
    format: JOB_SHARE_FORMAT, app: 'rotempo', kind: 'job', createdAt: Date.now(), schemaVersion: db.verno,
    // `sources` is this device's own record of what it joined.
    job: (await encodeValue({ ...job, sources: undefined })) as Row,
    tables: (await encodeValue(tables)) as Record<Owned, Row[]>,
    catalogs: (await encodeValue(catalogs)) as Record<Catalog, Row[]>,
    ...(from?.trim() ? { from: from.trim() } : {}),
  }
}

export async function jobShareBytes(payload: JobSharePayload): Promise<Uint8Array<ArrayBuffer>> {
  return gzip(new TextEncoder().encode(JSON.stringify(payload)))
}

/**
 * Phones and computers only open their share sheet (mail, WhatsApp, Drive, Bluetooth…) for known kinds of
 * file, and .rtjob is not one of them: the browser just saved it to Downloads, silently (Joker, 1.40.0).
 * The same file goes as a text attachment instead (".rtjob.txt": a header line and the bytes in base64),
 * which every share sheet takes. Import reads both.
 */
const TEXT_HEADER = 'ROTEMPO-RTJOB-B64'
export function jobShareTextFile(bytes: Uint8Array<ArrayBuffer>, name: string): File {
  return new File([`${TEXT_HEADER}\n${toB64(bytes)}\n`], `${name}.txt`, { type: 'text/plain' })
}
const fromText = (bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> => {
  const head = new TextDecoder().decode(bytes.subarray(0, TEXT_HEADER.length + 3)).replace(/^\uFEFF/, '')
  if (!head.startsWith(TEXT_HEADER)) return bytes
  return fromB64(new TextDecoder().decode(bytes).replace(/^\uFEFF/, '').slice(TEXT_HEADER.length).replace(/\s+/g, ''))
}

/** Reads an .rtjob file (or its .rtjob.txt form). A backup (.rtbk) or any other file is refused with InvalidJobFileError. */
export async function readJobShare(bytes: Uint8Array<ArrayBuffer>): Promise<JobSharePayload> {
  let p: JobSharePayload
  try {
    p = JSON.parse(new TextDecoder().decode(await gunzip(fromText(bytes)))) as JobSharePayload
  } catch { throw new InvalidJobFileError() }
  if (p?.app !== 'rotempo' || p.kind !== 'job' || !p.job?.id || typeof p.tables !== 'object' || typeof p.catalogs !== 'object') throw new InvalidJobFileError()
  return p
}

export interface JobImportResult {
  jobId: string
  /** true = the file was joined into a job that was already here (same job sent again, or same order and model). */
  merged: boolean
  newPeople: string[]
  newCatalogs: number
  closedSessions: number
  /** Sessions, photos, readings… that were not here yet / that the file had newer. */
  added: number
  updated: number
  /** Work sessions of one person that overlap another of their sessions here: maybe the same time twice. */
  overlaps: Array<{ person: string; startAt: number }>
  /** Where this device and the file disagree (this device's value is kept). */
  conflicts: Difference[]
  /** Joining left more pieces written down than the job's quantity: maybe a serial number typed differently. */
  extraPieces?: { total: number; quantity: number }
  /** What the technician changed since their last file, taken here. */
  changed: Difference[]
  /** It came in as a new job, but these jobs here have the same order (with another type or model). */
  sameOrder: string[]
}
/** One field that differs: `mine` is what this device had and `theirs` what the file says, when they are short enough to show. */
export interface Difference { field: string; mine?: string; theirs?: string }

const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
const decodeTables = (p: JobSharePayload) => Object.fromEntries(OWNED.map((n) => [n, decodeValue(p.tables[n] ?? []) as Row[]])) as Record<Owned, Row[]>
const decodeCatalogs = (p: JobSharePayload) => Object.fromEntries(CATALOGS.map((n) => [n, decodeValue(p.catalogs[n] ?? []) as Row[]])) as Record<Catalog, Row[]>
type Maps = Record<Catalog, Map<string, string>>

/**
 * Matches the file's types, models, customers… with this device's (same id, built-in key or name).
 * With `add`, the missing ones are created (people inactive); without it, they are only left unmapped.
 */
async function matchCatalogs(db: RotempoDB, cats: Record<Catalog, Row[]>, add?: { t: number; result: JobImportResult }): Promise<Maps> {
  const map: Maps = Object.fromEntries(CATALOGS.map((n) => [n, new Map()])) as never
  const match = async (name: Catalog, extra: (r: Row, locals: Row[]) => Row | undefined, prepare: (r: Row) => Row = (r) => r) => {
    const all = (await db.table(name).toArray()) as Row[]
    const locals = live(all)
    for (const r of cats[name]) {
      const same = locals.find((l) => l.id === r.id) ?? extra(r, locals)
      if (same) { map[name].set(r.id, same.id); continue }
      if (!add) continue
      const row = { ...prepare(r), id: all.some((l) => l.id === r.id) ? newId() : r.id, createdAt: add.t, updatedAt: add.t }
      delete row.deletedAt
      await db.table(name).add(row)
      locals.push(row); all.push(row)
      map[name].set(r.id, row.id)
      if (name === 'people') add.result.newPeople.push(String(r.name ?? ''))
      else add.result.newCatalogs++
    }
  }
  const byKeyOrName = (r: Row, locals: Row[]) =>
    (r.builtinKey ? locals.find((l) => l.builtinKey === r.builtinKey) : undefined) ??
    findByName(locals, r.name)
  await match('jobTypes', byKeyOrName)
  await match('stageTemplates', byKeyOrName)
  await match('pauseReasons', byKeyOrName)
  const typeId = (id?: unknown) => (typeof id === 'string' ? map.jobTypes.get(id) ?? id : undefined)
  await match('models', (r, ls) => findByName(ls.filter((l) => l.jobTypeId === typeId(r.jobTypeId)), r.name), (r) => ({ ...r, jobTypeId: typeId(r.jobTypeId) }))
  await match('customers', (r, ls) => findByName(ls, r.name))
  await match('people', (r, ls) => findByName(ls, r.name), (r) => ({ ...(r as unknown as Person), active: false }) as unknown as Row)
  const modelId = (id?: unknown) => (typeof id === 'string' ? map.models.get(id) ?? id : undefined)
  const stageTplId = (id?: unknown) => (typeof id === 'string' ? map.stageTemplates.get(id) ?? id : undefined)
  await match('checklistTemplates', (r, ls) => ls.find((l) => exactName(l.name) === exactName(r.name)),
    (r) => ({ ...r, jobTypeId: typeId(r.jobTypeId), modelId: modelId(r.modelId), stageTemplateId: stageTplId(r.stageTemplateId) }))
  return map
}

const modelKey = (typeId?: string, modelId?: string) => `${typeId ?? ''}|${modelId ?? ''}`
const ITEM_FIELDS = ['serialNumber', 'position', 'arrivalSet', 'arrivalReal', 'spring1Color', 'spring2Lines'] as const
const isBlank = (r: Row) => ITEM_FIELDS.every((k) => r[k] === undefined || r[k] === '')

export interface MergeTarget { job: Job; by: 'same' | 'order' }

/**
 * The job here that this file belongs to (1.40): the same job (sent again, or already joined once),
 * or else a job with the same order number and the same model. Nothing found = it comes in as a new job.
 */
export async function findMergeTarget(db: RotempoDB, payload: JobSharePayload): Promise<MergeTarget | undefined> {
  const incoming = decodeValue(payload.job) as Job
  const jobs = live(await db.jobs.toArray())
  const same = jobs.find((j) => j.id === incoming.id || j.mergedFrom?.includes(incoming.id))
  if (same) return { job: same, by: 'same' }
  if (!orderKey(incoming.orderNumber)) return undefined
  const map = await matchCatalogs(db, decodeCatalogs(payload))
  const typeId = map.jobTypes.get(incoming.jobTypeId)
  const modelId = incoming.modelId ? map.models.get(incoming.modelId) : undefined
  if (!typeId || (incoming.modelId && !modelId)) return undefined
  const job = jobs.find((j) => orderKey(j.orderNumber) === orderKey(incoming.orderNumber) && j.jobTypeId === typeId && (j.modelId ?? undefined) === modelId)
  return job ? { job, by: 'order' } : undefined
}

/** Jobs here with the same order number as the file, whatever their type or model: the same work written another way? */
export async function sameOrderJobs(db: RotempoDB, payload: JobSharePayload): Promise<Job[]> {
  const key = orderKey(str(payload.job.orderNumber))
  return key ? live(await db.jobs.toArray()).filter((j) => orderKey(j.orderNumber) === key) : []
}

/** Job fields compared one by one with the file (type and model go together, and so do the dates of the status). */
const JOB_FIELDS = ['quantity', 'notes', 'torqueTestNote', 'greaseFilled', 'torqueMode', 'torqueTarget'] as const
const STAGE_RANK = { pending: 0, skipped: 1, active: 2, done: 3 } as const
/** How far a job has gone: joining keeps the furthest status (a technician who finished the job closes it here too). */
const JOB_RANK: Record<Job['status'], number> = { received: 0, in_progress: 1, waiting_parts: 1, testing: 2, done: 3, shipped: 4 }

/**
 * Brings a shared job onto this device, all or nothing.
 *  - `into` undefined: joins it to findMergeTarget's job when there is one, else adds it as a new job.
 *  - `into` a job id: joins it to that job (the person picked it). `into` null: always a new job.
 * Rows keep the ids they had on the other device, so sending the same job again only adds what is new
 * and updates what changed there (sessions closed later, photos edited, rows deleted). Stages are joined
 * by stage, so two technicians' sessions on "Assembly" land on the same stage.
 *
 * Joining keeps what this device has, except what the technician changed since their last file (a stage reopened, the
 * quantity corrected, the job put on hold): that is taken, unless it was changed here too, which is reported.
 */
export async function importJobShare(db: RotempoDB, payload: JobSharePayload, into?: string | null): Promise<JobImportResult> {
  const job = decodeValue(payload.job) as Job
  const tables = decodeTables(payload)
  const cats = decodeCatalogs(payload)
  const target = into === undefined ? (await findMergeTarget(db, payload))?.job.id : into ?? undefined
  const result: JobImportResult = { jobId: target ?? newId(), merged: !!target, newPeople: [], newCatalogs: 0, closedSessions: 0, added: 0, updated: 0, overlaps: [], conflicts: [], changed: [], sameOrder: [] }
  if (!target && into === undefined) result.sameOrder = (await sameOrderJobs(db, payload)).map((j) => j.id)
  const all = [db.jobs, db.auditLog, ...OWNED.map((n) => db.table(n)), ...CATALOGS.map((n) => db.table(n))]

  await db.transaction('rw', all, async () => {
    const t = Date.now()
    const map = await matchCatalogs(db, cats, { t, result })
    const typeId = (id?: unknown) => (typeof id === 'string' ? map.jobTypes.get(id) ?? id : undefined)
    const modelId = (id?: unknown) => (typeof id === 'string' ? map.models.get(id) ?? id : undefined)
    const stageTplId = (id?: unknown) => (typeof id === 'string' ? map.stageTemplates.get(id) ?? id : undefined)
    // The last file from that phone (see Job.sources), whether this one is older than it, and the rule without one.
    let base: JobSource | undefined
    let stale = false
    let newer = (_theirs: unknown, _mine: unknown) => false
    const clean = <T extends Row>(r: T): T => { const o = { ...r } as T; for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o }

    if (target) {
      const cur = await db.jobs.get(target)
      if (!cur) throw new Error('job-not-found')
      const next: Job = { ...cur }
      base = cur.sources?.[job.id]
      stale = !!base && payload.createdAt < base.at
      // Joined before 1.41 (nothing remembered): with a single phone behind this job, what it changed later than this copy is newer.
      const alone = cur.id === job.id && !cur.mergedFrom?.length
      newer = (theirsAt, mineAt) => alone && Number(theirsAt ?? 0) > Number(mineAt ?? 0)
      const show = async (k: string, v: unknown): Promise<string | undefined> => {
        if (k === 'quantity' || k === 'orderNumber') return String(v ?? '')
        if (k === 'customerId') return str(v) ? (await db.customers.get(v as string))?.name : undefined
        if (k === 'model') return (await db.models.get(String(v).split('|')[1] ?? ''))?.name
        return undefined
      }
      const compare = async (field: string, mine: unknown, theirs: unknown, take: () => void, canTake = true) => {
        const none = (v: unknown) => v === undefined || v === ''
        if (stale || mine === theirs || (none(mine) && none(theirs))) return
        let taken: boolean
        if (base) {
          if (base.fields[field] === theirs || (none(base.fields[field]) && none(theirs))) return
          taken = none(mine) || mine === base.fields[field]
        } else {
          if (none(theirs)) return
          taken = none(mine) || newer(job.updatedAt, cur.updatedAt)
        }
        const diff = { field, mine: await show(field, mine), theirs: await show(field, theirs) }
        if (taken && canTake) { take(); if (!none(mine)) result.changed.push(diff) } else result.conflicts.push(diff)
      }
      for (const k of JOB_FIELDS) await compare(k, cur[k], job[k], () => { (next as unknown as Row)[k] = job[k] })
      await compare('customerId', cur.customerId, str(job.customerId) ? map.customers.get(job.customerId!) : undefined, () => { next.customerId = map.customers.get(job.customerId ?? '') })
      // Order and model say which job this is: with several phones joined here, one of them can't change it for all.
      if (base || alone) {
        await compare('orderNumber', cur.orderNumber, job.orderNumber, () => { next.orderNumber = job.orderNumber }, alone)
        await compare('model', modelKey(cur.jobTypeId, cur.modelId), modelKey(typeId(job.jobTypeId), modelId(job.modelId)), () => { next.jobTypeId = typeId(job.jobTypeId)!; next.modelId = modelId(job.modelId) }, alone)
      }
      if (!stale && job.status !== cur.status && base?.fields.status !== job.status) {
        const further = (JOB_RANK[job.status] ?? 0) > (JOB_RANK[cur.status] ?? 0)
        const holds = !base && job.status === 'waiting_parts' && cur.status === 'in_progress'
        if (further || holds || (base ? base.fields.status === cur.status : newer(job.updatedAt, cur.updatedAt))) {
          next.status = job.status
          const closed = JOB_RANK[job.status] >= JOB_RANK.done
          next.closedAt = closed ? next.closedAt ?? job.closedAt : undefined
          next.shippedAt = job.status === 'shipped' ? next.shippedAt ?? job.shippedAt : undefined
          result.changed.push({ field: 'status' })
        } else if (base) result.conflicts.push({ field: 'status' })
      }
      if (job.id !== cur.id && !cur.mergedFrom?.includes(job.id)) next.mergedFrom = [...(cur.mergedFrom ?? []), job.id]
      next.updatedAt = t
      await db.jobs.put(clean(next as unknown as Row) as unknown as Job)
      await audit(db, 'job', target, 'update', cur, { ...next, mergedFromFile: job.id })
    } else {
      // Keeps the other device's id when it is free here, so the job is found again when it is sent again.
      const taken = await db.jobs.get(job.id)
      const id = taken ? newId() : job.id
      result.jobId = id
      const newJob: Job = {
        ...job, id, createdAt: t, updatedAt: t,
        jobTypeId: typeId(job.jobTypeId)!, modelId: modelId(job.modelId),
        customerId: str(job.customerId) ? map.customers.get(job.customerId!) : undefined,
        extraGroups: job.extraGroups?.map((g) => ({ ...g, jobTypeId: typeId(g.jobTypeId)!, modelId: modelId(g.modelId) })),
      }
      delete newJob.deletedAt
      delete newJob.mergedFrom
      delete newJob.sources
      // Its id is held by a copy in the trash: remember it, so the next send from that phone finds this job.
      if (taken?.deletedAt) newJob.mergedFrom = [job.id]
      await db.jobs.add(clean(newJob as unknown as Row) as unknown as Job)
      await audit(db, 'job', id, 'create', undefined, { ...newJob, importedFrom: job.id })
    }
    const jobId = result.jobId

    // Final id of each row: the same as on the other device, unless that id is taken here by another job's row.
    const ids = new Map<string, string>()
    const alias = (id: string) => `${id}@${jobId.slice(0, 8)}`
    const existing = new Map<string, Row>()
    const localStages = live(await db.jobStages.where('jobId').equals(jobId).toArray())
    for (const r of tables.jobStages) {
      const same = localStages.find((s) => s.id === r.id) ?? localStages.find((s) => s.stageTemplateId === stageTplId(r.stageTemplateId))
      if (same) { ids.set(r.id, same.id); existing.set(r.id, same as unknown as Row); continue }
      const taken = await db.jobStages.get(r.id)
      ids.set(r.id, taken ? alias(r.id) : r.id)
    }
    // Pieces: the same serial number is the same piece, whoever typed it; an empty row here takes the next piece of the file.
    const bySerial = new Map<string, JobItem>()
    const localItems = target ? live(await db.jobItems.where('jobId').equals(jobId).toArray()).sort((a, b) => a.createdAt - b.createdAt) : []
    const fileItems = new Set(tables.jobItems.map((r) => r.id))
    const used = new Set(localItems.filter((l) => fileItems.has(l.id)).map((l) => l.id))
    const skipItems = new Set<string>()
    for (const r of [...tables.jobItems].sort((a, b) => Number(a.createdAt ?? 0) - Number(b.createdAt ?? 0))) {
      if (localItems.some((l) => l.id === r.id)) continue
      const free = localItems.filter((l) => !used.has(l.id))
      const same = free.find((l) => l.mergedFrom?.includes(r.id)) ??
        (r.deletedAt ? undefined : findByName(free, r.serialNumber, (l) => l.serialNumber) ?? (isBlank(r) ? undefined : free.find((l) => isBlank(l as unknown as Row))))
      if (same) { used.add(same.id); bySerial.set(r.id, same) }
      else if (localItems.length && isBlank(r) && !r.deletedAt) skipItems.add(r.id)
    }
    for (const n of OWNED) {
      if (n === 'jobStages') continue
      for (const r of tables[n]) {
        const piece = n === 'jobItems' ? bySerial.get(r.id) : undefined
        if (piece) { ids.set(r.id, piece.id); existing.set(r.id, piece as unknown as Row); continue }
        const cur = (await db.table(n).get(r.id)) as Row | undefined
        if (cur && cur.jobId === jobId) { existing.set(r.id, cur); ids.set(r.id, r.id); continue }
        if (!cur) { ids.set(r.id, r.id); continue }
        // The id belongs to another job here (a copy in the trash, or a copy made on purpose): this job uses an id
        // derived from both, the same every time, so a re-send updates that row instead of adding it again.
        const mine = alias(r.id)
        const prev = (await db.table(n).get(mine)) as Row | undefined
        if (prev) existing.set(r.id, prev)
        ids.set(r.id, mine)
      }
    }
    if (target && localItems.length && !stale) {
      const added = tables.jobItems.filter((r) => !r.deletedAt && !existing.has(r.id) && !skipItems.has(r.id)).length
      const total = localItems.length + added, quantity = (await db.jobs.get(jobId))!.quantity
      if (added && total > quantity) result.extraPieces = { total, quantity }
    }
    const own = (id?: unknown) => (typeof id === 'string' ? ids.get(id) : undefined)

    const fix: Record<Owned, (r: Row) => Row> = {
      jobItems: (r) => r,
      jobStages: (r) => ({ ...r, stageTemplateId: stageTplId(r.stageTemplateId) }),
      timeEntries: (r) => {
        const e: Row = { ...r, jobStageId: own(r.jobStageId), personId: str(r.personId) ? map.people.get(r.personId as string) : undefined, pauseReasonId: str(r.pauseReasonId) ? map.pauseReasons.get(r.pauseReasonId as string) : undefined }
        // A session still open on the other device is closed when the file was made: nobody here is punched in on it.
        if (e.endAt === undefined && !e.deletedAt) { e.endAt = Math.max(Number(e.startAt), payload.createdAt); result.closedSessions++ }
        return e
      },
      itemSheets: (r) => ({ ...r, jobItemId: own(r.jobItemId) }),
      laserMarks: (r) => ({ ...r, jobItemId: own(r.jobItemId) }),
      photos: (r) => ({ ...r, jobItemId: own(r.jobItemId), jobStageId: own(r.jobStageId), laserMarkId: own(r.laserMarkId), modelId: modelId(r.modelId) }),
      checklistResults: (r) => ({ ...r, templateId: str(r.templateId) ? map.checklistTemplates.get(r.templateId as string) ?? r.templateId : r.templateId, jobStageId: own(r.jobStageId) }),
      parts: (r) => r,
      approvals: (r) => r,
      torqueMeasurements: (r) => r,
    }
    let reopened = false
    const people = new Map((await db.people.toArray()).map((p) => [p.id, p.name]))
    for (const n of OWNED) {
      const table = db.table(n)
      for (const r of tables[n]) {
        const id = ids.get(r.id)!
        const cur = existing.get(r.id)
        if (n === 'jobStages') {
          if (r.deletedAt) continue
          if (!cur) { await table.add(clean({ ...fix.jobStages(r), id, jobId })); result.added++; continue }
          const mine = cur.status as keyof typeof STAGE_RANK, theirs = r.status as keyof typeof STAGE_RANK
          const last = base?.stages[id]
          const further = (STAGE_RANK[theirs] ?? 0) > (STAGE_RANK[mine] ?? 0)
          // Changed on that phone since its last file (e.g. reopened) and not here: it comes along, forward or back.
          const moved = mine !== theirs && !stale && (last ? last !== theirs && (further || last === mine) : further || newer(r.updatedAt, cur.updatedAt))
          if (moved) {
            if (!further) reopened = true
            // Their "Lo hizo otro" mark comes along with their status; a real finish carries none.
            await table.update(id, { status: theirs, updatedAt: t, byOther: theirs === 'done' ? r.byOther ?? undefined : undefined })
            result.updated++
          } else if (mine === 'done' && theirs === 'done' && cur.byOther && !r.byOther) {
            // Marked "Lo hizo otro" here, really finished by whoever sent this file: it is a normal finished stage now.
            await table.update(id, { byOther: undefined, updatedAt: t })
            result.updated++
          }
          continue
        }
        if (n === 'jobItems' && skipItems.has(r.id)) continue
        if (n === 'jobItems' && cur && bySerial.has(r.id)) {
          if (r.deletedAt) continue
          // The same piece typed on two phones: fill in what is missing here, and take what they changed later.
          const next: Row = { ...cur }
          const later = Number(r.updatedAt ?? 0) > Number(cur.updatedAt ?? 0)
          for (const k of ITEM_FIELDS) if (r[k] !== undefined && r[k] !== '' && (cur[k] === undefined || cur[k] === '' || later)) next[k] = r[k]
          const from = (cur.mergedFrom as string[] | undefined) ?? []
          if (!from.includes(r.id)) next.mergedFrom = [...from, r.id]
          else if (ITEM_FIELDS.every((k) => next[k] === cur[k])) continue
          await table.put({ ...next, updatedAt: Math.max(Number(r.updatedAt ?? 0), Number(cur.updatedAt ?? 0)) })
          result.updated++
          continue
        }
        if (cur) {
          // Still punched in on that phone, as in the last file: the row there has not changed, but the work went on.
          if (n === 'timeEntries' && !r.deletedAt && !cur.deletedAt && r.endAt === undefined && r.updatedAt === cur.updatedAt && Number(cur.endAt ?? 0) < payload.createdAt) {
            await table.update(id, { endAt: payload.createdAt })
            result.updated++
            continue
          }
          if (Number(r.updatedAt ?? 0) <= Number(cur.updatedAt ?? 0)) continue
          if (r.deletedAt) await table.update(id, { deletedAt: r.deletedAt, updatedAt: r.updatedAt })
          else await table.put(clean({ ...fix[n](r), id, jobId }))
          result.updated++
          continue
        }
        if (r.deletedAt) continue
        const row: Row = clean({ ...fix[n](r), id, jobId })
        if (n === 'timeEntries' && row.kind === 'work' && row.personId) {
          const start = Number(row.startAt), end = Number(row.endAt)
          const theirs = live(await db.timeEntries.where('personId').equals(row.personId as string).toArray())
          if (theirs.some((e) => e.id !== id && e.startAt < end && (e.endAt ?? Infinity) > start))
            result.overlaps.push({ person: people.get(row.personId as string) ?? '', startAt: start })
        }
        await table.add(row)
        result.added++
      }
    }
    // Stages finished by different technicians: once every stage is done here, the job is ready for testing, as when punching.
    const after = await db.jobs.get(jobId)
    const stages = live(await db.jobStages.where('jobId').equals(jobId).toArray())
    if (after && (after.status === 'received' || after.status === 'in_progress') && stages.length && stages.every((s) => s.status === 'done' || s.status === 'skipped'))
      await db.jobs.update(jobId, { status: 'testing', updatedAt: t })
    // A stage reopened by the technician: a job that was ready for testing is being worked on again.
    else if (after?.status === 'testing' && reopened) await db.jobs.update(jobId, { status: 'in_progress', updatedAt: t })
    if (after && !stale) {
      const fields: JobSource['fields'] = {
        status: job.status, orderNumber: job.orderNumber, model: modelKey(typeId(job.jobTypeId), modelId(job.modelId)),
        customerId: str(job.customerId) ? map.customers.get(job.customerId!) : undefined,
        ...Object.fromEntries(JOB_FIELDS.map((k) => [k, job[k]])),
      }
      const sent = Object.fromEntries(live(tables.jobStages).map((r) => [ids.get(r.id)!, r.status as JobStage['status']]))
      await db.jobs.update(jobId, { sources: { ...after.sources, [job.id]: { at: payload.createdAt, fields, stages: sent } } })
    }
  })
  // A job shared from 1.28-1.32 with several models becomes one job per model here too.
  await splitLegacyGroups(db)
  await repairJobDates(db)
  await oneOpenPerPerson(db)
  return result
}

/** "rotempo-trabajo-ORD-1234.rtjob", or "rotempo-trabajo-ORD-1234-Ana.rtjob" from a technician's phone. */
export const jobShareFileName = (job: Pick<Job, 'orderNumber' | 'receivedAt'>, who?: string) =>
  `rotempo-trabajo-${[job.orderNumber || new Date(job.receivedAt).toISOString().slice(0, 10), who].filter(Boolean).join('-').replace(/[^\w.-]+/g, '_')}${JOB_SHARE_EXT}`

