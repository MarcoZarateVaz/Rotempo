// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { createBackup, readBackup, restoreBackup } from '../../src/data/backup'
import { createSecurityRepo } from '../../src/data/repositories/securityRepo'
import { loadDemoData } from '../../src/data/demo'
import { WrongPasswordError } from '../../src/security/crypto'

describe('encrypted backup', () => {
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
