// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { createSecurityRepo } from '../../src/data/repositories/securityRepo'

describe('PIN repository', () => {
  it('stores only hash + salt and locks out progressively', async () => {
    const db = await freshDb()
    const repo = createSecurityRepo(db)
    await repo.setPin('2468')
    const rec = await repo.get()
    expect(JSON.stringify(rec)).not.toContain('2468')
    expect(rec.pinSalt).toBeTruthy()
    const t0 = 1_000_000
    expect((await repo.verify('0000', t0)).ok).toBe(false)
    expect((await repo.verify('0000', t0)).ok).toBe(false)
    const third = await repo.verify('0000', t0)
    expect(third.ok).toBe(false)
    expect(third.ok === false && third.lockedUntil).toBe(t0 + 30_000)
    // Even the right PIN is refused while waiting.
    expect((await repo.verify('2468', t0 + 1000)).ok).toBe(false)
    expect((await repo.verify('2468', t0 + 31_000)).ok).toBe(true)
    expect((await repo.get()).failedAttempts).toBe(0)
  })
})
