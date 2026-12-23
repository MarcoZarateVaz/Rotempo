import type { RotempoDB } from './db'
import { newId } from './ids'
import { importJobShare, JOB_SHARE_FORMAT, findMergeTarget, type JobSharePayload } from './jobShare'
import { exactName } from '../domain/names'
import type { Job, JobStage } from '../domain/types'

/**
 * "Pasar a un compañero" (1.42, Joker): the FORMAT of a job, so another technician does not type it again. Order,
 * customer, type, model, quantity and stages; never times, photos or measurements. It is small enough to go whole
 * inside a QR code: the other phone only reads it with its camera, with no network. The same text goes in a file
 * when the other person is not there.
 *
 * On the other phone it is a job of its own, with new ids, as if they had typed it: the lead joins both by order and
 * model as always (see jobShare.ts). Stages already finished arrive as "done by" the sender, with no hours; the real
 * time is in the sender's own file.
 */
const HEADER = 'ROTEMPO-FORMATO-1'

/** [stage, status] or, for a stage someone else did, [stage, 'd', who] ('' = nobody knows). Names of the app's own go as #key. */
type StageCode = [ref: string, status: 'p' | 'a' | 's' | 'd', by?: string]
export interface Handoff {
  /** Who passes it on. */
  from: string
  /** Database version of the phone it comes from (1.57). Unset = older, with Polishing before Inspection. */
  v?: number
  order?: string
  customer?: string
  type: string
  model?: string
  qty: number
  /** Timed as a whole, without stages. */
  whole?: true
  rework?: true
  special?: true
  received?: number
  testing?: true
  stages: StageCode[]
  /** The other kinds of piece of the same order (1.43): order, customer and sender are the ones above. */
  more?: Piece[]
}
type Piece = Omit<Handoff, 'from' | 'v' | 'order' | 'customer' | 'more'>

const CODE = { pending: 'p', active: 'a', skipped: 's', done: 'd' } as const
const STATUS = { p: 'pending', a: 'active', s: 'skipped', d: 'done' } as const
const ref = (c?: { builtinKey?: string; name?: string }) => (c?.builtinKey ? `#${c.builtinKey}` : c?.name ?? '')
/** What a type or stage of the file is called: a built-in key or a name typed by hand. */
export const refName = (r: string): { builtinKey?: string; name?: string } => (r.startsWith('#') ? { builtinKey: r.slice(1) } : { name: r })

export async function buildHandoff(db: RotempoDB, jobId: string, from: string): Promise<Handoff> {
  const job = await db.jobs.get(jobId)
  if (!job || job.deletedAt) throw new Error('job-not-found')
  const stages = (await db.jobStages.where('jobId').equals(jobId).sortBy('order')).filter((s) => !s.deletedAt)
  const templates = await db.stageTemplates.bulkGet(stages.map((s) => s.stageTemplateId))
  return {
    from,
    v: db.verno,
    order: job.orderNumber || undefined,
    customer: job.customerId ? (await db.customers.get(job.customerId))?.name : undefined,
    type: ref(await db.jobTypes.get(job.jobTypeId)),
    model: job.modelId ? (await db.models.get(job.modelId))?.name : undefined,
    qty: job.quantity,
    whole: job.timingMode === 'total' || undefined,
    rework: job.isRework || undefined,
    special: job.excludeFromStats || undefined,
    received: job.receivedUnknown ? undefined : job.receivedAt,
    testing: job.status === 'testing' || undefined,
    stages: stages.map((s, i): StageCode => {
      const r = ref(templates[i])
      return s.byOther && s.status === 'done' ? [r, 'd', s.byOther.name ?? ''] : [r, CODE[s.status]]
    }),
  }
}

/** Several kinds of piece of one order go in one code. */
export async function buildOrderHandoff(db: RotempoDB, jobIds: string[], from: string): Promise<Handoff> {
  const [first, ...rest] = await Promise.all(jobIds.map((id) => buildHandoff(db, id, from)))
  if (!first) throw new Error('job-not-found')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return rest.length ? { ...first, more: rest.map(({ from: _f, v: _v, order: _o, customer: _c, ...piece }) => piece) } : first
}

/** Each kind of piece as a hand-off of its own. */
export const handoffPieces = ({ more = [], ...first }: Handoff): Handoff[] => [first, ...more.map((p) => ({ ...p, from: first.from, v: first.v, order: first.order, customer: first.customer }))]

export const handoffText = (h: Handoff) => `${HEADER}\n${JSON.stringify(h)}`

const optional = (v: unknown, type: 'string' | 'number' | 'boolean') => v === undefined || typeof v === type

/** Reads what a code or a file says. Anything that is not a job's format gives undefined. */
export function readHandoff(text: string): Handoff | undefined {
  const s = text.replace(/^\uFEFF/, '').trim()
  if (!s.startsWith(HEADER)) return undefined
  try {
    const h = JSON.parse(s.slice(HEADER.length)) as Handoff
    if (h.more !== undefined && !Array.isArray(h.more)) return undefined
    const valid = (h: Handoff) => typeof h.from === 'string' && typeof h.type === 'string' && !!h.type && Number.isInteger(h.qty) && h.qty > 0 &&
      optional(h.v, 'number') && optional(h.order, 'string') && optional(h.customer, 'string') && optional(h.model, 'string') &&
      (h.received === undefined || Number.isFinite(h.received)) && Array.isArray(h.stages) &&
      h.stages.every((x) => Array.isArray(x) && typeof x[0] === 'string' && !!x[0] && Object.hasOwn(STATUS, x[1]) && optional(x[2] ?? undefined, 'string'))
    return handoffPieces(h).every(valid) ? h : undefined
  } catch { return undefined }
}

/** Finished stages, and the one the job is on. */
export function progress(h: Handoff) {
  const at = h.stages.findIndex((s) => s[1] === 'a')
  const current = at >= 0 ? at : h.stages.findIndex((s) => s[1] === 'p')
  return { current, done: h.stages.flatMap((s, i) => (s[1] === 'd' ? [{ n: i + 1, by: s[2] ?? h.from }] : [])) }
}

/** The same, as a shared job (jobShare.ts) without any time, so types, models, customer and stages are matched the same way. */
function toShare(h: Handoff): JobSharePayload {
  const t = Date.now()
  const row = (extra: object) => ({ id: newId(), createdAt: t, updatedAt: t, ...extra })
  const type = row({ ...refName(h.type), active: true, order: 99 })
  const model = h.model ? row({ jobTypeId: type.id, name: h.model, active: true }) : undefined
  const customer = h.customer ? row({ name: h.customer }) : undefined
  const templates = [...new Set(h.stages.map((s) => s[0]))].map((r, i) => ({ r, row: row({ ...refName(r), active: true, order: 99 + i }) }))
  const started = h.stages.some((s) => s[1] === 'd' || s[1] === 'a')
  const job: Job = {
    ...row({}), jobTypeId: type.id, modelId: model?.id, customerId: customer?.id, orderNumber: h.order, quantity: h.qty,
    status: h.testing ? 'testing' : started ? 'in_progress' : 'received', timingMode: h.whole ? 'total' : 'stages',
    isRework: !!h.rework, excludeFromStats: !!h.special, receivedAt: h.received ?? t, ...(h.received === undefined ? { receivedUnknown: true } : {}),
  }
  const stages = h.stages.map(([r, code, by], i): JobStage => ({
    ...row({}), jobId: job.id, stageTemplateId: templates.find((x) => x.r === r)!.row.id, order: i, status: STATUS[code], excludeFromStats: false,
    ...(code === 'd' ? { byOther: { name: (by ?? h.from) || undefined, at: t } } : {}),
  }))
  const none = { jobItems: [], timeEntries: [], itemSheets: [], laserMarks: [], photos: [], checklistResults: [], parts: [], approvals: [], torqueMeasurements: [], measures: [] }
  return {
    format: JOB_SHARE_FORMAT, app: 'rotempo', kind: 'job', createdAt: t, schemaVersion: h.v ?? 0,
    job: job as unknown as JobSharePayload['job'],
    tables: { ...none, jobStages: stages as unknown as JobSharePayload['tables']['jobStages'] },
    catalogs: {
      jobTypes: [type], models: model ? [model] : [], customers: customer ? [customer] : [], stageTemplates: templates.map((x) => x.row),
      pauseReasons: [], people: [], checklistTemplates: [],
    },
  }
}

/** The job this phone already has with the same order, type and model: it is not added twice. */
export const alreadyHere = async (db: RotempoDB, h: Handoff): Promise<Job | undefined> => (await findMergeTarget(db, toShare(h)))?.job

/** The same for each kind of piece: undefined where it is not here yet. */
export const piecesHere = (db: RotempoDB, h: Handoff): Promise<Array<Job | undefined>> => Promise.all(handoffPieces(h).map((p) => alreadyHere(db, p)))

/** Adds the job to this phone, with its time at zero: one per kind of piece, tied as one card. Gives back the first one's id. */
export async function receiveHandoff(db: RotempoDB, h: Handoff): Promise<string> {
  const ids: string[] = []
  for (const p of handoffPieces(h)) ids.push(await receivePiece(db, p))
  if (ids.length > 1) {
    const setId = (await db.jobs.bulkGet(ids)).find((j) => j?.setId)?.setId ?? newId()
    // createdAt +i keeps the sides in the order they came.
    const t = Date.now()
    for (const [i, id] of ids.entries()) await db.jobs.where('id').equals(id).modify((j) => { if (!j.setId) { j.setId = setId; j.createdAt = Math.max(j.createdAt, t + i) } })
  }
  return ids[0]!
}

async function receivePiece(db: RotempoDB, h: Handoff): Promise<string> {
  const here = await alreadyHere(db, h)
  if (here) return here.id
  const { jobId } = await importJobShare(db, toShare(h), null)
  // No phone's file is behind this job: nobody else has to finish it for it to close.
  await db.jobs.where('id').equals(jobId).modify((j) => { delete j.sources })
  return jobId
}

/** "rotempo-formato-WO-104501.txt" */
export const handoffFile = (h: Handoff) =>
  new File([handoffText(h)], `rotempo-formato-${exactName(h.order || h.model || h.type).replace(/[^\w.-]+/g, '_').toUpperCase()}.txt`, { type: 'text/plain' })
