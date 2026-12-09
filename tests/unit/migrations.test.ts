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
    expect(cur.verno).toBe(4)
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
})
