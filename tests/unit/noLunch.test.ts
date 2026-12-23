import { describe, expect, it } from 'vitest'
import { effectiveMs, elapsedEffective, splitEntryByDay, waitingMs } from '../../src/domain/worktime'
import { buildTimesheet } from '../../src/domain/timesheet'
import { matchesSearch } from '../../src/domain/names'
import { buildJobShare, importJobShare } from '../../src/data/jobShare'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import type { TimeEntry, WorkSchedule } from '../../src/domain/types'
import { freshDb } from './helpers'

const H = 3_600_000
const at = (d: number, h: number) => new Date(2026, 0, d, h).getTime()
const BASE: WorkSchedule = { workDays: [1, 2, 3, 4, 5], start: '07:00', end: '16:00', mealStart: '12:00', mealEnd: '13:00' }
// Monday 5 without lunch, only for Ana.
const S: WorkSchedule = { ...BASE, noLunch: [{ day: '2026-01-05', personId: 'ana' }] }
const e = (x: Partial<TimeEntry>): TimeEntry => ({ id: 'x', createdAt: 1, updatedAt: 1, jobId: 'j', kind: 'work', personId: 'ana', startAt: at(5, 7), endAt: at(5, 16), source: 'live', ...x })

describe('a day without lunch (1.57)', () => {
  it('counts the lunch of that person and that day, everywhere', () => {
    expect(effectiveMs(e({}), 0, S)).toBe(9 * H)
    expect(effectiveMs(e({ personId: 'beto' }), 0, S)).toBe(8 * H)
    expect(effectiveMs(e({ startAt: at(6, 7), endAt: at(6, 16) }), 0, S)).toBe(8 * H)
    expect(effectiveMs(e({ endAt: at(5, 18), overtime: true }), 0, S)).toBe(11 * H)
    // Out during lunch: there is nothing to count.
    expect(effectiveMs(e({ endAt: at(5, 12) }), 0, S)).toBe(5 * H)
    expect(elapsedEffective([e({}), e({ id: 'y', personId: 'beto' })], 0, S)).toBe(9 * H)
    expect(waitingMs({ startAt: at(5, 7), endAt: at(5, 16) }, 0, S)).toBe(8 * H)
    // Left open until the next day: only the first one goes without lunch.
    expect(splitEntryByDay(e({ endAt: at(6, 16) }), 0, S).map((p) => p.ms / H)).toEqual([9, 8])
    expect(buildTimesheet([e({}), e({ id: 'y', personId: 'beto' })], at(5, 0), at(12, 0), 0, () => true, S).map((r) => [r.personId, r.workMs / H])).toEqual([['ana', 9], ['beto', 8]])
  })

  it('goes with the job to the lead, also when it was already sent', async () => {
    const tech = await freshDb()
    const base = { createdAt: 1, updatedAt: 1 }
    const type = (await tech.jobTypes.toArray())[0]!
    await tech.people.bulkAdd(['ana', 'beto'].map((id) => ({ ...base, id, name: id, role: 'technician' as const, countsForStats: true, active: true })))
    const job = await createJobRepo(tech).create({ jobTypeId: type.id, orderNumber: 'WO-100002', quantity: 1, timingMode: 'total', status: 'done', isRework: false, excludeFromStats: false, receivedAt: 1 })
    await tech.timeEntries.add(e({ jobId: job.id }))
    const lead = await freshDb()
    const hours = async () => effectiveMs((await lead.timeEntries.toArray())[0]!, 0, BASE) / H
    await importJobShare(lead, await buildJobShare(tech, job.id, 'ana', { id: 'ana', shift: BASE }))
    expect(await hours()).toBe(8)
    const shift = { ...S, noLunch: [...S.noLunch!, { day: '2026-01-06', personId: 'beto' }] }
    const again = await buildJobShare(tech, job.id, 'ana', { id: 'ana', shift })
    expect(again.sender!.shift.noLunch).toEqual(S.noLunch)
    await importJobShare(lead, { ...again, createdAt: again.createdAt + 1000 })
    expect(await hours()).toBe(9)
  })
})

it('search: any part of the order, customer or model, whatever the accents and dashes', () => {
  const job = ['WO-104352', 'José Peña Bottling', 'Cabezal', 'VP 730']
  for (const q of ['', '104', 'wo-1043', 'pena', 'jose 730', 'vp730', 'VP-730', ' cabezal ']) expect(matchesSearch(q, job)).toBe(true)
  for (const q of ['105', 'jose 731', 'spindle']) expect(matchesSearch(q, job)).toBe(false)
})
