import { describe, expect, it } from 'vitest'
import { MAIN_GROUP, groupOfRow, jobGroups, jobTitleOf, totalQuantity } from '../../src/domain/jobGroups'
import type { Job } from '../../src/domain/types'

const names = { jobType: (id?: string) => ({ s: 'Spindle', h: 'Cabezal' })[id ?? ''] ?? '', model: (id?: string) => ({ m1: 'DS-2', m2: 'H-40' })[id ?? ''] ?? '' }
const job = (extra?: Job['extraGroups']) => ({ id: 'j', jobTypeId: 's', modelId: 'm1', quantity: 13, extraGroups: extra } as Job)

describe('jobs with several models', () => {
  it('a job without other models is one group, titled as before', () => {
    expect(jobGroups(job())).toEqual([{ id: MAIN_GROUP, jobTypeId: 's', modelId: 'm1', quantity: 13 }])
    expect(jobTitleOf(job(), names)).toBe('Spindle · DS-2 ×13')
    expect(totalQuantity(job())).toBe(13)
  })

  it('13 spindles and 13 heads: both in the title and 26 pieces in total', () => {
    const j = job([{ id: 'g2', jobTypeId: 'h', modelId: 'm2', quantity: 13 }])
    expect(jobTitleOf(j, names)).toBe('Spindle · DS-2 ×13 + Cabezal · H-40 ×13')
    expect(jobTitleOf(j, names, ' - ', 'x')).toBe('Spindle - DS-2 x13 + Cabezal - H-40 x13')
    expect(totalQuantity(j)).toBe(26)
  })

  it('rows without a group, or of a group taken out, belong to the first group', () => {
    const gs = jobGroups(job([{ id: 'g2', jobTypeId: 'h', quantity: 1 }]))
    expect(groupOfRow({}, gs)).toBe(MAIN_GROUP)
    expect(groupOfRow({ groupId: 'g2' }, gs)).toBe('g2')
    expect(groupOfRow({ groupId: 'gone' }, gs)).toBe(MAIN_GROUP)
  })
})
