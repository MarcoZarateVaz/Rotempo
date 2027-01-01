import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, RotempoDB } from '../../src/data/db'
import { eraseAllData } from '../../src/data/maintenance'
import { ensureSeeded } from '../../src/data/seed'
import { markChanged, unsentIds } from '../../src/data/sendState'
import { markTeam, syncNow, useSync } from '../../src/data/sync'
import { buildJobShare, importJobShare, type JobSharePayload } from '../../src/data/jobShare'
import { useAutoSync } from '../../src/features/sync/useAutoSync'
import { freshDb } from './helpers'
import { useSettings } from '../../src/stores/settingsStore'
import type { Job } from '../../src/domain/types'

/** What the next file of the server holds. */
const next = vi.hoisted(() => ({ payload: undefined as unknown }))
vi.mock('../../src/data/jobShare', async (real) => {
  const m = await real<typeof import('../../src/data/jobShare')>()
  // jsdom's Blob can't be compressed.
  return { ...m, jobShareBytes: async () => new Uint8Array([1]), readJobShare: async () => next.payload as JobSharePayload, buildJobShare: async (...a: Parameters<typeof m.buildJobShare>) => { if (a[1] === 'bad') throw new Error('photo'); return m.buildJobShare(...a) } }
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

describe('the name and the code of each phone', () => {
  const server = (me: object) => vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ app: 'rotempo', ...me })))
  beforeEach(() => { Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_n: string, _o: unknown, f: (l: unknown) => unknown) => f({}) } }) })

  it('says so when the name given on the server is already someone else here', async () => {
    await db.people.clear()
    for (const [id, name] of [['ana', 'Ana'], ['bea', 'Bea']]) await db.people.add({ id: id!, createdAt: 1, updatedAt: 1, name: name!, role: 'technician', countsForStats: true, active: true })
    useSettings.setState((s) => ({ settings: { ...s.settings, syncOn: true, deviceRole: 'tech', ownerPersonId: 'ana' } }))
    server({ name: 'Bea' })
    await syncNow({ ask: true })
    expect(useSync.getState().nameTaken).toBe(true)
    server({ name: 'Anita' })
    await syncNow({ ask: true })
    expect(useSync.getState().nameTaken).toBe(false)
    expect((await db.people.get('ana'))?.name).toBe('Anita')
  })

  it('sends what just changed as soon as a technician puts the phone away', async () => {
    const type = (await db.jobTypes.toArray())[0]!
    await db.people.clear()
    await db.people.add({ id: 'ana', createdAt: 1, updatedAt: 1, name: 'Ana', role: 'technician', countsForStats: true, active: true })
    await db.jobs.put({ id: 'now', createdAt: 1, updatedAt: 1, jobTypeId: type.id, quantity: 1, status: 'in_progress', timingMode: 'total', isRework: false, excludeFromStats: false, receivedAt: 1 } as Job)
    useSettings.setState((s) => ({ loaded: true, settings: { ...s.settings, setupCompleted: true, syncOn: true, deviceRole: 'tech', ownerPersonId: 'ana' } }))
    const sent: string[] = []
    vi.stubGlobal('fetch', async (url: string) => { sent.push(url); return new Response('{"app":"rotempo"}') })
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(createElement(function Auto() { useAutoSync(); return null })))
    await vi.waitFor(() => expect(useSync.getState().busy).toBe(false))
    markChanged('now')
    await syncNow()
    expect(sent).not.toContain('./api/jobs/now')
    const seen = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(() => expect(sent).toContain('./api/jobs/now'))
    await act(async () => root.unmount()); seen.mockRestore()
  })
})

describe('a job that waits for an answer', () => {
  it('still says which team it came from when it is added (manager)', async () => {
    const t = await freshDb(), row = { createdAt: 1, updatedAt: 1 }
    const ana = { ...row, name: 'Ana', role: 'technician' as const, countsForStats: true, active: true }
    await t.people.add({ id: 'p1', ...ana })
    await t.jobs.add({ id: 'held', ...row, jobTypeId: (await t.jobTypes.toArray())[0]!.id, quantity: 1, status: 'in_progress', timingMode: 'total', isRework: false, excludeFromStats: false, receivedAt: 1 } as Job)
    next.payload = JSON.parse(JSON.stringify(await buildJobShare(t, 'held', 'Ana', { id: 'p1', shift: useSettings.getState().settings.workSchedule })))
    await db.people.clear()
    await db.people.add({ id: 'p2', ...ana, phoneIds: ['other-phone'] })
    useSettings.setState((s) => ({ settings: { ...s.settings, syncOn: true, deviceRole: 'lead', syncReceived: {} } }))
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_n: string, _o: unknown, f: (l: unknown) => unknown) => f({}) } })
    vi.stubGlobal('fetch', async (url: string) => new Response(url === './api/jobs' ? JSON.stringify([{ key: 'f/held', at: 5, team: 'Norte' }]) : 'x'))
    await syncNow()
    const held = useSync.getState().held[0]!
    expect(held.team).toBe('Norte')
    const { jobId } = await importJobShare(db, held.payload, undefined, { people: { p1: 'same' } })
    await markTeam(jobId, held.payload, held.team)
    expect((await db.jobs.get(jobId))?.sources?.held?.team).toBe('Norte')
  })
})

describe('many changes at once', () => {
  it('writes the list once, and the ones waiting already count', async () => {
    const write = vi.spyOn(Storage.prototype, 'setItem')
    for (let i = 0; i < 500; i++) markChanged(`j${i}`, 1)
    await Promise.resolve()
    expect(write).toHaveBeenCalledTimes(1)
    write.mockRestore()
    markChanged('last', 1)
    expect(unsentIds().size).toBe(501)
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
