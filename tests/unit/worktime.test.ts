import { describe, expect, it } from 'vitest'
import { addWorkTime, changeHours, dailyHoursMs, effectiveMs, elapsedEffective, isForgotten, isOffShift, isOutsideSchedule, lateMs, likelyOut, openDays, splitBySchedule, splitEntryByDay } from '../../src/domain/worktime'
import { crewStats, personStageStats, stageStats, totalStats } from '../../src/domain/stats'
import { buildTimesheet } from '../../src/domain/timesheet'
import type { Job, JobStage, Person, TimeEntry, WorkSchedule } from '../../src/domain/types'

const H = 3_600_000
const M = 60_000
// Monday to Friday, 7:00–16:00, meal 12:00–13:00 = 8 h a day.
const S: WorkSchedule = { workDays: [1, 2, 3, 4, 5], start: '07:00', end: '16:00', mealStart: '12:00', mealEnd: '13:00' }
const at = (day: number, h: number, m = 0) => new Date(2026, 0, day, h, m).getTime() // 2026-01-05 is a Monday
let n = 0
const e = (p: Partial<TimeEntry>): TimeEntry => ({ id: `e${n++}`, createdAt: 0, updatedAt: 0, jobId: 'j', kind: 'work', startAt: 0, endAt: 0, source: 'manual', ...p })

describe('work schedule', () => {
  it('a full day is 8 h', () => {
    expect(dailyHoursMs(S)).toBe(8 * H)
    expect(effectiveMs(e({ startAt: at(5, 7), endAt: at(5, 16) }), 0, S)).toBe(8 * H)
  })

  it('drops the meal break, nights and weekends', () => {
    // Friday 15:00 → Monday 9:00 = 1 h Friday + 2 h Monday.
    expect(effectiveMs(e({ startAt: at(9, 15), endAt: at(12, 9) }), 0, S)).toBe(3 * H)
    expect(splitBySchedule(at(5, 11), at(5, 14), S)).toEqual({ inside: 2 * H, meal: H, outside: 0 })
  })

  it('skips holidays: someone left punched in over a holiday adds nothing that day', () => {
    // Monday 14:00 → Wednesday 9:00 is 12 h; with Tuesday a holiday it is 2 h Monday + 2 h Wednesday.
    const open = e({ startAt: at(5, 14), endAt: at(7, 9) })
    expect(effectiveMs(open, 0, S)).toBe(12 * H)
    expect(effectiveMs(open, 0, { ...S, holidays: ['2026-01-06'] })).toBe(4 * H)
    // Overtime marked on a holiday still counts, as extra.
    expect(effectiveMs(e({ startAt: at(6, 8), endAt: at(6, 10), overtime: true }), 0, { ...S, holidays: ['2026-01-06'] })).toBe(2 * H)
  })

  it('counts time outside the schedule only as overtime, never the meal break', () => {
    const late = { startAt: at(5, 15), endAt: at(5, 18) }
    expect(effectiveMs(e(late), 0, S)).toBe(H)
    expect(effectiveMs(e({ ...late, overtime: true }), 0, S)).toBe(3 * H)
    expect(effectiveMs(e({ startAt: at(10, 8), endAt: at(10, 12), overtime: true }), 0, S)).toBe(4 * H) // Saturday
    expect(effectiveMs(e({ startAt: at(5, 11), endAt: at(5, 14), overtime: true }), 0, S)).toBe(2 * H)
  })

  it('knows when a moment is outside the schedule', () => {
    expect(isOutsideSchedule(at(5, 9), S)).toBe(false)
    expect(isOutsideSchedule(at(5, 12, 30), S)).toBe(false)
    expect(isOutsideSchedule(at(5, 17), S)).toBe(true)
    expect(isOutsideSchedule(at(10, 9), S)).toBe(true)
  })

  it('lays a duration along the schedule (manual entry by hours)', () => {
    expect(addWorkTime(at(5, 7), 6 * H, S)).toBe(at(5, 14))
    expect(addWorkTime(at(9, 7), 10 * H, S)).toBe(at(12, 9)) // Friday 8 h + Monday 2 h
  })

  it('counts a team working side by side once for the elapsed time', () => {
    const list = [e({ startAt: at(5, 7), endAt: at(5, 9) }), e({ startAt: at(5, 8), endAt: at(5, 10) })]
    expect(elapsedEffective(list, 0, S)).toBe(3 * H)
  })

  it('timesheet keeps hours per person and splits extra hours', () => {
    const rows = buildTimesheet([
      e({ personId: 'a', startAt: at(5, 7), endAt: at(5, 18), overtime: true }),
      e({ personId: 'b', startAt: at(5, 7), endAt: at(5, 18) }),
    ], at(5, 0), at(6, 0), at(6, 0), () => true, S)
    expect(rows.find((r) => r.personId === 'a')).toMatchObject({ workMs: 10 * H, extraMs: 2 * H })
    expect(rows.find((r) => r.personId === 'b')).toMatchObject({ workMs: 8 * H, extraMs: 0 })
  })
})

describe('averages by person, team, type and model', () => {
  const job = (id: string, p: Partial<Job> = {}): Job => ({
    id, createdAt: 0, updatedAt: 0, jobTypeId: 'spindle', modelId: 'S1', quantity: 1, status: 'done', timingMode: 'stages',
    isRework: false, excludeFromStats: false, isRetroactive: false, receivedAt: 1000, ...p,
  })
  const stage = (id: string, jobId: string): JobStage => ({ id, createdAt: 0, updatedAt: 0, jobId, stageTemplateId: 'disassembly', order: 0, status: 'done', excludeFromStats: false })
  const people: Person[] = [
    { id: 'a', createdAt: 0, updatedAt: 0, name: 'A', role: 'technician', countsForStats: true, active: true },
    { id: 'b', createdAt: 0, updatedAt: 0, name: 'B', role: 'technician', countsForStats: true, active: true },
    { id: 'boss', createdAt: 0, updatedAt: 0, name: 'Jefe', role: 'area_lead', countsForStats: false, active: true },
  ]
  // Job 1: A alone, 2 h. Job 2: A + B together 1 h each (+ the area lead, who does not count). Job 3: head model, B alone 4 h.
  const input = {
    jobs: [job('j1'), job('j2'), job('j3', { jobTypeId: 'head', modelId: 'H1' })],
    stages: [stage('s1', 'j1'), stage('s2', 'j2'), stage('s3', 'j3')],
    entries: [
      e({ jobId: 'j1', jobStageId: 's1', personId: 'a', startAt: at(5, 7), endAt: at(5, 9) }),
      e({ jobId: 'j2', jobStageId: 's2', personId: 'a', startAt: at(6, 7), endAt: at(6, 8) }),
      e({ jobId: 'j2', jobStageId: 's2', personId: 'b', startAt: at(6, 7), endAt: at(6, 8) }),
      e({ jobId: 'j2', jobStageId: 's2', personId: 'boss', startAt: at(6, 7), endAt: at(6, 8) }),
      e({ jobId: 'j3', jobStageId: 's3', personId: 'b', startAt: at(7, 7), endAt: at(7, 11) }),
    ],
    people,
    schedule: S,
  }

  it('averages man-hours per piece by part type and model', () => {
    expect(totalStats(input, { jobTypeId: 'spindle' })).toMatchObject({ n: 2, mean: 2 * H })
    expect(totalStats(input, { jobTypeId: 'head', modelId: 'H1' })).toMatchObject({ n: 1, mean: 4 * H })
  })

  it('splits a stage by team size, leaving out people who do not count', () => {
    const crew = crewStats(input, { jobTypeId: 'spindle' }).get('disassembly')!
    expect(crew.get(1)?.elapsed.mean).toBe(2 * H)
    expect(crew.get(2)).toMatchObject({ elapsed: { mean: H }, manHours: { mean: 2 * H } })
    expect(crew.has(3)).toBe(false)
    const st = stageStats(input, { jobTypeId: 'spindle' }).get('disassembly')!
    expect(st.crew).toBe(1.5)
  })

  it('gives each person their own average per stage', () => {
    const p = personStageStats(input, {})
    expect(p.get('a')?.get('disassembly')).toMatchObject({ n: 2, mean: 1.5 * H })
    expect(p.get('b')?.get('disassembly')).toMatchObject({ n: 2, mean: 2.5 * H })
    expect(p.has('boss')).toBe(false)
  })

  it('divides by quantity for the per-piece figure', () => {
    const two = { ...input, jobs: [job('j1', { quantity: 2 })], stages: [stage('s1', 'j1')], entries: [input.entries[0]!] }
    expect(totalStats(two, {})).toMatchObject({ mean: H })
    expect(M).toBe(60_000)
  })
})

describe('a shift that crosses midnight (1.42)', () => {
  const N: WorkSchedule = { workDays: [1, 2, 3, 4, 5], start: '22:00', end: '06:00', mealStart: '02:00', mealEnd: '02:30' }
  const t = (d: number, h: number, m = 0) => new Date(2026, 11, 14 + d, h, m).getTime() // the 14th is a Monday
  const H = 3_600_000

  it('counts its hours, on the night it starts', () => {
    expect(dailyHoursMs(N)).toBe(7.5 * H)
    expect(effectiveMs({ startAt: t(0, 22), endAt: t(1, 6) }, 0, N)).toBe(7.5 * H)
    expect(effectiveMs({ startAt: t(1, 3), endAt: t(1, 5) }, 0, N)).toBe(2 * H)
    // Friday night is worked until Saturday morning; Sunday night is not.
    expect(effectiveMs({ startAt: t(4, 22), endAt: t(5, 6) }, 0, N)).toBe(7.5 * H)
    expect(effectiveMs({ startAt: t(6, 22), endAt: t(7, 6) }, 0, N)).toBe(0)
    expect(elapsedEffective([{ startAt: t(0, 22), endAt: t(1, 6) } as TimeEntry, { startAt: t(0, 23), endAt: t(1, 8), overtime: true } as TimeEntry], 0, N)).toBe(9.5 * H)
  })

  it('knows when they are in the shift, late, or forgot to punch out', () => {
    expect(isOffShift(t(1, 3), N)).toBe(false)
    expect(isOffShift(t(0, 21, 45), N)).toBe(false)
    expect(isOffShift(t(1, 10), N)).toBe(true)
    expect(lateMs({ startAt: t(0, 22) }, t(1, 8), N)).toBe(2 * H)
    expect(isForgotten({ startAt: t(0, 22) }, t(1, 7), N)).toBe(false)
    expect(isForgotten({ startAt: t(0, 22) }, t(1, 21), N)).toBe(true)
    expect(openDays(t(0, 22, 10), t(2, 23), N)).toEqual([
      { start: t(0, 22, 10), end: t(1, 6) }, { start: t(1, 22), end: t(2, 6) }, { start: t(2, 22), running: true },
    ])
    expect(likelyOut(t(1, 1), N)).toBe(t(1, 6))
    expect(splitEntryByDay({ startAt: t(0, 22), endAt: t(2, 1) }, 0, N).map((p) => [p.from, p.to, p.ms / H])).toEqual([[t(0, 22), t(1, 6), 7.5], [t(1, 22), t(2, 1), 3]])
  })
})

describe('changed hours (1.63)', () => {
  const day = (d: number) => e({ startAt: at(d, 7), endAt: at(d, 16) })
  const late = changeHours(S, { start: '09:00' }, at(7, 10))

  it('apply from that day on; the days before keep theirs, on every sum', () => {
    expect([5, 6, 7, 8].map((d) => effectiveMs(day(d), 0, late) / H)).toEqual([8, 8, 6, 6])
    expect(elapsedEffective([day(5)], 0, late)).toBe(8 * H)
    expect(splitEntryByDay(day(5), 0, late)[0]!.ms).toBe(8 * H)
    expect(buildTimesheet([day(5)], at(5, 0), at(12, 0), 0, () => true, late).reduce((a, r) => a + r.workMs, 0)).toBe(8 * H)
  })

  it('several changes in a day are one, and each day finds its own', () => {
    const twice = changeHours(changeHours(late, { start: '10:00' }, at(7, 11)), { mealStart: undefined, mealEnd: undefined }, at(9, 8))
    expect(twice.past).toHaveLength(2)
    expect([6, 8, 9].map((d) => effectiveMs(day(d), 0, twice) / H)).toEqual([8, 5, 6])
    // A session from another phone, with the hours of that phone and their changes; as read back from a file.
    const shift = JSON.parse(JSON.stringify(twice)) as WorkSchedule
    expect(effectiveMs({ ...day(6), shift }, 0, S)).toBe(8 * H)
  })
})
