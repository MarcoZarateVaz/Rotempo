import { afterEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { RotempoDB } from '../../src/data/db'
import { ensureSeeded, BUILTIN_STAGES } from '../../src/data/seed'
import { createSettingsRepo } from '../../src/data/repositories/settingsRepo'
import { createCatalogRepo } from '../../src/data/repositories/catalogRepo'
import { freshDb } from './helpers'

let n = 0
const fresh = () => new RotempoDB(`test-${n++}`)
const opened: RotempoDB[] = []
afterEach(async () => {
  for (const d of opened.splice(0)) await d.delete()
})

describe('database seed', () => {
  it('creates default settings and starter catalogs', async () => {
    const db = fresh(); opened.push(db)
    await ensureSeeded(db)
    const s = await createSettingsRepo(db).get()
    expect(s.workSchedule.workDays).toEqual([1, 2, 3, 4, 5])
    const catalog = createCatalogRepo(db)
    expect((await catalog.jobTypes()).map((j) => j.builtinKey)).toEqual(['head', 'spindle', 'chuck'])
    expect((await catalog.stageTemplates()).map((j) => j.builtinKey)).toEqual(['disassembly', 'inspection', 'cleaning', 'partsCheck', 'assembly', 'greaseFill', ...BUILTIN_STAGES.slice(5)])
    const meal = (await catalog.pauseReasons()).find((p) => p.builtinKey === 'meal')
    expect(meal?.category).toBe('nonWorking')
  })

  it('is idempotent and never overwrites user changes', async () => {
    const db = fresh(); opened.push(db)
    await ensureSeeded(db)
    const repo = createSettingsRepo(db)
    await repo.update({ language: 'it', theme: 'light' })
    await ensureSeeded(db)
    await ensureSeeded(db)
    expect((await repo.get()).language).toBe('it')
    expect(await db.jobTypes.count()).toBe(3)
  })

  it('the old dark default follows the device, once; a light pick and a later dark one stay (1.67)', async () => {
    for (const [was, after] of [['dark', 'auto'], ['light', 'light']] as const) {
      const db = fresh(); opened.push(db)
      await ensureSeeded(db)
      const repo = createSettingsRepo(db)
      await repo.update({ theme: was, themeDefaultAuto: undefined })
      await ensureSeeded(db)
      expect((await repo.get()).theme).toBe(after)
      await repo.update({ theme: 'dark' })
      await ensureSeeded(db)
      expect((await repo.get()).theme).toBe('dark')
    }
  })

  it('uses UUIDs for every seeded record', async () => {
    const db = fresh(); opened.push(db)
    await ensureSeeded(db)
    const ids = (await db.stageTemplates.toArray()).map((r) => r.id)
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})

describe('migrations', () => {
  it('opens the current schema and keeps data after reopening', async () => {
    const name = `test-reopen-${n++}`
    const db1 = new RotempoDB(name)
    await ensureSeeded(db1)
    await createSettingsRepo(db1).update({ language: 'en' })
    db1.close()
    const db2 = new RotempoDB(name); opened.push(db2)
    await db2.open()
    expect(db2.verno).toBe(9)
    expect((await createSettingsRepo(db2).get()).language).toBe('en')
    expect(await Dexie.exists(name)).toBe(true)
  })
})

describe('settings updates', () => {
  it('two quick updates of different fields both stick', async () => {
    const db = await freshDb()
    const repo = createSettingsRepo(db)
    await Promise.all([repo.update({ torqueLimit: 0.5 }), repo.update({ torqueDevLimit: 0.06 })])
    const s = await repo.get()
    expect([s.torqueLimit, s.torqueDevLimit]).toEqual([0.5, 0.06])
    await db.delete()
  })
})
