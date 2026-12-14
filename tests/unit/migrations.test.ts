// @vitest-environment node
import { describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { RotempoDB } from '../../src/data/db'

describe('database migrations never delete data', () => {
  it('upgrades v1 → current keeping every record', async () => {
    const name = `mig-${Date.now()}`
    // Create a v1 database exactly as released in Phase 0/1.
    const v1 = new Dexie(name)
    v1.version(1).stores({
      settings: 'id', security: 'id', jobTypes: 'id, builtinKey, order', models: 'id, jobTypeId, name',
      stageTemplates: 'id, builtinKey, order', stageConfigs: 'id, jobTypeId, modelId, stageTemplateId', pauseReasons: 'id, builtinKey, order',
      customers: 'id, name', jobs: 'id, status, jobTypeId, modelId, customerId, receivedAt, updatedAt', jobItems: 'id, jobId, serialNumber',
      jobStages: 'id, jobId, [jobId+order]', timeEntries: 'id, jobId, jobStageId, startAt, endAt, [jobId+startAt]', timerEvents: 'id, jobId, at',
      auditLog: 'id, [entity+entityId], at',
    })
    await v1.open()
    await v1.table('jobs').add({ id: 'j1', status: 'done', jobTypeId: 't', receivedAt: 1, updatedAt: 1 })
    await v1.table('timeEntries').add({ id: 'e1', jobId: 'j1', kind: 'work', startAt: 0, endAt: 3600_000 })
    await v1.table('security').add({ id: 'pin', pinHash: 'h', failedAttempts: 0 })
    v1.close()

    const cur = new RotempoDB(name)
    await cur.open()
    expect(cur.verno).toBeGreaterThanOrEqual(2)
    expect(await cur.jobs.get('j1')).toMatchObject({ status: 'done' })
    expect(await cur.timeEntries.get('e1')).toMatchObject({ endAt: 3600_000 })
    expect((await cur.security.get('pin'))?.pinHash).toBe('h')
    expect(await cur.photos.count()).toBe(0)
    expect(cur.verno).toBe(7)
    expect(await cur.torqueMeasurements.count()).toBe(0)
    // v4: the old work session is assigned to an "unassigned" person, nothing is lost.
    const e1 = await cur.timeEntries.get('e1')
    expect(e1?.personId).toBeTruthy()
    expect(await cur.people.get(e1!.personId!)).toMatchObject({ role: 'technician', countsForStats: true })
    expect(await cur.timeEntries.where('personId').equals(e1!.personId!).count()).toBe(1)
    expect(await cur.parts.count()).toBe(0)
    // The new dueAt index works on old rows.
    expect(await cur.jobs.where('dueAt').above(0).count()).toBe(0)
    await cur.delete()
  })

  it('v5 marks the sessions of jobs deleted earlier as deleted, keeping them on the device', async () => {
    const name = `mig5-${Date.now()}`
    // A v4 database (1.6.0) with one job deleted before deletion took its time along.
    const v4 = new Dexie(name)
    v4.version(4).stores({ jobs: 'id, status', timeEntries: 'id, jobId, jobStageId, personId, startAt, endAt, [jobId+startAt]' })
    await v4.open()
    await v4.table('jobs').bulkAdd([
      { id: 'gone', status: 'received', jobTypeId: 't', receivedAt: 1, createdAt: 1, updatedAt: 9, deletedAt: 9 },
      { id: 'kept', status: 'received', jobTypeId: 't', receivedAt: 1, createdAt: 1, updatedAt: 1 },
    ])
    await v4.table('timeEntries').bulkAdd([
      { id: 'a', jobId: 'gone', kind: 'work', startAt: 0, endAt: 5 },
      { id: 'b', jobId: 'gone', kind: 'work', startAt: 6 },
      { id: 'c', jobId: 'kept', kind: 'work', startAt: 0, endAt: 5 },
    ])
    v4.close()

    const cur = new RotempoDB(name)
    await cur.open()
    expect(await cur.timeEntries.get('a')).toMatchObject({ deletedAt: 9, endAt: 5 })
    expect(await cur.timeEntries.get('b')).toMatchObject({ deletedAt: 9, endAt: 9 })
    expect((await cur.timeEntries.get('c'))?.deletedAt).toBeUndefined()
    await cur.delete()
  })

  it('v7 moves a separate SN into the spindle SN only when the spindle was empty', async () => {
    const name = `mig7-${Date.now()}`
    const v6 = new Dexie(name)
    v6.version(6).stores({ torqueMeasurements: 'id, jobId, createdAt' })
    await v6.open()
    await v6.table('torqueMeasurements').bulkAdd([
      { id: 'only', jobId: 'j', spindle: '', controllerSn: ' 2717 ', createdAt: 1, updatedAt: 1 },
      { id: 'both', jobId: 'j', spindle: '5', controllerSn: 'C-1', createdAt: 1, updatedAt: 1 },
      { id: 'none', jobId: 'j', spindle: '6', createdAt: 1, updatedAt: 1 },
    ])
    v6.close()
    const cur = new RotempoDB(name)
    await cur.open()
    const only = await cur.torqueMeasurements.get('only')
    expect(only?.spindle).toBe('2717')
    expect(only?.controllerSn).toBeUndefined()
    expect(await cur.torqueMeasurements.get('both')).toMatchObject({ spindle: '5', controllerSn: 'C-1' })
    expect(await cur.torqueMeasurements.get('none')).toMatchObject({ spindle: '6' })
    await cur.delete()
  })
})
