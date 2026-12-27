import type { Job, Person, TimeEntry } from './types'
import { dueState } from './insights'
import { describe, perPieceTotals, stageHours, type StatsInput } from './stats'
import { effectiveMs, waitingMs } from './worktime'

/**
 * "Shop health": each job compared with the average of its model (falling back to
 * its part type). Finished jobs compare their man-hours per piece with the model's
 * median; open jobs compare only the stages already worked with those stages'
 * averages, so a job half done does not look "fast".
 */

export type HealthStatus = 'done' | 'prog' | 'wait' | 'late'

export interface StageHealth {
  jobStageId: string
  stageTemplateId: string
  status: string
  /** man-hours per piece on this stage */
  real: number
  /** reference man-hours per piece (model, else type); undefined without history */
  avg?: number
}

export interface JobHealth {
  job: Job
  status: HealthStatus
  manHours: number
  perPiece: number
  /** reference per piece for what has been done so far */
  reference?: number
  /** perPiece / reference − 1; undefined without history to compare with */
  dev?: number
  /** where the reference comes from */
  basis?: 'model' | 'type'
  waitMs: number
  overtimeMs: number
  crew: Array<{ personId?: string; ms: number }>
  stages: StageHealth[]
}

const FINISHED = new Set(['done', 'shipped'])

export function jobHealth(input: StatsInput & { people?: Person[] }, jobs: Job[], now: number): JobHealth[] {
  const s = input.schedule
  const byJob = new Map<string, TimeEntry[]>()
  for (const e of input.entries) if (!e.deletedAt) (byJob.get(e.jobId) ?? byJob.set(e.jobId, []).get(e.jobId)!).push(e)
  const skip = new Set((input.people ?? []).filter((p) => !p.countsForStats).map((p) => p.id))
  const stagesByJob = new Map<string, typeof input.stages>()
  for (const st of input.stages) if (!st.deletedAt) (stagesByJob.get(st.jobId) ?? stagesByJob.set(st.jobId, []).get(st.jobId)!).push(st)

  // The hours of each job and stage are worked out once per model/type; each job is then left out of its own reference.
  const cache = new Map<string, { totals: ReturnType<typeof perPieceTotals>; stages: ReturnType<typeof stageHours> }>()
  const ref = (job: Job, level: 'model' | 'type') => {
    const f = { jobTypeId: job.jobTypeId, modelId: level === 'model' ? job.modelId : undefined }
    const key = `${f.jobTypeId}|${f.modelId ?? ''}`
    const all = cache.get(key) ?? cache.set(key, { totals: perPieceTotals(input, f, now), stages: stageHours(input, f, now) }).get(key)!
    const stages = new Map<string, number>()
    for (const [tpl, list] of all.stages) {
      const others = list.filter((x) => x.jobId !== job.id)
      if (others.length) stages.set(tpl, others.reduce((a, x) => a + x.perPiece, 0) / others.length)
    }
    return { total: describe(all.totals.filter((x) => x.job.id !== job.id).map((x) => x.perPiece))?.median, stages }
  }

  return jobs.filter((j) => !j.deletedAt).map((job): JobHealth => {
    const entries = byJob.get(job.id) ?? []
    const work = entries.filter((e) => e.kind === 'work')
    const counting = work.filter((e) => !(e.personId && skip.has(e.personId)))
    const q = Math.max(1, job.quantity)
    const manHours = counting.reduce((a, e) => a + effectiveMs(e, now, s), 0)
    const perPiece = manHours / q
    const open = entries.some((e) => e.kind === 'pause' && e.endAt === undefined)
    const status: HealthStatus = FINISHED.has(job.status) ? 'done' : open ? 'wait' : dueState(job, now) === 'overdue' ? 'late' : 'prog'

    const crewMap = new Map<string, number>()
    for (const e of work) crewMap.set(e.personId ?? '', (crewMap.get(e.personId ?? '') ?? 0) + effectiveMs(e, now, s))
    const overtimeMs = work.filter((e) => e.overtime).reduce((a, e) => a + effectiveMs(e, now, s), 0)
    const waitMs = entries.filter((e) => e.kind === 'pause').reduce((a, e) => a + waitingMs(e, now, s), 0)

    // Model first, then type.
    const model = job.modelId ? ref(job, 'model') : undefined
    const type = ref(job, 'type')
    const stageAvg = (tpl: string) => model?.stages.get(tpl) ?? type.stages.get(tpl)
    const stages = (stagesByJob.get(job.id) ?? []).sort((a, b) => a.order - b.order).map((st): StageHealth => ({
      jobStageId: st.id, stageTemplateId: st.stageTemplateId, status: st.status,
      real: counting.filter((e) => e.jobStageId === st.id).reduce((a, e) => a + effectiveMs(e, now, s), 0) / q,
      avg: stageAvg(st.stageTemplateId),
    }))

    let reference: number | undefined
    let basis: JobHealth['basis']
    if (status === 'done') {
      reference = model?.total ?? type.total
      basis = model?.total !== undefined ? 'model' : type.total !== undefined ? 'type' : undefined
    } else if (job.timingMode === 'stages') {
      // Only stages with work so far; every one of them needs a reference.
      const worked = stages.filter((x) => x.real > 0)
      if (worked.length && worked.every((x) => x.avg !== undefined)) {
        reference = worked.reduce((a, x) => a + x.avg!, 0)
        basis = worked.every((x) => model?.stages.has(x.stageTemplateId)) ? 'model' : 'type'
      }
    }
    const dev = reference && perPiece > 0 ? perPiece / reference - 1 : undefined
    return {
      job, status, manHours, perPiece, reference, dev, basis, waitMs, overtimeMs, stages,
      crew: [...crewMap].map(([personId, ms]) => ({ personId: personId || undefined, ms })).sort((a, b) => b.ms - a.ms),
    }
  })
}

/** Signed percentage for a deviation: +12 %, −8 %. */
export const pct = (d: number) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(Math.round(d * 100))} %`
