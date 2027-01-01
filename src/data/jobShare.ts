import { followMerged } from './nameList'
import { db as appDb, type RotempoDB } from './db'
import { fromB64, toB64 } from '../security/crypto'
import { newId } from './ids'
import { audit } from './audit'
import { decodeValue, encodeValue, gunzip, gzip, NewerFileError } from './backup'
import { splitLegacyGroups } from './legacyGroups'
import { repairJobDates } from './repairJobDates'
import { oneOpenPerPerson } from './oneOpen'
import type { Job, JobItem, Measure, JobSource, JobStage, Person, TeamHelp, TimeEntry, WorkSchedule } from '../domain/types'
import { effectiveMs, shiftOf } from '../domain/worktime'
import { exactName, findByName, knownPerson } from '../domain/names'
import { joinValues } from '../domain/measures'
import { orderKey } from '../domain/workOrder'
import { dayKey } from '../domain/time'
import { UNDO_WINDOW_MS } from './punchService'
import { INSPECTION_FIRST, inspectionFirst } from './stageOrder'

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
export const OWNED = ['jobItems', 'jobStages', 'timeEntries', 'itemSheets', 'laserMarks', 'photos', 'checklistResults', 'parts', 'approvals', 'torqueMeasurements', 'measures'] as const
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
  /** Their person there, and the shift set on that phone (1.42). */
  sender?: { id: string; shift: WorkSchedule; team?: string }
  /** Done to help another team (1.67). */
  help?: TeamHelp
}
export class InvalidJobFileError extends Error { constructor() { super('invalid-job-file') } }

const live = <T extends { deletedAt?: number }>(a: T[]) => a.filter((x) => !x.deletedAt)
const uniq = (a: Array<string | undefined>) => [...new Set(a.filter((x): x is string => !!x))]

/**
 * The file of one job. `owner` is the person of a technician's phone and the shift set there: it goes with their time,
 * so the lead's phone counts it with that shift and not with its own.
 */
export async function buildJobShare(db: RotempoDB, jobId: string, from?: string, owner?: { id: string; shift: WorkSchedule; team?: string }): Promise<JobSharePayload> {
  const job = await db.jobs.get(jobId)
  if (!job || job.deletedAt) throw new Error('job-not-found')
  // Their days without lunch, not those of someone else who had this phone.
  if (owner?.shift.noLunch) owner = { ...owner, shift: shiftOf({ personId: owner.id }, owner.shift) }
  const help: TeamHelp | undefined = owner && job.help ? { from: owner.team, to: job.help } : undefined
  const tables = {} as Record<Owned, Row[]>
  // Deleted rows go too, as bare ids, so a device that already has them deletes them as well (1.40).
  const own = (r: Row): Row => (owner && r.personId === owner.id ? { ...r, shift: owner.shift, help } : r)
  for (const name of OWNED) tables[name] = ((await db.table(name).where('jobId').equals(jobId).toArray()) as Row[])
    .map((r) => (r.deletedAt ? { id: r.id, jobId, deletedAt: r.deletedAt, updatedAt: r.updatedAt } : name === 'timeEntries' ? own(r) : r))
  const typeIds = uniq([job.jobTypeId, ...(job.extraGroups ?? []).map((g) => g.jobTypeId)])
  const modelIds = uniq([job.modelId, ...(job.extraGroups ?? []).map((g) => g.modelId), ...live(tables.photos).map((p) => p.modelId as string | undefined)])
  const templates = await db.checklistTemplates.bulkGet(uniq(tables.checklistResults.map((r) => r.templateId as string)))
  const catalogs: Record<Catalog, Row[]> = {
    jobTypes: (await db.jobTypes.bulkGet(typeIds)).filter(Boolean) as unknown as Row[],
    models: (await db.models.bulkGet(modelIds)).filter(Boolean) as unknown as Row[],
    customers: (await db.customers.bulkGet(uniq([job.customerId]))).filter(Boolean) as unknown as Row[],
    stageTemplates: (await db.stageTemplates.bulkGet(uniq(tables.jobStages.map((s) => s.stageTemplateId as string)))).filter(Boolean) as unknown as Row[],
    pauseReasons: (await db.pauseReasons.bulkGet(uniq(tables.timeEntries.map((e) => e.pauseReasonId as string | undefined)))).filter(Boolean) as unknown as Row[],
    people: (await db.people.bulkGet(uniq([owner?.id, ...tables.timeEntries.map((e) => e.personId as string | undefined)]))).filter(Boolean) as unknown as Row[],
    checklistTemplates: templates.filter(Boolean) as unknown as Row[],
  }
  return {
    format: JOB_SHARE_FORMAT, app: 'rotempo', kind: 'job', createdAt: Date.now(), schemaVersion: db.verno,
    // `sources` is this device's own record of what it joined.
    job: (await encodeValue({ ...job, sources: undefined, help: undefined })) as Row,
    tables: (await encodeValue(tables)) as Record<Owned, Row[]>,
    catalogs: (await encodeValue(catalogs)) as Record<Catalog, Row[]>,
    ...(from?.trim() ? { from: from.trim() } : {}),
    ...(owner ? { sender: owner } : {}),
    ...(help ? { help } : {}),
  }
}

export async function jobShareBytes(payload: JobSharePayload): Promise<Uint8Array<ArrayBuffer>> {
  return gzip(new TextEncoder().encode(JSON.stringify(payload)))
}

/** Several jobs in one file ("Enviar todo", 1.42): the same files, one after another. */
export async function jobShareBundleBytes(jobs: JobSharePayload[]): Promise<Uint8Array<ArrayBuffer>> {
  return gzip(new TextEncoder().encode(JSON.stringify({ format: JOB_SHARE_FORMAT, app: 'rotempo', kind: 'jobs', createdAt: Date.now(), jobs })))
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
  return (await readJobShares(bytes))[0]!
}

/** The same, for a file that may hold several jobs ("Enviar todo"). */
export async function readJobShares(bytes: Uint8Array<ArrayBuffer>): Promise<JobSharePayload[]> {
  let p: JobSharePayload | { app: string; kind: 'jobs'; jobs: JobSharePayload[] }
  try {
    p = JSON.parse(new TextDecoder().decode(await gunzip(fromText(bytes)))) as typeof p
  } catch { throw new InvalidJobFileError() }
  const list = p?.kind === 'jobs' && p.app === 'rotempo' && Array.isArray(p.jobs) ? p.jobs : [p as JobSharePayload]
  if (list.some((j) => Number(j?.schemaVersion) > appDb.verno)) throw new NewerFileError()
  if (!list.length || list.some((j) => j?.app !== 'rotempo' || j.kind !== 'job' || !j.job?.id || typeof j.tables !== 'object' || typeof j.catalogs !== 'object')) throw new InvalidJobFileError()
  return list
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
  /** Sessions corrected or deleted on this device that the file has otherwise: what is here stays (1.42). Unset = deleted. */
  kept: Array<{ person: string; startAt: number; mine?: Span; theirs?: Span }>
  /** Time that came into a job that was already finished or delivered here. */
  late?: { status: 'done' | 'shipped'; ms: number }
  /** The sender finished their part, and the job stays open: stages left to do, and who else is still on it. */
  part?: { name: string; stages: number; others: string[] }
  /** It came in as a new job, but these jobs here have the same order (with another type or model). */
  sameOrder: string[]
  /** It has an order now, and another job here is the same order, type and model: they can be joined (see jobSet.ts). */
  twin?: string
}
type Span = [start: number, end: number]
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
async function matchCatalogs(db: RotempoDB, cats: Record<Catalog, Row[]>, add?: { t: number; result: JobImportResult; people?: PeopleAnswers; sender?: string }): Promise<Maps> {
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
      if (name === 'people') add.result.newPeople.push(String((row as Row).name ?? ''))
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
  /**
   * Customers and models can be renamed, joined and deleted here (1.49). One already known by its id is that one,
   * whatever it is called now, and a deleted one stays deleted: its jobs show its name, but it isn't added to the list again.
   */
  const matchNames = async (name: 'models' | 'customers', among: (r: Row) => (l: Row) => boolean, prepare?: (r: Row) => Row) => {
    const all = (await db.table(name).toArray()) as Row[]
    const known = (r: Row) => {
      const row = all.find((l) => l.id === r.id) ?? all.find((l) => (l.phoneIds as string[] | undefined)?.includes(r.id))
      return row && followMerged(all, row)
    }
    await match(name, (r, ls) => {
      const row = known(r)
      return row && !row.deletedAt ? row : findByName(ls.filter(among(r)), r.name) ?? row
    }, (r) => { const row = prepare ? prepare(r) : { ...r }; delete row.mergedInto; delete row.phoneIds; return row })
    // The ids they have on the phone that sent this: after a new name here, the next file still finds them.
    if (add?.sender) for (const r of cats[name]) {
      const here = (await db.table(name).get(map[name].get(r.id) ?? '')) as Row | undefined
      const ids = (here?.phoneIds as string[] | undefined) ?? []
      if (here && here.id !== r.id && !ids.includes(r.id) && !all.some((l) => l.id === r.id)) await db.table(name).update(here.id, { phoneIds: [...ids, r.id] })
    }
  }
  await matchNames('models', (r) => (l) => l.jobTypeId === typeId(r.jobTypeId), (r) => ({ ...r, jobTypeId: typeId(r.jobTypeId) }))
  await matchNames('customers', () => () => true)
  await match('people', (r, ls) => {
    const people = ls as unknown as Person[], theirs = r as unknown as Person
    const known = knownPerson(people, theirs)
    if (known) return known as unknown as Row
    const said = add?.people?.[r.id]
    if (said && typeof said === 'object') return undefined
    return findByName(ls, r.name)
  }, (r) => {
    const said = add?.people?.[r.id]
    return { ...(r as unknown as Person), active: false, phoneIds: uniq([r.id, ...((r.phoneIds as string[] | undefined) ?? [])]), ...(said && typeof said === 'object' ? { name: said.name } : {}) } as unknown as Row
  })
  // Remember which phone each person comes from: the next one with the same name and another phone is asked about.
  if (add) for (const r of cats.people) {
    const p = await db.people.get(map.people.get(r.id) ?? '')
    if (p && (p.id !== r.id || r.id === add.sender) && !p.phoneIds?.includes(r.id)) await db.people.update(p.id, { phoneIds: [...(p.phoneIds ?? []), r.id] })
  }
  const modelId = (id?: unknown) => (typeof id === 'string' ? map.models.get(id) ?? id : undefined)
  const stageTplId = (id?: unknown) => (typeof id === 'string' ? map.stageTemplates.get(id) ?? id : undefined)
  await match('checklistTemplates', (r, ls) => ls.find((l) => exactName(l.name) === exactName(r.name)),
    (r) => ({ ...r, jobTypeId: typeId(r.jobTypeId), modelId: modelId(r.modelId), stageTemplateId: stageTplId(r.stageTemplateId) }))
  return map
}

/** Someone with the same name, from another phone: the same person, or another one to be called `name` here. */
export type PeopleAnswers = Record<string, 'same' | { name: string }>
export interface NameDoubt { id: string; name: string; from?: string }

/**
 * People in these files with the name of someone here whose time comes from another phone: only the lead knows whether it
 * is the same person with a new phone. In the order they will be imported, so two new ones in one go are asked about too.
 */
export async function nameDoubts(db: RotempoDB, payloads: JobSharePayload[]): Promise<NameDoubt[]> {
  const here: Person[] = live((await db.people.toArray()) as Person[]).map((p) => ({ ...p }))
  const out: NameDoubt[] = []
  for (const p of payloads) for (const r of decodeValue(p.catalogs.people ?? []) as Person[]) {
    if (knownPerson(here, r) || out.some((d) => d.id === r.id)) continue
    const same = findByName<Person>(here, r.name)
    if (same?.phoneIds?.length) out.push({ id: r.id, name: r.name, from: p.from })
    else if (same) same.phoneIds = [r.id]
    else here.push({ ...r, phoneIds: [...(r.phoneIds ?? []), r.id] })
  }
  return out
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

/** For a file that came without an order: open jobs here of the same type and model, which may be the same work (1.43). */
export async function sameModelJobs(db: RotempoDB, payload: JobSharePayload): Promise<Job[]> {
  const incoming = decodeValue(payload.job) as Job
  if (orderKey(incoming.orderNumber)) return []
  const map = await matchCatalogs(db, decodeCatalogs(payload))
  const typeId = map.jobTypes.get(incoming.jobTypeId)
  const modelId = incoming.modelId ? map.models.get(incoming.modelId) : undefined
  if (!typeId || !modelId) return []
  return live(await db.jobs.toArray()).filter((j) => !isClosed(j.status) && j.jobTypeId === typeId && j.modelId === modelId)
}

/** Jobs here with the same order number as the file, whatever their type or model: the same work written another way? */
export async function sameOrderJobs(db: RotempoDB, payload: JobSharePayload): Promise<Job[]> {
  const key = orderKey(str(payload.job.orderNumber))
  return key ? live(await db.jobs.toArray()).filter((j) => orderKey(j.orderNumber) === key) : []
}

/** Job fields compared one by one with the file (type and model go together, and so do the dates of the status). */
const JOB_FIELDS = ['quantity', 'notes', 'torqueTestNote', 'greaseFilled', 'torqueMode', 'torqueTarget'] as const
const isClosed = (s: unknown) => s === 'done' || s === 'shipped'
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
 * A session corrected or deleted here stays so, whatever later files say (1.42).
 *
 * The job is finished here only when nobody is left on it: every stage done, and everyone who sent it finished (1.42).
 * `people` says who is who when a name repeats (see nameDoubts); without it, the same name is the same person.
 */
export async function importJobShare(db: RotempoDB, payload: JobSharePayload, into?: string | null, { people: answers }: { people?: PeopleAnswers } = {}): Promise<JobImportResult> {
  const job = decodeValue(payload.job) as Job
  const cats = decodeCatalogs(payload)
  // From a phone not updated yet: its stages come in the old order.
  const tables = (payload.schemaVersion ?? 0) < INSPECTION_FIRST ? inspectionFirst(decodeTables(payload), cats.stageTemplates) : decodeTables(payload)
  // Files from before 1.42 don't name the person: with only one in it, that one.
  const sender = payload.sender?.id ?? (payload.from && cats.people.length === 1 ? cats.people[0]!.id : undefined)
  const target = into === undefined ? (await findMergeTarget(db, payload))?.job.id : into ?? undefined
  const result: JobImportResult = { jobId: target ?? newId(), merged: !!target, newPeople: [], newCatalogs: 0, closedSessions: 0, added: 0, updated: 0, overlaps: [], conflicts: [], changed: [], sameOrder: [], kept: [] }
  if (!target && into === undefined) result.sameOrder = (await sameOrderJobs(db, payload)).map((j) => j.id)
  const all = [db.jobs, db.auditLog, db.settings, ...OWNED.map((n) => db.table(n)), ...CATALOGS.map((n) => db.table(n))]

  await db.transaction('rw', all, async () => {
    const t = Date.now()
    const map = await matchCatalogs(db, cats, { t, result, people: answers, sender })
    const settings = await db.settings.get('app')
    /** On a technician's phone (the lead gave the job back), its owner: their own running time and shift are theirs. */
    const me = settings?.deviceRole === 'tech' ? settings.ownerPersonId : undefined
    const worked = async (id: string) => (await db.timeEntries.where('jobId').equals(id).toArray()).filter((e) => e.kind === 'work').reduce((a, e) => a + effectiveMs(e, t, settings?.workSchedule), 0)
    const before = target ? { status: (await db.jobs.get(target))?.status, ms: await worked(target) } : undefined
    const finished = isClosed(job.status)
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
      if (job.setId && !cur.setId) next.setId = job.setId
      // Started without its order (1.43): whichever phone writes it down first gives it to the joined job.
      const noOrder = !orderKey(cur.orderNumber) && !stale && !!orderKey(job.orderNumber)
      if (noOrder) next.orderNumber = job.orderNumber
      // Order and model say which job this is: with several phones joined here, one of them can't change it for all.
      if (base || alone) {
        if (!noOrder) await compare('orderNumber', cur.orderNumber, job.orderNumber, () => { next.orderNumber = job.orderNumber }, alone)
        await compare('model', modelKey(cur.jobTypeId, cur.modelId), modelKey(typeId(job.jobTypeId), modelId(job.modelId)), () => { next.jobTypeId = typeId(job.jobTypeId)!; next.modelId = modelId(job.modelId) }, alone)
      }
      // Finished by its sender: whether the job is, is seen at the end, with everything in.
      if (!stale && !finished && job.status !== cur.status && base?.fields.status !== job.status) {
        const further = (JOB_RANK[job.status] ?? 0) > (JOB_RANK[cur.status] ?? 0)
        const holds = !base && job.status === 'waiting_parts' && cur.status === 'in_progress'
        if (further || holds || (base ? base.fields.status === cur.status || (isClosed(base.fields.status) && !isClosed(cur.status)) : newer(job.updatedAt, cur.updatedAt))) {
          next.status = job.status
          next.closedAt = undefined
          next.shippedAt = undefined
          result.changed.push({ field: 'status' })
        } else if (base) result.conflicts.push({ field: 'status' })
      }
      if (job.id !== cur.id && !cur.mergedFrom?.includes(job.id)) next.mergedFrom = [...(cur.mergedFrom ?? []), job.id]
      next.updatedAt = t
      await db.jobs.put(clean(next as unknown as Row) as unknown as Job)
      // Every punch of every phone comes here: only what changed the job itself goes to the history, without each phone's copy of it.
      const bare = (j: Job) => ({ ...j, sources: undefined, updatedAt: undefined })
      if (JSON.stringify(bare(cur)) !== JSON.stringify(bare(next))) await audit(db, 'job', target, 'update', bare(cur), { ...bare(next), mergedFromFile: job.id })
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
      if (finished) { newJob.status = 'in_progress'; delete newJob.closedAt; delete newJob.shippedAt }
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
    // Gripper measurements: the same name on two phones is the same one, unless they disagree on a gripper (both stay, to be seen).
    const byName = new Set<string>()
    const localMeasures = target ? live(await db.measures.where('jobId').equals(jobId).toArray()) : []
    const measured = new Set(localMeasures.filter((l) => tables.measures.some((r) => r.id === l.id)).map((l) => l.id))
    for (const r of tables.measures as unknown as Measure[]) {
      if (localMeasures.some((l) => l.id === r.id)) continue
      const same = localMeasures.find((l) => l.mergedFrom?.includes(r.id)) ??
        (r.deletedAt || (await db.measures.get(r.id))?.jobId === jobId ? undefined : findByName(localMeasures.filter((l) => !measured.has(l.id) && joinValues(l.values, r.values)), r.name))
      if (same) { measured.add(same.id); byName.add(r.id); ids.set(r.id, same.id); existing.set(r.id, same as unknown as Row) }
    }
    for (const n of OWNED) {
      if (n === 'jobStages') continue
      for (const r of tables[n]) {
        if (byName.has(r.id)) continue
        const piece = n === 'jobItems' ? bySerial.get(r.id) : undefined
        if (piece) { ids.set(r.id, piece.id); existing.set(r.id, piece as unknown as Row); continue }
        const cur = (await db.table(n).get(r.id)) as Row | undefined
        if (cur && cur.jobId === jobId) { existing.set(r.id, cur); ids.set(r.id, r.id); continue }
        // The id belongs to another job here (a copy in the trash, or a copy made on purpose): this job uses an id
        // derived from both, the same every time, so a re-send updates that row instead of adding it again.
        const mine = alias(r.id)
        // Looked up even when the id is free: emptying the trash frees it, and the row is still here under the derived one.
        const prev = (await db.table(n).get(mine)) as Row | undefined
        if (prev) existing.set(r.id, prev)
        ids.set(r.id, cur || prev ? mine : r.id)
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
        if (me && e.personId === me) { delete e.shift; delete e.help }
        // A session still open on the other device is closed when the file was made: nobody here is punched in on it.
        if (e.endAt === undefined && !e.deletedAt) { e.endAt = Math.max(Number(e.startAt), payload.createdAt); result.closedSessions++ }
        return e
      },
      itemSheets: (r) => ({ ...r, jobItemId: own(r.jobItemId) }),
      laserMarks: (r) => ({ ...r, jobItemId: own(r.jobItemId) }),
      photos: (r) => ({ ...r, jobItemId: own(r.jobItemId), jobStageId: own(r.jobStageId), laserMarkId: own(r.laserMarkId), measureId: own(r.measureId), modelId: modelId(r.modelId) }),
      checklistResults: (r) => ({ ...r, templateId: str(r.templateId) ? map.checklistTemplates.get(r.templateId as string) ?? r.templateId : r.templateId, jobStageId: own(r.jobStageId) }),
      parts: (r) => r,
      approvals: (r) => r,
      torqueMeasurements: (r) => r,
      measures: (r) => r,
    }
    let reopened = false
    const times: NonNullable<JobSource['times']> = {}
    // Their phone can only have undone, since its last file, what was minutes old then. Anything older that is missing
    // or goes back (e.g. an old backup restored there) stays as it is here. What was corrected here stays too.
    const undoable = (id: string, updatedAt: unknown) => {
      const was = base?.times?.[id]
      return !!was && !stale && was.u === updatedAt && was.u > base!.at - UNDO_WINDOW_MS
    }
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
        if (n === 'measures' && cur && !cur.deletedAt && (byName.has(r.id) || (cur.mergedFrom as string[] | undefined)?.length)) {
          if (r.deletedAt) continue
          // Measured on two phones: each one's grippers stay, and what one of them corrected later is taken.
          const mine = cur as unknown as Measure, theirs = r as unknown as Measure
          const later = Number(theirs.updatedAt ?? 0) > Number(mine.updatedAt ?? 0)
          const values = joinValues(mine.values, theirs.values, later ? 'theirs' : 'mine')!
          const name = later && !byName.has(r.id) ? theirs.name : mine.name
          const from = mine.mergedFrom ?? []
          const known = !byName.has(r.id) || from.includes(r.id)
          if (known && name === mine.name && JSON.stringify(values) === JSON.stringify(mine.values)) continue
          await table.put({ ...mine, name, values, mergedFrom: known ? from : [...from, r.id], updatedAt: Math.max(Number(theirs.updatedAt ?? 0), Number(mine.updatedAt ?? 0)) })
          result.updated++
          continue
        }
        if (cur && n === 'timeEntries') {
          const mine = cur as unknown as TimeEntry
          // Running on this very phone: whatever came back from the lead, only its owner stops it.
          if (me && mine.personId === me && !mine.deletedAt && mine.endAt === undefined) continue
          const was = base?.times?.[id]
          const v = r.deletedAt ? '' : `${Number(r.startAt)}-${r.endAt === undefined ? '' : Number(r.endAt)}`
          const counted = result.closedSessions
          const theirs = r.deletedAt ? undefined : fix.timeEntries({ ...r }) as unknown as TimeEntry
          result.closedSessions = counted
          const same = Number(r.updatedAt ?? 0) === Number(mine.updatedAt ?? 0)
          // Corrected or deleted here since that phone's last file (and that phone doesn't have the correction): it stays.
          const touched = !same && (was ? mine.updatedAt !== was.u : !!mine.deletedAt && !!theirs)
          if (theirs?.shift && !stale && !mine.deletedAt && JSON.stringify(theirs.shift) !== JSON.stringify(mine.shift)) await table.update(id, { shift: theirs.shift })
          // Marked as help, or not any more, after that time was sent: the session itself has not changed.
          if (theirs && r.personId === sender && !stale && !mine.deletedAt && JSON.stringify(theirs.help) !== JSON.stringify(mine.help)) await table.update(id, { help: theirs.help })
          if (touched) {
            const differs = theirs ? !!mine.deletedAt || theirs.startAt !== mine.startAt || theirs.endAt !== mine.endAt : !mine.deletedAt
            if (differs && !stale && was?.v !== v) result.kept.push({
              person: people.get(mine.personId ?? '') ?? '', startAt: mine.startAt,
              mine: mine.deletedAt ? undefined : [mine.startAt, mine.endAt ?? t], theirs: theirs && [theirs.startAt, theirs.endAt ?? t],
            })
            times[id] = { u: was?.u ?? -1, v }
            continue
          }
          // Joined to the wrong person before (the same name): it goes to theirs.
          if (theirs && same && !stale && theirs.personId && theirs.personId !== mine.personId) await table.update(id, { personId: theirs.personId })
          // Changed here before this was remembered: as good as corrected.
          times[id] = { u: !was && Number(mine.updatedAt ?? 0) > Number(r.updatedAt ?? 0) ? -1 : Math.max(Number(mine.updatedAt ?? 0), Number(r.updatedAt ?? 0)), v }
        }
        if (cur) {
          // Still punched in on that phone, as in the last file: the row there has not changed, but the work went on.
          if (n === 'timeEntries' && !r.deletedAt && !cur.deletedAt && r.endAt === undefined && r.updatedAt === cur.updatedAt && Number(cur.endAt ?? 0) < payload.createdAt) {
            await table.update(id, { endAt: payload.createdAt })
            result.updated++
            continue
          }
          // Undone on that phone after its last file: the row went back to how it was, with its older date.
          const undone = n === 'timeEntries' && undoable(id, cur.updatedAt) && Number(r.updatedAt ?? 0) < Number(cur.updatedAt ?? 0)
          if (undone) times[id]!.u = Number(r.updatedAt ?? 0)
          else if (Number(r.updatedAt ?? 0) <= Number(cur.updatedAt ?? 0)) continue
          if (r.deletedAt) await table.update(id, { deletedAt: r.deletedAt, updatedAt: r.updatedAt })
          else await table.put(clean({ ...fix[n](r), id, jobId }))
          result.updated++
          continue
        }
        if (r.deletedAt) continue
        const row: Row = clean({ ...fix[n](r), id, jobId })
        if (n === 'timeEntries') times[id] = { u: Number(r.updatedAt ?? 0), v: `${Number(r.startAt)}-${r.endAt === undefined ? '' : Number(r.endAt)}` }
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
    // Undone there after its last file: it is not in this one.
    for (const id of Object.keys(base?.times ?? {})) if (!times[id]) {
      const cur = await db.timeEntries.get(id)
      if (cur && !cur.deletedAt && undoable(id, cur.updatedAt)) { await db.timeEntries.update(id, { deletedAt: t, updatedAt: t }); result.updated++ }
    }
    // Stages finished by different technicians: once every stage is done here, the job is ready for testing, as when punching.
    const after = await db.jobs.get(jobId)
    const stages = live(await db.jobStages.where('jobId').equals(jobId).toArray())
    if (after && (after.status === 'received' || after.status === 'in_progress') && stages.length && stages.every((s) => s.status === 'done' || s.status === 'skipped'))
      await db.jobs.update(jobId, { status: 'testing', updatedAt: t })
    // A stage reopened by the technician: a job that was ready for testing is being worked on again.
    else if (after?.status === 'testing' && reopened) await db.jobs.update(jobId, { status: 'in_progress', updatedAt: t })
    const who = payload.from ?? (cats.people.length === 1 ? str(cats.people[0]!.name) : undefined)
    const personId = sender && map.people.get(sender)
    if (after && finished && !stale && base?.fields.status !== job.status) {
      const now = (await db.jobs.get(jobId))!
      const left = now.timingMode === 'stages' ? stages.filter((s) => s.status === 'pending' || s.status === 'active').length : 0
      const others = Object.entries(now.sources ?? {}).filter(([k, s]) => k !== job.id && !s.deleted && !isClosed(s.fields.status)).map(([, s]) => s.who ?? '')
      const running = (await db.timeEntries.where('jobId').equals(jobId).toArray()).some((e) => !e.deletedAt && e.endAt === undefined)
      if (JOB_RANK[job.status] > JOB_RANK[now.status]) {
        if (left || others.length || running) result.part = { name: who ?? '', stages: left, others: others.filter(Boolean) }
        else {
          await db.jobs.update(jobId, { status: job.status, closedAt: now.closedAt ?? job.closedAt ?? t, ...(job.status === 'shipped' ? { shippedAt: now.shippedAt ?? job.shippedAt ?? t } : {}), updatedAt: t })
          if (target) result.changed.push({ field: 'status' })
        }
      }
    }
    if (after && orderKey(after.orderNumber)) {
      const twin = live(await db.jobs.toArray()).find((j) => j.id !== jobId && orderKey(j.orderNumber) === orderKey(after.orderNumber) && modelKey(j.jobTypeId, j.modelId) === modelKey(after.jobTypeId, after.modelId))
      if (twin) result.twin = twin.id
    }
    if (before && isClosed(before.status)) {
      const ms = (await worked(jobId)) - before.ms
      if (ms >= 60_000) result.late = { status: before.status as 'done' | 'shipped', ms }
    }
    if (personId && personId !== me && payload.sender?.shift && !stale) {
      const p = await db.people.get(personId)
      if (p && JSON.stringify(p.shift) !== JSON.stringify(payload.sender.shift)) await db.people.update(personId, { shift: payload.sender.shift, updatedAt: t })
    }
    // Renamed on their phone (1.66). A name the lead wrote here stays: it is not one their phone ever said.
    if (personId && personId !== me && who && !stale) {
      const p = await db.people.get(personId)
      const said = !p || p.name === who ? [] : (await db.jobs.toArray()).flatMap((j) => Object.values(j.sources ?? {})).filter((s) => s.personId === personId)
      if (p && said.some((s) => s.who === p.name) && said.every((s) => s.at <= payload.createdAt) && !findByName(live(await db.people.toArray()).filter((x) => x.id !== personId), who))
        await db.people.update(personId, { name: who, updatedAt: t })
    }
    if (after && !stale) {
      const fields: JobSource['fields'] = {
        status: job.status, orderNumber: job.orderNumber, model: modelKey(typeId(job.jobTypeId), modelId(job.modelId)),
        customerId: str(job.customerId) ? map.customers.get(job.customerId!) : undefined,
        ...Object.fromEntries(JOB_FIELDS.map((k) => [k, job[k]])),
      }
      const since = sender && (tables.timeEntries as unknown as TimeEntry[]).find((e) => !e.deletedAt && e.kind === 'work' && e.endAt === undefined && e.personId === sender)?.startAt
      const sent = Object.fromEntries(live(tables.jobStages).map((r) => [ids.get(r.id)!, r.status as JobStage['status']]))
      await db.jobs.update(jobId, { sources: { ...after.sources, [job.id]: { at: payload.createdAt, fields, stages: sent, times, ...(who ? { who } : {}), ...(personId ? { personId } : {}), ...(since ? { since } : {}), ...(payload.help ? { help: payload.help } : {}) } } })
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
  `rotempo-trabajo-${[job.orderNumber || dayKey(job.receivedAt), who].filter(Boolean).join('-').replace(/[^\w.-]+/g, '_')}${JOB_SHARE_EXT}`

/** "rotempo-3-trabajos-Ana.rtjob": several jobs in one file. */
export const jobShareBundleName = (n: number, who?: string) => `rotempo-${n}-trabajos${who ? `-${who.replace(/[^\w.-]+/g, '_')}` : ''}${JOB_SHARE_EXT}`
