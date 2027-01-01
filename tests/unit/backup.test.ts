// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { backupFileName, createBackup, gunzip, gzip, NewerFileError, readBackup, restoreBackup } from '../../src/data/backup'
import { createSecurityRepo } from '../../src/data/repositories/securityRepo'
import { loadDemoData } from '../../src/data/demo'
import { decryptWithPassword, encryptWithPassword, WrongPasswordError } from '../../src/security/crypto'

describe('encrypted backup', () => {
  it('has the local date and time in its name', () => {
    expect(backupFileName(new Date(2026, 0, 5, 20, 7))).toBe('rotempo-respaldo-con-fotos-2026-01-05-20-07.rtbk')
  })

  it('restores everything (replace) on another device', async () => {
    const a = await freshDb()
    await loadDemoData(a)
    await createSecurityRepo(a).setPin('1357')
    await a.auditLog.count()
    const file = await createBackup(a, 'contraseña-larga')
    const b = await freshDb()
    await restoreBackup(b, await readBackup(file, 'contraseña-larga'), 'replace')
    for (const t of ['jobs', 'jobStages', 'timeEntries', 'models', 'customers', 'jobItems', 'jobTypes']) {
      expect(await b.table(t).count(), t).toBe(await a.table(t).count())
    }
    // The PIN never travels in a backup.
    expect(await createSecurityRepo(b).hasPin()).toBe(false)
    expect((await b.settings.get('app'))?.setupCompleted).toBe(true)
  })

  it('a synced phone keeps whose it is, whatever the backup says (1.66)', async () => {
    const a = await freshDb(), b = await freshDb()
    await a.settings.update('app', { deviceRole: 'lead', syncOn: false })
    await b.settings.update('app', { deviceRole: 'tech', syncOn: true, syncCode: 'MIO' })
    await restoreBackup(b, await readBackup(await createBackup(a, 'x'), 'x'), 'replace')
    expect(await b.settings.get('app')).toMatchObject({ deviceRole: 'tech', syncOn: true, syncCode: 'MIO' })
  })

  it('the work mode and the code of a backup do not go to another phone', async () => {
    const a = await freshDb(), b = await freshDb()
    await a.settings.update('app', { syncOn: true, syncCode: 'SUYO' })
    await restoreBackup(b, await readBackup(await createBackup(a, 'x'), 'x'), 'replace')
    const app = (await b.settings.get('app'))!
    expect([app.syncOn, app.syncCode]).toEqual([false, undefined])
  })

  it('after a backup without photos, the lead receives the jobs again with theirs, but not the deleted ones', async () => {
    const a = await freshDb(), b = await freshDb(), c = await freshDb()
    const job = { createdAt: 1, updatedAt: 1, jobTypeId: 'T', quantity: 1, status: 'done' as const, timingMode: 'total' as const, isRework: false, excludeFromStats: false, receivedAt: 1 }
    await a.jobs.bulkAdd([{ ...job, id: 'here', mergedFrom: ['joined'] }, { ...job, id: 'trash', deletedAt: 5 }])
    const all = { 'f/here': 1, 'f/here_deleted': 2, 'g/joined': 3, 'f/trash': 4, 'f/purged': 5 }
    await a.settings.update('app', { syncReceived: all })
    for (const [to, photos] of [[b, false], [c, true]] as const) await restoreBackup(to, await readBackup(await createBackup(a, 'x', { photos }), 'x'), 'replace')
    expect((await b.settings.get('app'))?.syncReceived).toEqual({ 'f/trash': 4, 'f/purged': 5 })
    expect((await c.settings.get('app'))?.syncReceived).toEqual(all)
  })

  it('a synced technician is still somebody after restoring a backup of the lead, so their jobs keep going out (1.66)', async () => {
    const a = await freshDb(), b = await freshDb(), c = await freshDb()
    const ana = (id: string) => ({ id, createdAt: 1, updatedAt: 1, name: 'Ana', role: 'technician' as const, countsForStats: true, active: true })
    await a.settings.update('app', { deviceRole: 'lead' })
    for (const x of [b, c]) { await x.people.add(ana('mine')); await x.settings.update('app', { deviceRole: 'tech', syncOn: true, syncCode: 'MIO', ownerPersonId: 'mine' }) }
    const restore = async (to: typeof b) => restoreBackup(to, await readBackup(await createBackup(a, 'x'), 'x'), 'replace')
    await restore(b)
    expect((await b.people.get((await b.settings.get('app'))!.ownerPersonId!))?.name).toBe('Ana')
    // The lead already has an Ana: it is the same person.
    await a.people.add(ana('theirs'))
    await restore(c)
    expect((await c.settings.get('app'))?.ownerPersonId).toBe('theirs')
    expect(await c.people.count()).toBe(1)
  })

  it('a data-only backup has no photos, and replacing with it keeps the photos already on the device', async () => {
    const a = await freshDb()
    await loadDemoData(a)
    const job = (await a.jobs.toArray())[0]!
    const photo = { id: 'ph1', createdAt: 1, updatedAt: 1, jobId: job.id, blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), thumb: new Blob([new Uint8Array([4])]), width: 1, height: 1, tags: [], shapes: [] }
    await a.photos.add(photo)
    const small = await createBackup(a, 'contraseña-larga', { photos: false })
    const big = await createBackup(a, 'contraseña-larga')
    const payload = await readBackup(small, 'contraseña-larga')
    expect(payload.photos).toBe(false)
    expect('photos' in payload.tables).toBe(false)
    expect((await readBackup(big, 'contraseña-larga')).tables.photos).toHaveLength(1)
    // Device B already has the photo; replacing with data only leaves it there.
    const b = await freshDb()
    await b.photos.add({ ...photo })
    await restoreBackup(b, payload, 'replace')
    expect(await b.jobs.count()).toBe(await a.jobs.count())
    expect(await b.photos.count()).toBe(1)
  })

  it('merges without duplicating and keeps the newest version', async () => {
    const a = await freshDb()
    await loadDemoData(a)
    const file = await createBackup(a, 'contraseña-larga')
    const b = await freshDb()
    await restoreBackup(b, await readBackup(file, 'contraseña-larga'), 'replace')
    // Edit one job on B after the backup, then merge the old backup again.
    const job = (await b.jobs.toArray())[0]!
    await b.jobs.put({ ...job, notes: 'editado en B', updatedAt: job.updatedAt + 10_000 })
    await restoreBackup(b, await readBackup(file, 'contraseña-larga'), 'merge')
    expect(await b.jobs.count()).toBe(await a.jobs.count())
    expect((await b.jobs.get(job.id))?.notes).toBe('editado en B')
    expect(await b.jobTypes.count()).toBe(3 + 0) // seeded types replaced by backup ones, no duplicates
  })

  it('merging on a new phone where the owner already typed their name keeps one person and one of each list', async () => {
    const a = await freshDb(), b = await freshDb()
    const person = (id: string, name: string) => ({ id, createdAt: 1, updatedAt: 1, name, role: 'technician' as const, countsForStats: true, active: true })
    const type = (await a.jobTypes.toArray()).find((x) => x.builtinKey === 'head')!
    const stage = (await a.stageTemplates.toArray()).find((x) => x.builtinKey === 'assembly')!
    await a.people.add(person('old', 'Marco'))
    await a.models.add({ id: 'm', createdAt: 1, updatedAt: 1, jobTypeId: type.id, name: 'VP-730', active: true })
    await a.jobs.add({ id: 'j', createdAt: 1, updatedAt: 1, jobTypeId: type.id, modelId: 'm', quantity: 1, status: 'in_progress', timingMode: 'stages', isRework: false, excludeFromStats: false, receivedAt: 1 })
    await a.jobStages.add({ id: 's', createdAt: 1, updatedAt: 1, jobId: 'j', stageTemplateId: stage.id, order: 0, status: 'active', excludeFromStats: false })
    await a.timeEntries.add({ id: 'e', createdAt: 1, updatedAt: 1, jobId: 'j', jobStageId: 's', personId: 'old', kind: 'work', startAt: 1_000, source: 'live' })
    const file = await createBackup(a, 'contraseña-larga')
    await b.people.add(person('new', 'marco'))
    await b.timeEntries.add({ id: 'e2', createdAt: 1, updatedAt: 1, jobId: 'other', personId: 'new', kind: 'work', startAt: 5_000, source: 'live' })
    const lists = { types: await b.jobTypes.count(), stages: await b.stageTemplates.count(), reasons: await b.pauseReasons.count(), configs: await b.stageConfigs.count() }
    for (let i = 0; i < 2; i++) await restoreBackup(b, await readBackup(file, 'contraseña-larga'), 'merge')
    expect((await b.people.toArray()).map((p) => p.id)).toEqual(['new'])
    expect({ types: await b.jobTypes.count(), stages: await b.stageTemplates.count(), reasons: await b.pauseReasons.count(), configs: await b.stageConfigs.count() }).toEqual(lists)
    // The old time is the owner's, and only the newest punch stays open.
    expect(await b.timeEntries.get('e')).toMatchObject({ personId: 'new', endAt: 5_000 })
    const job = (await b.jobs.get('j'))!
    expect((await b.jobTypes.get(job.jobTypeId))?.builtinKey).toBe('head')
    expect((await b.models.get('m'))?.jobTypeId).toBe(job.jobTypeId)
    expect((await b.stageTemplates.get((await b.jobStages.get('s'))!.stageTemplateId))?.builtinKey).toBe('assembly')
  })

  it('includes binary attachments (blobs)', async () => {
    const a = await freshDb()
    await a.table('settings').put({ ...(await a.settings.get('app'))!, notesBlob: new Blob([new Uint8Array([9, 8, 7])], { type: 'image/png' }) })
    const file = await createBackup(a, 'contraseña-larga')
    const payload = await readBackup(file, 'contraseña-larga')
    const b = await freshDb()
    await restoreBackup(b, payload, 'replace')
    const blob = ((await b.settings.get('app')) as unknown as { notesBlob: Blob }).notesBlob
    expect(blob).toBeInstanceOf(Blob)
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([9, 8, 7])
  })

  it('refuses a wrong password', async () => {
    const a = await freshDb()
    const file = await createBackup(a, 'contraseña-larga')
    await expect(readBackup(file, 'otra')).rejects.toBeInstanceOf(WrongPasswordError)
  })
})

describe('backup file (1.63: one row per line)', () => {
  const pack = async (json: string) => encryptWithPassword(await gzip(new TextEncoder().encode(json)), 'x', 1)

  it('is still plain JSON for older apps, and the older one-line files still open', async () => {
    const a = await freshDb()
    await loadDemoData(a)
    await a.customers.add({ id: 'odd', createdAt: 1, updatedAt: 1, name: 'x\n],"y":[\nñ 😀' })
    const file = await createBackup(a, 'x')
    const json = new TextDecoder().decode(await gunzip(await decryptWithPassword(file, 'x')))
    const old = JSON.parse(json) as Awaited<ReturnType<typeof readBackup>>
    expect(old.tables.timeEntries).toHaveLength(await a.timeEntries.count())
    expect(await readBackup(file, 'x')).toEqual(old)
    expect(await readBackup(await pack(JSON.stringify(old)), 'x')).toEqual(old)
  })

  it('refuses a file from a newer app instead of dropping what it does not know', async () => {
    const a = await freshDb()
    await expect(readBackup(await pack(JSON.stringify({ app: 'rotempo', schemaVersion: a.verno + 1, tables: {} })), 'x')).rejects.toBeInstanceOf(NewerFileError)
  })
})
