import type { RotempoDB } from './db'
import { newId } from './ids'
import { audit } from './audit'
import { decodeValue, encodeValue, gunzip, gzip } from './backup'
import { splitLegacyGroups } from './legacyGroups'
import { repairJobDates } from './repairJobDates'
import type { Job, Person } from '../domain/types'

/**
 * Sharing ONE job with another device (1.30): its stages, sessions, waits, photos, sheets, parts,
 * checklists, approval and torque readings, in a small .rtjob file (gzip JSON, not encrypted:
 * it is meant to be sent by WhatsApp or e-mail). Importing always adds it as a new job, with new ids,
 * so the same file can be imported twice without touching the original. Types, models, customers,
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
}
export class InvalidJobFileError extends Error { constructor() { super('invalid-job-file') } }

const live = <T extends { deletedAt?: number }>(a: T[]) => a.filter((x) => !x.deletedAt)
const uniq = (a: Array<string | undefined>) => [...new Set(a.filter((x): x is string => !!x))]

export async function buildJobShare(db: RotempoDB, jobId: string): Promise<JobSharePayload> {
  const job = await db.jobs.get(jobId)
  if (!job || job.deletedAt) throw new Error('job-not-found')
  const tables = {} as Record<Owned, Row[]>
  for (const name of OWNED) tables[name] = live(await db.table(name).where('jobId').equals(jobId).toArray()) as Row[]
  const typeIds = uniq([job.jobTypeId, ...(job.extraGroups ?? []).map((g) => g.jobTypeId)])
  const modelIds = uniq([job.modelId, ...(job.extraGroups ?? []).map((g) => g.modelId), ...tables.photos.map((p) => p.modelId as string | undefined)])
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
    job: (await encodeValue(job)) as Row,
    tables: (await encodeValue(tables)) as Record<Owned, Row[]>,
    catalogs: (await encodeValue(catalogs)) as Record<Catalog, Row[]>,
  }
}

export async function jobShareBytes(payload: JobSharePayload): Promise<Uint8Array<ArrayBuffer>> {
  return gzip(new TextEncoder().encode(JSON.stringify(payload)))
}

/** Reads an .rtjob file. A backup (.rtbk) or any other file is refused with InvalidJobFileError. */
export async function readJobShare(bytes: Uint8Array<ArrayBuffer>): Promise<JobSharePayload> {
  let p: JobSharePayload
  try {
    p = JSON.parse(new TextDecoder().decode(await gunzip(bytes))) as JobSharePayload
  } catch { throw new InvalidJobFileError() }
  if (p?.app !== 'rotempo' || p.kind !== 'job' || !p.job?.id || typeof p.tables !== 'object' || typeof p.catalogs !== 'object') throw new InvalidJobFileError()
  return p
}

export interface JobImportResult { jobId: string; newPeople: string[]; newCatalogs: number; closedSessions: number }

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase()

/** Adds the shared job to this device as a new job. Everything in one transaction: all or nothing. */
export async function importJobShare(db: RotempoDB, payload: JobSharePayload): Promise<JobImportResult> {
  const job = decodeValue(payload.job) as Job
  const tables = Object.fromEntries(OWNED.map((n) => [n, (decodeValue(payload.tables[n] ?? []) as Row[]).filter((r) => !r.deletedAt)])) as Record<Owned, Row[]>
  const cats = Object.fromEntries(CATALOGS.map((n) => [n, decodeValue(payload.catalogs[n] ?? []) as Row[]])) as Record<Catalog, Row[]>
  const result: JobImportResult = { jobId: newId(), newPeople: [], newCatalogs: 0, closedSessions: 0 }
  const all = [db.jobs, db.auditLog, ...OWNED.map((n) => db.table(n)), ...CATALOGS.map((n) => db.table(n))]

  await db.transaction('rw', all, async () => {
    const t = Date.now()
    /** id on the other device → id here, per catalog. */
    const map: Record<Catalog, Map<string, string>> = Object.fromEntries(CATALOGS.map((n) => [n, new Map()])) as never
    const match = async (name: Catalog, extra: (r: Row, locals: Row[]) => Row | undefined, prepare: (r: Row) => Row = (r) => r) => {
      const locals = live(await db.table(name).toArray()) as Row[]
      for (const r of cats[name]) {
        const same = locals.find((l) => l.id === r.id) ?? extra(r, locals)
        if (same) { map[name].set(r.id, same.id); continue }
        const add = { ...prepare(r), id: locals.some((l) => l.id === r.id) ? newId() : r.id, createdAt: t, updatedAt: t }
        delete add.deletedAt
        await db.table(name).add(add)
        locals.push(add)
        map[name].set(r.id, add.id)
        if (name === 'people') result.newPeople.push(String(r.name ?? ''))
        else result.newCatalogs++
      }
    }
    const byKeyOrName = (r: Row, locals: Row[]) =>
      (r.builtinKey ? locals.find((l) => l.builtinKey === r.builtinKey) : undefined) ??
      (r.name ? locals.find((l) => !!l.name && norm(l.name) === norm(r.name)) : undefined)
    await match('jobTypes', byKeyOrName)
    await match('stageTemplates', byKeyOrName)
    await match('pauseReasons', byKeyOrName)
    const typeId = (id?: unknown) => (typeof id === 'string' ? map.jobTypes.get(id) ?? id : undefined)
    await match('models', (r, ls) => ls.find((l) => l.jobTypeId === typeId(r.jobTypeId) && norm(l.name) === norm(r.name)), (r) => ({ ...r, jobTypeId: typeId(r.jobTypeId) }))
    await match('customers', (r, ls) => ls.find((l) => norm(l.name) === norm(r.name)))
    await match('people', (r, ls) => ls.find((l) => norm(l.name) === norm(r.name)), (r) => ({ ...(r as unknown as Person), active: false }) as unknown as Row)
    const modelId = (id?: unknown) => (typeof id === 'string' ? map.models.get(id) ?? id : undefined)
    const stageTplId = (id?: unknown) => (typeof id === 'string' ? map.stageTemplates.get(id) ?? id : undefined)
    await match('checklistTemplates', (r, ls) => ls.find((l) => norm(l.name) === norm(r.name)),
      (r) => ({ ...r, jobTypeId: typeId(r.jobTypeId), modelId: modelId(r.modelId), stageTemplateId: stageTplId(r.stageTemplateId) }))

    // Rows of the job: all new ids, references inside the job follow.
    const ids = new Map<string, string>()
    for (const n of OWNED) for (const r of tables[n]) ids.set(r.id, newId())
    const own = (id?: unknown) => (typeof id === 'string' ? ids.get(id) : undefined)
    const clean = <T extends Row>(r: T): T => { const o = { ...r } as T; for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o }

    const newJob: Job = {
      ...job, id: result.jobId, createdAt: t, updatedAt: t,
      jobTypeId: typeId(job.jobTypeId)!, modelId: modelId(job.modelId),
      customerId: typeof job.customerId === 'string' ? map.customers.get(job.customerId) : undefined,
      extraGroups: job.extraGroups?.map((g) => ({ ...g, jobTypeId: typeId(g.jobTypeId)!, modelId: modelId(g.modelId) })),
    }
    delete newJob.deletedAt
    await db.jobs.add(clean(newJob as unknown as Row) as unknown as Job)
    await audit(db, 'job', newJob.id, 'create', undefined, { ...newJob, importedFrom: job.id })

    const fix: Record<Owned, (r: Row) => Row> = {
      jobItems: (r) => r,
      jobStages: (r) => ({ ...r, stageTemplateId: stageTplId(r.stageTemplateId) }),
      timeEntries: (r) => {
        const e: Row = { ...r, jobStageId: own(r.jobStageId), personId: typeof r.personId === 'string' ? map.people.get(r.personId) : undefined, pauseReasonId: typeof r.pauseReasonId === 'string' ? map.pauseReasons.get(r.pauseReasonId) : undefined }
        // A session still open on the other device is closed when the file was made: nobody here is punched in on it.
        if (e.endAt === undefined) { e.endAt = Math.max(Number(e.startAt), payload.createdAt); result.closedSessions++ }
        return e
      },
      itemSheets: (r) => ({ ...r, jobItemId: own(r.jobItemId) }),
      laserMarks: (r) => ({ ...r, jobItemId: own(r.jobItemId) }),
      photos: (r) => ({ ...r, jobItemId: own(r.jobItemId), jobStageId: own(r.jobStageId), laserMarkId: own(r.laserMarkId), modelId: modelId(r.modelId) }),
      checklistResults: (r) => ({ ...r, templateId: typeof r.templateId === 'string' ? map.checklistTemplates.get(r.templateId) ?? r.templateId : r.templateId, jobStageId: own(r.jobStageId) }),
      parts: (r) => r,
      approvals: (r) => r,
      torqueMeasurements: (r) => r,
    }
    for (const n of OWNED) {
      const rows = tables[n].map((r) => clean({ ...fix[n](r), id: ids.get(r.id)!, jobId: result.jobId }))
      if (rows.length) await db.table(n).bulkAdd(rows)
    }
  })
  // A job shared from 1.28-1.32 with several models becomes one job per model here too.
  await splitLegacyGroups(db)
  await repairJobDates(db)
  return result
}

/** "rotempo-trabajo-ORD-1234.rtjob" */
export const jobShareFileName = (job: Pick<Job, 'orderNumber' | 'receivedAt'>) =>
  `rotempo-trabajo-${(job.orderNumber || new Date(job.receivedAt).toISOString().slice(0, 10)).replace(/[^\w.-]+/g, '_')}${JOB_SHARE_EXT}`

