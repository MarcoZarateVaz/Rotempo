import type { RotempoDB } from '../../data/db'
import type { CatalogItem, Job } from '../../domain/types'
import { decimalHours } from '../../domain/time'
import { effectiveMs, sumEffective, waitingMs } from '../../domain/worktime'
import { describe, perPieceTotals } from '../../domain/stats'
import { BUILTIN_FIELDS, average } from '../../domain/sheets'
import { TORQUE_VALUE_KEYS, limitsOf, rowMode } from '../../domain/torque'
import { groupOfRow, groupTitle, jobGroups, totalQuantity } from '../../domain/jobGroups'

export interface ReportFilter { from?: number; to?: number }

/** Everything an export needs, read once. Deleted rows are dropped. */
export async function loadReportData(db: RotempoDB, f: ReportFilter = {}) {
  const appSettings = await db.settings.get('app')
  const live = <T extends { deletedAt?: number }>(a: T[]) => a.filter((x) => !x.deletedAt)
  const jobs = live(await db.jobs.toArray())
    .filter((j) => (f.from === undefined || j.receivedAt >= f.from) && (f.to === undefined || j.receivedAt <= f.to))
    .sort((a, b) => a.receivedAt - b.receivedAt)
  const ids = new Set(jobs.map((j) => j.id))
  const inJobs = <T extends { jobId: string; deletedAt?: number }>(a: T[]) => live(a).filter((x) => ids.has(x.jobId))
  return {
    jobs,
    stages: inJobs(await db.jobStages.toArray()).sort((a, b) => a.order - b.order),
    entries: inJobs(await db.timeEntries.toArray()).sort((a, b) => a.startAt - b.startAt),
    items: inJobs(await db.jobItems.toArray()),
    sheets: inJobs(await db.itemSheets.toArray()),
    parts: inJobs(await db.parts.toArray()),
    approvals: inJobs(await db.approvals.toArray()),
    torque: inJobs(await db.torqueMeasurements.toArray()).sort((a, b) => a.createdAt - b.createdAt),
    reasons: await db.pauseReasons.toArray(),
    people: await db.people.toArray(),
    schedule: appSettings?.workSchedule,
    fields: live(await db.sheetFields.toArray()),
    catalogs: {
      jobTypes: await db.jobTypes.toArray(),
      models: await db.models.toArray(),
      stages: await db.stageTemplates.toArray(),
      customers: await db.customers.toArray(),
    },
  }
}
export type ReportData = Awaited<ReturnType<typeof loadReportData>>

/** Names and words the export needs; supplied by the UI so the output follows the chosen language. */
export interface ReportCtx {
  company: boolean
  now: number
  t: (k: string, o?: Record<string, unknown>) => string
  jobType: (id?: string) => string
  model: (id?: string) => string
  stage: (templateId?: string) => string
  reason: (id?: string) => string
  customer: (id?: string) => string
}

type TFn = (k: string, o?: Record<string, unknown>) => string

/** Name lookups in a given language (the report language can differ from the screen's). */
export function makeCtx(data: ReportData, t: TFn, company: boolean, now = Date.now()): ReportCtx {
  const cat = (kind: string, i?: CatalogItem) => (!i ? '' : i.name || (i.builtinKey ? t(`seed.${kind}.${i.builtinKey}`) : ''))
  const c = data.catalogs
  return {
    company, now, t,
    jobType: (id) => cat('jobTypes', c.jobTypes.find((x) => x.id === id)),
    model: (id) => c.models.find((x) => x.id === id)?.name ?? '',
    stage: (id) => cat('stages', c.stages.find((x) => x.id === id)),
    reason: (id) => cat('pauseReasons', data.reasons.find((x) => x.id === id)),
    customer: (id) => c.customers.find((x) => x.id === id)?.name ?? '',
  }
}

type Cell = string | number | Date | boolean | null
export type Table = Cell[][]

const d = (ms?: number) => (ms ? new Date(ms) : null)
const h = (ms: number) => Math.round(decimalHours(ms) * 100) / 100

/** Builds the workbook as plain tables (testable without SheetJS). */
export function buildWorkbookTables(data: ReportData, c: ReportCtx): Record<string, Table> {
  const { t } = c
  const nonWorking = new Set(data.reasons.filter((r) => r.category === 'nonWorking').map((r) => r.id))
  const jobById = new Map(data.jobs.map((j) => [j.id, j]))
  const ref = (j?: Job) => (j ? j.orderNumber || `${c.jobType(j.jobTypeId)} ${new Date(j.receivedAt).toISOString().slice(0, 10)}` : '')
  const out: Record<string, Table> = {}

  const jobHead = [
    ...(c.company ? [t('jobs.orderNumber'), t('jobs.customer')] : []),
    t('jobs.type'), t('jobs.model'), t('jobs.quantity'), t('jobs.otherGroups'), t('jobs.status'), t('jobs.receivedAt'), t('jobs.dueAt'), t('excel.closedAt'),
    t('excel.workH'), t('excel.waitH'), t('excel.perPieceH'), t('jobs.isRework'), t('jobs.notes'),
  ]
  out[t('excel.sheetJobs')] = [jobHead, ...data.jobs.map((j) => {
    const es = data.entries.filter((e) => e.jobId === j.id)
    const work = sumEffective(es, c.now, data.schedule, (e) => e.kind === 'work')
    const wait = es.filter((e) => e.kind === 'pause' && !nonWorking.has(e.pauseReasonId ?? '')).reduce((a, e) => a + waitingMs(e, c.now, data.schedule), 0)
    return [
      ...(c.company ? [j.orderNumber ?? '', c.customer(j.customerId)] : []),
      c.jobType(j.jobTypeId), c.model(j.modelId), j.quantity, jobGroups(j).slice(1).map((g) => groupTitle(g, c)).join(' + '),
      t(`status.${j.status}`), d(j.receivedAt), d(j.dueAt), d(j.closedAt),
      h(work), h(wait), h(work / Math.max(1, totalQuantity(j))), j.isRework ? t('common.yes') : '', j.notes ?? '',
    ]
  })]

  out[t('excel.sheetStages')] = [
    [t('excel.job'), t('sessions.stage'), t('jobs.stageStatus'), t('excel.workH')],
    ...data.stages.map((s) => [ref(jobById.get(s.jobId)), c.stage(s.stageTemplateId), t(`stageStatus.${s.status}`), h(sumEffective(data.entries, c.now, data.schedule, (e) => e.kind === 'work' && e.jobStageId === s.id))]),
  ]

  const stageName = new Map(data.stages.map((s) => [s.id, c.stage(s.stageTemplateId)]))
  out[t('excel.sheetSessions')] = [
    [t('excel.job'), t('sessions.stage'), t('sessions.person'), t('excel.kind'), t('excel.reason'), t('sessions.start'), t('sessions.end'), t('excel.hours'), t('punch.overtime'), t('excel.source'), t('sessions.note')],
    ...data.entries.map((e) => [
      ref(jobById.get(e.jobId)), stageName.get(e.jobStageId ?? '') ?? '', data.people.find((p) => p.id === e.personId)?.name ?? '', e.kind === 'work' ? t('sessions.work') : t('excel.pause'),
      e.kind === 'pause' ? c.reason(e.pauseReasonId) : '', d(e.startAt), d(e.endAt), h(e.kind === 'work' ? effectiveMs(e, c.now, data.schedule) : waitingMs(e, c.now, data.schedule)), e.overtime ? t('common.yes') : '',
      e.source === 'manual' ? t('sessions.manual') : t('excel.timer'), e.note ?? '',
    ]),
  ]

  if (c.company) {
    out[t('excel.sheetParts')] = [
      [t('excel.job'), t('parts.number'), t('parts.description'), t('parts.quantity'), t('parts.deliveredCorrect'), t('parts.errorReason'), t('parts.waitMin')],
      ...data.parts.map((p) => [ref(jobById.get(p.jobId)), p.partNumber, p.description ?? '', p.quantity, p.deliveredCorrect ? t('common.yes') : t('common.no'), p.errorReason ?? '', p.waitMinutes ?? null]),
    ]
    const keys = [...new Set(data.sheets.flatMap((s) => Object.keys(s.values)))]
    const label = (k: string) => {
      const custom = data.fields.find((f) => f.key === k)
      if (custom?.label) return custom.label
      const b = BUILTIN_FIELDS.find((f) => f.key === k)
      return b?.builtinKey ? t(`sheets.field.${b.builtinKey}`) : k
    }
    const serial = new Map(data.items.map((i) => [i.id, i.serialNumber ?? '']))
    out[t('excel.sheetSheets')] = [
      [t('excel.job'), t('jobs.serial'), t('excel.phase'), ...keys.map(label), t('excel.readings'), t('sheets.average'), t('sheets.unitLabel')],
      ...data.sheets.map((s) => [
        ref(jobById.get(s.jobId)), serial.get(s.jobItemId) ?? '', s.phase === 'arrival' ? t('sheets.arrival') : t('sheets.departure'),
        ...keys.map((k) => s.values[k] ?? ''), s.torqueReadings.join(' / '), average(s.torqueReadings), s.torqueReadings.length ? t(`sheets.unit.${s.torqueUnit}`) : '',
      ]),
    ]
  }

  const totals = perPieceTotals({ jobs: data.jobs, stages: data.stages, entries: data.entries, people: data.people, schedule: data.schedule }, {}, c.now)
  const groups = new Map<string, { job: Job; v: number[] }>()
  for (const r of totals) {
    const k = `${r.job.jobTypeId}|${r.job.modelId ?? ''}`
    ;(groups.get(k) ?? groups.set(k, { job: r.job, v: [] }).get(k)!).v.push(r.perPiece)
  }
  out[t('excel.sheetAverages')] = [
    [t('jobs.type'), t('jobs.model'), 'n', t('stats.mean'), t('stats.median'), t('stats.min'), t('stats.max')],
    ...[...groups.values()].map(({ job, v }) => {
      const s = describe(v)!
      return [c.jobType(job.jobTypeId), c.model(job.modelId), s.n, h(s.mean), h(s.median), h(s.min), h(s.max)]
    }),
  ]
  if (data.torque.length) {
    const rowNo = new Map<string, number>()
    out[t('excel.sheetTorque')] = [
      [t('excel.job'), t('torque.conditions'), t('torque.modeLabel'), t('jobs.groupShort'), '#', t('torque.piece'), t('torque.head'), t('torque.controllerSn'),
        ...TORQUE_VALUE_KEYS.map((k) => `${t(`torque.${k}`)} (${t('torque.unit')})`),
        `${t('torque.value')} (${t('torque.unitLbFt')})`, `${t('torque.target')} (${t('torque.unitLbFt')})`,
        `${t('torque.limit')} (${t('torque.unit')})`, `${t('torque.devLimit')} (${t('torque.unit')})`, t('torque.ok'), t('torque.note')],
      ...data.torque.map((m) => {
        const job = jobById.get(m.jobId)
        const mode = rowMode(m)
        const groups = job ? jobGroups(job) : []
        const g = groups.find((x) => x.id === groupOfRow(m, groups))
        const key = `${m.jobId}|${g?.id ?? ''}|${mode}` // numbered per job, group and table, as in the PDF
        const n = (rowNo.get(key) ?? 0) + 1
        rowNo.set(key, n)
        return [ref(job), job?.torqueTestNote ?? '', t(`torque.mode.${mode}`), g && groups.length > 1 ? groupTitle(g, c) : '', n, m.spindle, m.head ?? '', m.controllerSn ?? '', ...TORQUE_VALUE_KEYS.map((k) => m[k] ?? null), m.value ?? null, m.target ?? null,
          ...(mode === 'machine' ? (() => { const l = limitsOf(m); return [l.limit ?? null, l.dev ?? null] })() : [null, null]),
          m.ok === false ? t('common.no') : t('common.yes'),
          m.note ?? '']
      }),
    ]
  }
  return out
}

/** Writes the tables to an .xlsx file. SheetJS is loaded on demand (bundled, never from a CDN). */
export async function exportXlsx(tables: Record<string, Table>, fileName: string) {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  for (const [name, rows] of Object.entries(tables)) {
    const ws = XLSX.utils.aoa_to_sheet(rows, { cellDates: true, dateNF: 'ddd yyyy-mm-dd hh:mm' })
    ws['!cols'] = (rows[0] ?? []).map((_, i) => ({ wch: Math.min(40, Math.max(10, ...rows.slice(0, 50).map((r) => String(r[i] ?? '').length))) }))
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31))
  }
  XLSX.writeFile(wb, fileName, { compression: true })
}
