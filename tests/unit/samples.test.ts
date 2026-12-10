// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { loadDemoData } from '../../src/data/demo'
import { pickSamples } from '../../src/data/samples'

describe('PDF samples', () => {
  it('picks five fictitious jobs: finished, rework and open ones', async () => {
    const db = await freshDb()
    await loadDemoData(db)
    const jobs = await pickSamples(db)
    expect(jobs).toHaveLength(5)
    expect(new Set(jobs.map((j) => j.id)).size).toBe(5)
    expect(jobs.some((j) => j.isRework)).toBe(true)
    expect(jobs.some((j) => j.status === 'in_progress')).toBe(true)
    expect(jobs.some((j) => j.status === 'waiting_parts')).toBe(true)
    expect(jobs.every((j) => j.orderNumber?.startsWith('ORD-DEMO-'))).toBe(true)
  })
})
