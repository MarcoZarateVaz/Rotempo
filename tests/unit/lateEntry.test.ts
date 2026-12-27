import { describe, expect, it } from 'vitest'
import { afterLimit, entryLimit, overlapping } from '../../src/domain/lateEntry'
import type { TimeEntry } from '../../src/domain/types'

const at = (h: number, m = 0, s = 0) => new Date(2026, 11, 17, h, m, s).getTime()
const entry = (id: string, startAt: number, endAt?: number, x: Partial<TimeEntry> = {}): TimeEntry =>
  ({ id, createdAt: startAt, updatedAt: startAt, jobId: 'j', personId: 'p', kind: 'work', startAt, endAt, source: 'live', ...x })

describe('forgotten punch in', () => {
  it('starts after everything already recorded', () => {
    const list = [entry('a', at(9), at(10, 30, 40)), entry('b', at(7), at(8))]
    expect(entryLimit(list, at(13))).toMatchObject({ at: at(10, 30, 40), entry: { id: 'a' } })
    expect(entryLimit([], at(13))).toBeUndefined()
  })
  it('the open session of another job must keep some time; the one being corrected does not count', () => {
    const list = [entry('a', at(7), at(8)), entry('b', at(9))]
    expect(entryLimit(list, at(13))?.at).toBe(at(9, 1))
    expect(entryLimit(list, at(13), 'b')?.at).toBe(at(8))
  })
  it('ignores deleted sessions, waiting and overtime recorded for later', () => {
    const list = [entry('a', at(9), at(12), { deletedAt: 1 }), entry('b', at(9), at(12), { kind: 'pause' }), entry('c', at(16), at(18))]
    expect(entryLimit(list, at(13))).toBeUndefined()
  })
  it('the same minute as the last punch out means right after it', () => {
    const limit = entryLimit([entry('a', at(9), at(10, 30, 40))], at(13))
    expect(afterLimit(at(10, 30), limit)).toBe(at(10, 30, 40))
    expect(afterLimit(at(10, 29), limit)).toBeUndefined()
    expect(afterLimit(at(11), limit)).toBe(at(11))
  })
})

describe('hours typed by hand over others', () => {
  const list = [entry('a', at(8), at(10, 0, 40)), entry('b', at(12))]
  const hit = (from: number, to: number, except?: string) => overlapping(list, from, to, at(13), except)?.id
  it('finds what would count twice, seconds aside', () => {
    expect([hit(at(9), at(11)), hit(at(10), at(12)), hit(at(12, 30), at(15)), hit(at(13), at(15)), hit(at(7), at(9), 'a')]).toEqual(['a', undefined, 'b', undefined, undefined])
  })
})
