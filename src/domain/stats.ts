import type { Job, JobStage, Person, TimeEntry, WorkSchedule } from './types'
import { effectiveMs, elapsedEffective, waitingMs } from './worktime'

export interface Stat {
  n: number
  mean: number
  median: number
  min: number
  max: number
  p25: number
  p75: number
}

export function describe(values: number[]): Stat | null {
  if (!values.length) return null
  const v = [...values].sort((a, b) => a - b)
  const q = (p: number) => {
    const i = (v.length - 1) * p
    const lo = Math.floor(i)
    const hi = Math.ceil(i)
    return v[lo]! + (v[hi]! - v[lo]!) * (i - lo)
  }
  return {
    n: v.length,
    mean: v.reduce((a, b) => a + b, 0) / v.length,
    median: q(0.5),
    min: v[0]!,
    max: v[v.length - 1]!,
    p25: q(0.25),
    p75: q(0.75),
  }
}

export interface StatsInput {
  jobs: Job[]
  stages: JobStage[]
  entries: TimeEntry[]
  /** People, to leave out those whose hours do not count (area leads, managers). */
  people?: Person[]
  /** Work schedule: only time inside it (plus marked overtime) counts. Omitted = raw time. */
  schedule?: WorkSchedule
}

export interface StatsFilter {
  from?: number
  to?: number
  jobTypeId?: string
  modelId?: string
  /** Exclude jobs/stages marked as rework or special (default true). */
  excludeFlagged?: boolean
  /** Only finished jobs (done/shipped) count for job totals (default true). */
  finishedOnly?: boolean
}

const FINISHED = new Set(['done', 'shipped'])

function eligibleJobs(input: StatsInput, f: StatsFilter): Job[] {
  const excl = f.excludeFlagged ?? true
  const fin = f.finishedOnly ?? true
  return input.jobs.filter(
    (j) =>
      !j.deletedAt &&
      (!f.jobTypeId || j.jobTypeId === f.jobTypeId) &&
      (!f.modelId || j.modelId === f.modelId) &&
      (f.from === undefined || j.receivedAt >= f.from) &&
      (f.to === undefined || j.receivedAt <= f.to) &&
      (!excl || (!j.isRework && !j.excludeFromStats)) &&
      (!fin || FINISHED.has(j.status)),
  )
}

/** Work entries whose hours count toward averages (legacy entries without a person count). */
function countingWork(input: StatsInput): TimeEntry[] {
  const skip = new Set((input.people ?? []).filter((p) => !p.countsForStats).map((p) => p.id))
  return input.entries.filter((e) => !e.deletedAt && e.kind === 'work' && !(e.personId && skip.has(e.personId)))
}

const groupBy = <K>(entries: TimeEntry[], key: (e: TimeEntry) => K | undefined) => {
  const m = new Map<K, TimeEntry[]>()
  for (const e of entries) {
    const k = key(e)
    if (k === undefined) continue
    ;(m.get(k) ?? m.set(k, []).get(k)!).push(e)
  }
  return m
}

/**
 * Jobs with a stage marked "Lo hizo otro" that nobody sent time for: their total is short by an unknown
 * amount, so they stay out of the job averages (the stage averages already skip stages without time).
 */
export function jobsMissingTime(input: Pick<StatsInput, 'stages' | 'entries'>): Set<string> {
  const worked = new Set(input.entries.filter((e) => !e.deletedAt && e.kind === 'work' && e.jobStageId).map((e) => e.jobStageId))
  return new Set(input.stages.filter((s) => !s.deletedAt && s.status === 'done' && s.byOther && !worked.has(s.id)).map((s) => s.jobId))
}

const manHours = (entries: TimeEntry[], now: number, s?: WorkSchedule) => entries.reduce((a, e) => a + effectiveMs(e, now, s), 0)

/** Man-hours per piece for each eligible job (ms). */
export function perPieceTotals(input: StatsInput, f: StatsFilter, now = Date.now()): Array<{ job: Job; perPiece: number }> {
  const entries = groupBy(countingWork(input), (e) => e.jobId)
  const missing = jobsMissingTime(input)
  return eligibleJobs(input, f)
    .filter((job) => !missing.has(job.id))
    .map((job) => ({ job, perPiece: manHours(entries.get(job.id) ?? [], now, input.schedule) / Math.max(1, job.quantity) }))
    .filter((r) => r.perPiece > 0)
}

export const totalStats = (input: StatsInput, f: StatsFilter, now = Date.now()) =>
  describe(perPieceTotals(input, f, now).map((r) => r.perPiece))

/** One finished stage of an eligible job with the counting sessions on it. */
interface StageSample {
  job: Job
  stage: JobStage
  entries: TimeEntry[]
  /** Distinct people (legacy entries without a person count as one). */
  crew: number
}

function stageSamples(input: StatsInput, f: StatsFilter): StageSample[] {
  const excl = f.excludeFlagged ?? true
  const jobs = new Map(eligibleJobs(input, { ...f, finishedOnly: false }).filter((j) => j.timingMode === 'stages').map((j) => [j.id, j]))
  const byStage = groupBy(countingWork(input), (e) => e.jobStageId)
  const out: StageSample[] = []
  for (const stage of input.stages) {
    const job = jobs.get(stage.jobId)
    if (!job || stage.deletedAt || stage.status !== 'done' || (excl && stage.excludeFromStats)) continue
    const entries = byStage.get(stage.id) ?? []
    if (!entries.length) continue
    const crew = new Set(entries.map((e) => e.personId ?? '·')).size
    out.push({ job, stage, entries, crew })
  }
  return out
}

export interface StageStat {
  /** Elapsed time per piece (the team working side by side counts once). */
  elapsed: Stat
  /** Man-hours per piece (everyone's time added up). */
  manHours: Stat
  /** Average number of people on the stage. */
  crew: number
}

function collect(samples: StageSample[], now: number, s?: WorkSchedule): StageStat | null {
  const el: number[] = []
  const mh: number[] = []
  for (const x of samples) {
    const q = Math.max(1, x.job.quantity)
    const e = elapsedEffective(x.entries, now, s) / q
    const m = manHours(x.entries, now, s) / q
    if (m <= 0) continue
    el.push(e)
    mh.push(m)
  }
  const elapsed = describe(el)
  const manH = describe(mh)
  if (!elapsed || !manH) return null
  return { elapsed, manHours: manH, crew: samples.reduce((a, x) => a + x.crew, 0) / samples.length }
}

/** Per-stage, per-piece stats by stage template. Jobs timed as "total only" never count here. */
export function stageStats(input: StatsInput, f: StatsFilter, now = Date.now()): Map<string, StageStat> {
  const out = new Map<string, StageStat>()
  const byTpl = new Map<string, StageSample[]>()
  for (const x of stageSamples(input, f)) (byTpl.get(x.stage.stageTemplateId) ?? byTpl.set(x.stage.stageTemplateId, []).get(x.stage.stageTemplateId)!).push(x)
  for (const [k, v] of byTpl) {
    const st = collect(v, now, input.schedule)
    if (st) out.set(k, st)
  }
  return out
}

/** Man-hours per piece of every finished stage with time on it, by stage template. */
export function stageHours(input: StatsInput, f: StatsFilter, now = Date.now()): Map<string, Array<{ jobId: string; perPiece: number }>> {
  const out = new Map<string, Array<{ jobId: string; perPiece: number }>>()
  for (const x of stageSamples(input, f)) {
    const perPiece = manHours(x.entries, now, input.schedule) / Math.max(1, x.job.quantity)
    const tpl = x.stage.stageTemplateId
    if (perPiece > 0) (out.get(tpl) ?? out.set(tpl, []).get(tpl)!).push({ jobId: x.job.id, perPiece })
  }
  return out
}

/** Per-stage stats split by team size: stageTemplateId -> crew size -> stats. */
export function crewStats(input: StatsInput, f: StatsFilter, now = Date.now()): Map<string, Map<number, StageStat>> {
  const out = new Map<string, Map<number, StageStat>>()
  const groups = new Map<string, StageSample[]>()
  for (const x of stageSamples(input, f)) {
    const k = `${x.stage.stageTemplateId}|${x.crew}`
    ;(groups.get(k) ?? groups.set(k, []).get(k)!).push(x)
  }
  for (const [k, v] of groups) {
    const [tpl = '', crew = '1'] = k.split('|')
    const st = collect(v, now, input.schedule)
    if (!st) continue
    ;(out.get(tpl) ?? out.set(tpl, new Map()).get(tpl)!).set(Number(crew), st)
  }
  return out
}

/** Individual man-hours per piece: personId -> stageTemplateId -> stats (one value per stage worked). */
export function personStageStats(input: StatsInput, f: StatsFilter, now = Date.now()): Map<string, Map<string, Stat>> {
  const values = new Map<string, Map<string, number[]>>()
  for (const x of stageSamples(input, f)) {
    const q = Math.max(1, x.job.quantity)
    for (const [pid, list] of groupBy(x.entries, (e) => e.personId)) {
      const ms = manHours(list, now, input.schedule) / q
      if (ms <= 0) continue
      const byTpl = values.get(pid) ?? values.set(pid, new Map()).get(pid)!
      ;(byTpl.get(x.stage.stageTemplateId) ?? byTpl.set(x.stage.stageTemplateId, []).get(x.stage.stageTemplateId)!).push(ms)
    }
  }
  const out = new Map<string, Map<string, Stat>>()
  for (const [pid, byTpl] of values) {
    const m = new Map<string, Stat>()
    for (const [tpl, v] of byTpl) m.set(tpl, describe(v)!)
    out.set(pid, m)
  }
  return out
}

/** Waiting time (working hours only) by reason for the filtered jobs, largest first. */
export function waitByReason(input: StatsInput, f: StatsFilter, now = Date.now()): Array<{ key: string; value: number }> {
  const jobs = new Set(eligibleJobs(input, { ...f, finishedOnly: false }).map((j) => j.id))
  const m = new Map<string, number>()
  for (const e of input.entries) {
    if (e.deletedAt || e.kind !== 'pause' || !jobs.has(e.jobId)) continue
    const k = e.pauseReasonId ?? ''
    m.set(k, (m.get(k) ?? 0) + waitingMs(e, now, input.schedule))
  }
  return [...m].map(([key, value]) => ({ key, value })).filter((b) => b.value > 0).sort((a, b) => b.value - a.value)
}

export interface Estimate {
  estimate: number
  low: number
  high: number
  basedOn: number
  source: 'model' | 'type' | 'none'
}

/**
 * Estimated man-hours for `quantity` pieces of a model: median per piece × qty,
 * range from the 25th to 75th percentile (min–max when fewer than 4 records).
 * Falls back to the job type when the model has no history.
 */
export function estimate(input: StatsInput, jobTypeId: string, modelId: string | undefined, quantity: number, now = Date.now()): Estimate {
  const q = Math.max(1, quantity)
  const fromStat = (s: Stat, source: Estimate['source']): Estimate => {
    const wide = s.n < 4
    return { estimate: s.median * q, low: (wide ? s.min : s.p25) * q, high: (wide ? s.max : s.p75) * q, basedOn: s.n, source }
  }
  const m = modelId ? totalStats(input, { jobTypeId, modelId }, now) : null
  if (m) return fromStat(m, 'model')
  const t = totalStats(input, { jobTypeId }, now)
  if (t) return fromStat(t, 'type')
  return { estimate: 0, low: 0, high: 0, basedOn: 0, source: 'none' }
}
