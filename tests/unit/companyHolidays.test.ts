import { describe, expect, it } from 'vitest'
import { addCompanyHolidays } from '../../src/data/companyHolidays'
import { COMPANY_HOLIDAYS } from '../../src/domain/companyHolidays'
import { effectiveMs, openDays } from '../../src/domain/worktime'
import type { Settings, TimeEntry } from '../../src/domain/types'
import { freshDb } from './helpers'

const H = 3_600_000
const at = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h).getTime()
const all = Object.keys(COMPANY_HOLIDAYS)

describe('company holidays', () => {
  it('a new device starts with them', async () => {
    const db = await freshDb()
    expect((await db.settings.get('app'))!.workSchedule.holidays).toEqual(all)
  })

  it('a device already in use gets them once, keeping its own days; a removed day stays removed', async () => {
    const db = await freshDb()
    const s = (await db.settings.get('app'))!
    const old: Settings = { ...s, companyHolidays2027: undefined, workSchedule: { ...s.workSchedule, start: '06:00', holidays: ['2026-12-23', '2026-12-25'] } }
    await db.settings.put(old)
    await addCompanyHolidays(db)
    const got = (await db.settings.get('app'))!
    expect(got.workSchedule.holidays).toEqual([...all, '2026-12-23'].sort())
    expect(got.workSchedule.start).toBe('06:00')
    await db.settings.put({ ...got, workSchedule: { ...got.workSchedule, holidays: ['2026-12-25'] } })
    await addCompanyHolidays(db)
    expect((await db.settings.get('app'))!.workSchedule.holidays).toEqual(['2026-12-25'])
  })

  it('leaves out a holiday already over that has recorded time, but not a coming one', async () => {
    const db = await freshDb()
    const s = (await db.settings.get('app'))!
    await db.settings.put({ ...s, companyHolidays2027: undefined, workSchedule: { ...s.workSchedule, holidays: undefined } })
    const row = (id: string, startAt: number, endAt: number) => ({ id, jobId: 'j', kind: 'work', startAt, endAt, createdAt: startAt, updatedAt: startAt }) as TimeEntry
    await db.timeEntries.bulkAdd([row('a', at(2026, 11, 27, 8), at(2026, 11, 27, 10)), row('b', at(2026, 12, 23, 8), at(2026, 12, 28, 9))])
    await addCompanyHolidays(db)
    const got = (await db.settings.get('app'))!.workSchedule.holidays
    expect(got).not.toContain('2026-11-27')
    expect(got).toContain('2026-11-26')
    expect(got).toContain('2026-12-24')
  })

  it('a job left open over Christmas and New Year counts only the work days', async () => {
    const db = await freshDb()
    const s = (await db.settings.get('app'))!.workSchedule
    // Wednesday Dec 23, 7:00 → Monday Dec 28, 9:00: 8 h + 2 h.
    const e = { startAt: at(2026, 12, 23, 7), endAt: at(2026, 12, 28, 9) } as TimeEntry
    expect(effectiveMs(e, 0, s)).toBe(10 * H)
    expect(openDays(e.startAt, at(2026, 12, 28, 9), s).map((d) => new Date(d.start).getDate())).toEqual([23, 28])
    // Wednesday Dec 30 → Monday Jan 4.
    expect(openDays(at(2026, 12, 30, 7), at(2027, 1, 4, 9), s).map((d) => new Date(d.start).getDate())).toEqual([30, 4])
  })
})
