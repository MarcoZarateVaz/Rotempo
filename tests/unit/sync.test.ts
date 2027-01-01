import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, RotempoDB } from '../../src/data/db'
import { eraseAllData } from '../../src/data/maintenance'
import { ensureSeeded } from '../../src/data/seed'
import { markChanged, unsentIds } from '../../src/data/sendState'
import { syncNow, useSync } from '../../src/data/sync'
import { useSettings } from '../../src/stores/settingsStore'
import type { Job } from '../../src/domain/types'

vi.mock('../../src/data/jobShare', async (real) => {
  const m = await real<typeof import('../../src/data/jobShare')>()
  // jsdom's Blob can't be compressed.
  return { ...m, jobShareBytes: async () => new Uint8Array([1]), buildJobShare: async (...a: Parameters<typeof m.buildJobShare>) => { if (a[1] === 'bad') throw new Error('photo'); return m.buildJobShare(...a) } }
})

beforeEach(async () => { localStorage.clear(); await ensureSeeded(db) })

describe('automatic sync', () => {
  it('opens with the browser storage blocked, without the last time', async () => {
    const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.resetModules()
    try { expect((await import('../../src/data/sync')).useSync.getState().lastAt).toBeUndefined() } finally { blocked.mockRestore() }
  })

  it('a job that can not be prepared does not hold back the next ones', async () => {
    const type = (await db.jobTypes.toArray())[0]!
    await db.people.add({ id: 'ana', createdAt: 1, updatedAt: 1, name: 'Ana', role: 'technician', countsForStats: true, active: true })
    for (const id of ['bad', 'good']) {
      await db.jobs.add({ id, createdAt: 1, updatedAt: 1, jobTypeId: type.id, quantity: 1, status: 'done', timingMode: 'total', isRework: false, excludeFromStats: false, receivedAt: 1 } as Job)
      markChanged(id, 1)
    }
    useSettings.setState((s) => ({ settings: { ...s.settings, syncOn: true, deviceRole: 'tech', ownerPersonId: 'ana' } }))
    const sent: string[] = []
    vi.stubGlobal('fetch', async (url: string) => { sent.push(url); return new Response('{"app":"rotempo"}') })
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_n: string, _o: unknown, f: (l: unknown) => unknown) => f({}) } })
    await syncNow()
    expect(sent).toEqual(['./api/jobs/good'])
    expect([...unsentIds()]).toEqual(['bad'])
    expect(useSync.getState()).toMatchObject({ offline: false, problem: 'failed' })
  })
})

describe('erase everything', () => {
  it('also clears the names and marks kept outside the database, but only for the phone itself', async () => {
    localStorage.setItem('rotempo.syncArrived', '[{"name":"x"}]')
    localStorage.setItem('other-app', '1')
    const samples = new RotempoDB('t-samples')
    await eraseAllData(samples)
    expect(localStorage.getItem('rotempo.syncArrived')).not.toBeNull()
    await eraseAllData(db)
    expect(Object.keys(localStorage)).toEqual(['other-app'])
  })
})
