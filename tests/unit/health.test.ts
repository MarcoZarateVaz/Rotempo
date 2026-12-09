import { describe, expect, it } from 'vitest'
import { jobHealth, pct } from '../../src/domain/health'
import type { Job, JobStage, Person, TimeEntry } from '../../src/domain/types'

const H = 3_600_000
let id = 0
const job = (p: Partial<Job>): Job => ({
  id: `j${id++}`, createdAt: 0, updatedAt: 0, jobTypeId: 'T', modelId: 'M', quantity: 1, status: 'done', timingMode: 'stages',
  isRework: false, excludeFromStats: false, isRetroactive: false, receivedAt: 1000, ...p,
})
const entry = (jobId: string, ms: number, p: Partial<TimeEntry> = {}): TimeEntry => ({
  id: `e${id++}`, createdAt: 0, updatedAt: 0, jobId, kind: 'work', startAt: 0, endAt: ms, source: 'manual', ...p,
})
const stage = (jobId: string, tpl: string, order: number, status: JobStage['status'] = 'done'): JobStage => ({
  id: `s${id++}`, createdAt: 0, updatedAt: 0, jobId, stageTemplateId: tpl, order, status, excludeFromStats: false,
})

describe('shop health', () => {
  it('compares a finished job with the median of the other jobs of its model', () => {
    const [a, b, c] = [job({}), job({}), job({ quantity: 2 })]
    const input = { jobs: [a, b, c], stages: [], entries: [entry(a.id, 4 * H), entry(b.id, 4 * H), entry(c.id, 12 * H)] }
    const rows = jobHealth(input, [c], 10)
    expect(rows[0]).toMatchObject({ status: 'done', perPiece: 6 * H, reference: 4 * H, basis: 'model' })
    expect(rows[0]!.dev).toBeCloseTo(0.5)
  })

  it('falls back to the type when the model has no history, and leaves jobs with none unplotted', () => {
    const a = job({ modelId: 'other' })
    const lone = job({ jobTypeId: 'X' })
    const input = { jobs: [a, job({}), lone], stages: [], entries: [entry(a.id, 2 * H), entry(lone.id, H)] }
    input.entries.push(entry(input.jobs[1]!.id, 2 * H))
    const rows = jobHealth(input, [a, lone], 10)
    expect(rows[0]).toMatchObject({ basis: 'type', reference: 2 * H, dev: 0 })
    expect(rows[1]!.dev).toBeUndefined()
  })

  it('compares an open job only on the stages already worked', () => {
    const ref = job({})
    const s1 = stage(ref.id, 'clean', 0), s2 = stage(ref.id, 'build', 1)
    const open = job({ status: 'in_progress' })
    const o1 = stage(open.id, 'clean', 0, 'active'), o2 = stage(open.id, 'build', 1, 'pending')
    const input = {
      jobs: [ref, open], stages: [s1, s2, o1, o2],
      entries: [entry(ref.id, 2 * H, { jobStageId: s1.id }), entry(ref.id, 6 * H, { jobStageId: s2.id }), entry(open.id, 3 * H, { jobStageId: o1.id })],
    }
    const row = jobHealth(input, [open], 10)[0]!
    expect(row).toMatchObject({ status: 'prog', reference: 2 * H, basis: 'model' })
    expect(row.dev).toBeCloseTo(0.5)
    expect(row.stages.map((s) => s.real)).toEqual([3 * H, 0])
  })

  it('marks on-hold jobs and leaves out people who do not count', () => {
    const lead: Person = { id: 'p1', createdAt: 0, updatedAt: 0, name: 'Jefe', role: 'area_lead', countsForStats: false, active: true }
    const j = job({ status: 'in_progress' })
    const input = { jobs: [j], stages: [], people: [lead], entries: [entry(j.id, 2 * H), entry(j.id, 5 * H, { personId: 'p1' }), { ...entry(j.id, 0), kind: 'pause' as const, endAt: undefined }] }
    const row = jobHealth(input, [j], 10)[0]!
    expect(row.status).toBe('wait')
    expect(row.manHours).toBe(2 * H)
    expect(row.crew).toHaveLength(2)
  })

  it('formats deviations with a sign', () => {
    expect([pct(0.123), pct(-0.08), pct(0)]).toEqual(['+12 %', '−8 %', '0 %'])
  })
})
