import { describe, expect, it } from 'vitest'
import { findByName, looseName } from '../../src/domain/names'
import { isForgotten, isOffShift, lateMs, likelyOut, openDays } from '../../src/domain/worktime'
import { defaultSettings } from '../../src/data/seed'
import { woDigits, woExtraDigits } from '../../src/domain/workOrder'

describe('names typed by hand', () => {
  it('ignores case, accents, spaces and dashes, and nothing else', () => {
    for (const x of ['VP-730', 'vp 730', ' VP–730 ', 'Vp730']) expect(looseName(x)).toBe('vp730')
    expect(looseName('José Peña')).toBe(looseName('jose pena'))
    expect(looseName('HSK-6.3')).not.toBe(looseName('HSK-63'))
    expect(looseName('--')).toBe('--')
  })
  it('prefers the exact name and never matches an empty one', () => {
    const list = [{ name: 'VP 730' }, { name: 'VP730' }, { name: '' }]
    expect(findByName(list, 'vp730')).toBe(list[1])
    expect(findByName(list, 'VP-730')).toBe(list[0])
    expect(findByName(list, ' ')).toBeUndefined()
  })
  it('keeps the digits that do not fit in an order', () => {
    expect([woDigits('WO-1041729'), woExtraDigits('WO-1041729')]).toEqual(['104172', '9'])
  })
})

describe('questions before a punch', () => {
  const s = defaultSettings().workSchedule // Mon-Fri 7:00-16:00
  const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime() // Dec 21, 2026 is a Monday
  it('off the shift: weekends, evenings and early mornings, but not just before it nor at the meal', () => {
    expect([at(26, 9), at(21, 17), at(21, 5, 30)].map((t) => isOffShift(t, s))).toEqual([true, true, true])
    expect([at(21, 6, 40), at(21, 8), at(21, 12, 30)].map((t) => isOffShift(t, s))).toEqual([false, false, false])
  })
  it('proposes the end of the shift of the day they came in', () => {
    expect(likelyOut(at(21, 8), s)).toBe(at(21, 16))
    expect(likelyOut(at(21, 18), s)).toBeUndefined()
    expect(likelyOut(at(26, 8), s)).toBeUndefined()
  })
  it('lists the days a forgotten punch out left open', () => {
    // In on Friday 8:00; Monday before and after the end of the shift, and before it starts. The weekend is left out.
    const fri = at(18, 8)
    const friday = { start: fri, end: at(18, 16) }
    expect(openDays(fri, at(21, 6), s)).toEqual([friday])
    expect(openDays(fri, at(21, 9), s)).toEqual([friday, { start: at(21, 7), running: true }])
    expect(openDays(fri, at(21, 17), s)).toEqual([friday, { start: at(21, 7), end: at(21, 16) }])
    expect(openDays(at(18, 18), at(19, 9), s)).toEqual([{ start: at(18, 18) }])
    expect(openDays(fri, at(21, 9), { ...s, holidays: ['2026-12-21'] })).toEqual([friday])
  })
  it('working past midnight is not a forgotten punch out', () => {
    expect(isForgotten({ startAt: at(21, 15) }, at(22, 0, 30))).toBe(false)
    expect(isForgotten({ startAt: at(21, 15) }, at(22, 7))).toBe(true)
    expect(isForgotten({ startAt: at(20, 7) }, at(22, 1))).toBe(true)
  })
  it('asks about late time only when it matters', () => {
    const e = { startAt: at(21, 15, 30) }
    expect(lateMs(e, at(21, 19), s)).toBe(3 * 3_600_000)
    expect(lateMs(e, at(21, 16, 15), s)).toBe(0)
    expect(lateMs({ ...e, overtime: true }, at(21, 19), s)).toBe(0)
    expect(lateMs(e, at(23, 8), s)).toBe(0)
  })
})
