import type { Job, JobStage, TimeEntry } from './types'
import { sumMs } from './time'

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

const byJob = (entries: TimeEntry[]) => {
  const m = new Map<string, TimeEntry[]>()
  for (const e of entries) if (!e.deletedAt) (m.get(e.jobId) ?? m.set(e.jobId, []).get(e.jobId)!).push(e)
  return m
}

/** Per-piece total work time for each eligible job (ms). */
export function perPieceTotals(input: StatsInput, f: StatsFilter, now = Date.now()): Array<{ job: Job; perPiece: number }> {
  const entries = byJob(input.entries)
  return eligibleJobs(input, f)
    .map((job) => {
      const work = sumMs(entries.get(job.id) ?? [], now, (e) => e.kind === 'work')
      return { job, perPiece: work / Math.max(1, job.quantity) }
    })
    .filter((r) => r.perPiece > 0)
}

export const totalStats = (input: StatsInput, f: StatsFilter, now = Date.now()) =>
  describe(perPieceTotals(input, f, now).map((r) => r.perPiece))

/**
 * Per-stage, per-piece stats. Jobs timed as "total only" never count here.
 * Returns a map stageTemplateId -> Stat.
 */
export function stageStats(input: StatsInput, f: StatsFilter, now = Date.now()): Map<string, Stat> {
  const excl = f.excludeFlagged ?? true
  const jobs = new Map(eligibleJobs(input, { ...f, finishedOnly: false }).filter((j) => j.timingMode === 'stages').map((j) => [j.id, j]))
  const entries = byJob(input.entries)
  const values = new Map<string, number[]>()
  for (const st of input.stages) {
    const job = jobs.get(st.jobId)
    if (!job || st.deletedAt || st.status !== 'done' || (excl && st.excludeFromStats)) continue
    const ms = sumMs(entries.get(job.id) ?? [], now, (e) => e.kind === 'work' && e.jobStageId === st.id)
    if (ms <= 0) continue
    const arr = values.get(st.stageTemplateId) ?? []
    arr.push(ms / Math.max(1, job.quantity))
    values.set(st.stageTemplateId, arr)
  }
  const out = new Map<string, Stat>()
  for (const [k, v] of values) out.set(k, describe(v)!)
  return out
}

export interface Estimate {
  estimate: number
  low: number
  high: number
  basedOn: number
  source: 'model' | 'type' | 'none'
}

/**
 * Estimated total time for `quantity` pieces of a model: median per piece × qty,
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
