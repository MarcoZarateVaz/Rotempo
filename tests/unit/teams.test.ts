// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildPayload, freshDb } from './helpers'
import { buildJobShare, importJobShare, jobShareBundleBytes, jobShareBytes, nameDoubts, readJobShare, readJobShares } from '../../src/data/jobShare'
import { restoreBackup } from '../../src/data/backup'
import { createEntryRepo } from '../../src/data/repositories/jobRepo'
import { createPunchService } from '../../src/data/punchService'
import { buildTimesheet } from '../../src/domain/timesheet'
import { effectiveMs } from '../../src/domain/worktime'
import type { RotempoDB } from '../../src/data/db'
import type { Job, WorkSchedule } from '../../src/domain/types'

/** What the test with four teams found (1.42): several phones, one lead. */
const H = 3_600_000
const mon = new Date(2026, 11, 14).getTime()
const at = (day: number, h: number) => new Date(2026, 11, 14 + day, h).getTime()
const DAY: WorkSchedule = { workDays: [1, 2, 3, 4, 5], start: '07:00', end: '16:00', mealStart: '12:00', mealEnd: '13:00' }
const LATE: WorkSchedule = { workDays: [1, 2, 3, 4, 5], start: '14:00', end: '22:00', mealStart: '18:00', mealEnd: '19:00' }

async function phone(name: string, { shift = DAY, key = name, order = 'WO-200101', stages = 1 } = {}) {
  const db = await freshDb()
  const first = <T extends { builtinKey?: string }>(a: T[]) => a.filter((x) => x.builtinKey).sort((x, y) => x.builtinKey!.localeCompare(y.builtinKey!))
  const type = first(await db.jobTypes.toArray())[0]!, tpls = first(await db.stageTemplates.toArray())
  const row = { createdAt: 1_000, updatedAt: 1_000 }
  const personId = `p-${key}`, jobId = `j-${key}`
  await db.settings.update('app', { deviceRole: 'tech', ownerPersonId: personId, workSchedule: shift })
  await db.models.add({ id: `m-${key}`, ...row, jobTypeId: type.id, name: 'HSK-63', active: true })
  await db.people.add({ id: personId, ...row, name, role: 'technician', countsForStats: true, active: true })
  await db.jobs.add({ id: jobId, ...row, jobTypeId: type.id, modelId: `m-${key}`, quantity: 1, status: 'in_progress', timingMode: 'stages', isRework: false, excludeFromStats: false, receivedAt: mon, orderNumber: order } as Job)
  for (let i = 0; i < stages; i++) await db.jobStages.add({ id: `s${i}-${key}`, ...row, jobId, stageTemplateId: tpls[i]!.id, order: i, status: i ? 'pending' : 'active', excludeFromStats: false })
  const work = (id: string, startAt: number, endAt?: number, updatedAt = 1_000) => db.timeEntries.put({ id: `${id}-${key}`, createdAt: 1_000, updatedAt, jobId, jobStageId: `s0-${key}`, personId, kind: 'work', startAt, endAt, source: 'live' })
  let made = mon
  const file = async (when = (made += 1_000)) => {
    const p = await readJobShare(await jobShareBytes(await buildJobShare(db, jobId, name, { id: personId, shift })))
    p.createdAt = when
    return p
  }
  return { db, name, personId, jobId, work, file, id: (x: string) => `${x}-${key}`, finish: (whole = false) => createPunchService(db).finish(jobId, whole) }
}
const lead = async () => {
  const db = await freshDb()
  await db.settings.update('app', { deviceRole: 'lead', workSchedule: DAY })
  return db
}
const hours = async (db: RotempoDB, personId?: string) =>
  (await db.timeEntries.toArray()).filter((e) => !personId || e.personId === personId).reduce((a, e) => a + effectiveMs(e, at(6, 0), DAY), 0) / H

describe('the lead corrects a time (1.42)', () => {
  it('stays when the technician had left the job open and sends it again, and the other time is reported once', async () => {
    const ana = await phone('Ana'), jefe = await lead(), entries = createEntryRepo(jefe)
    await ana.work('e', at(0, 7))
    await importJobShare(jefe, await ana.file(at(0, 15)))
    await entries.update(ana.id('e'), { endAt: at(0, 13) })
    // Next morning her phone splits the open session, so its row is newer than the correction.
    const later = Date.now() + 60_000
    await ana.work('e', at(0, 7), at(0, 16), later)
    await ana.work('f', at(1, 7), undefined, later)
    const res = await importJobShare(jefe, await ana.file(at(1, 15)))
    expect((await jefe.timeEntries.get(ana.id('e')))!.endAt).toBe(at(0, 13))
    expect((await jefe.timeEntries.get(ana.id('f')))!.endAt).toBe(at(1, 15))
    expect(res.kept).toEqual([{ person: 'Ana', startAt: at(0, 7), mine: [at(0, 7), at(0, 13)], theirs: [at(0, 7), at(0, 16)] }])
    expect((await importJobShare(jefe, await ana.file(at(1, 16)))).kept).toEqual([])
    // She does change what the lead has not touched.
    await ana.work('f', at(1, 8), at(1, 16), later + 1)
    await importJobShare(jefe, await ana.file(at(1, 17)))
    expect(await jefe.timeEntries.get(ana.id('f'))).toMatchObject({ startAt: at(1, 8), endAt: at(1, 16) })
    await ana.db.delete(); await jefe.delete()
  })

  it('a time deleted by the lead does not come back', async () => {
    const ana = await phone('Ana'), jefe = await lead()
    await ana.work('e', at(0, 7))
    await importJobShare(jefe, await ana.file(at(0, 15)))
    await createEntryRepo(jefe).remove(ana.id('e'))
    await ana.work('e', at(0, 7), at(0, 16), Date.now() + 60_000)
    const res = await importJobShare(jefe, await ana.file(at(1, 8)))
    expect(await hours(jefe)).toBe(0)
    expect(res.kept).toEqual([{ person: 'Ana', startAt: at(0, 7), theirs: [at(0, 7), at(0, 16)] }])
    await ana.db.delete(); await jefe.delete()
  })

  it('given back, the correction reaches the technician, who can then change it', async () => {
    const ana = await phone('Ana'), jefe = await lead()
    await ana.work('e', at(0, 7), at(0, 16))
    await ana.work('run', at(1, 7))
    const { jobId } = await importJobShare(jefe, await ana.file(at(1, 9)))
    await createEntryRepo(jefe).update(ana.id('e'), { endAt: at(0, 13) })
    await jefe.timeEntries.update(ana.id('run'), { note: 'x', updatedAt: Date.now() })
    await importJobShare(ana.db, await readJobShare(await jobShareBytes(await buildJobShare(jefe, jobId))))
    expect((await ana.db.timeEntries.get(ana.id('e')))!.endAt).toBe(at(0, 13))
    // Her own running time is not stopped by the file.
    expect((await ana.db.timeEntries.get(ana.id('run')))!.endAt).toBeUndefined()
    await importJobShare(jefe, await ana.file(at(1, 10)))
    await ana.work('e', at(0, 7), at(0, 14), Date.now() + 60_000)
    expect((await importJobShare(jefe, await ana.file(at(1, 11)))).kept).toEqual([])
    expect((await jefe.timeEntries.get(ana.id('e')))!.endAt).toBe(at(0, 14))
    await ana.db.delete(); await jefe.delete()
  })
})

describe('the history of a job on the lead', () => {
  it('has one line for each change of the job itself, not one for each file that arrives', async () => {
    const ana = await phone('Ana'), jefe = await lead()
    const edits = async () => (await jefe.auditLog.toArray()).filter((a) => a.entity === 'job' && a.action === 'update')
    await importJobShare(jefe, await ana.file())
    for (let i = 0; i < 3; i++) { await ana.work(`e${i}`, at(0, 7 + i), at(0, 8 + i)); await importJobShare(jefe, await ana.file()) }
    expect(await edits()).toHaveLength(0)
    await ana.db.jobs.update(ana.jobId, { quantity: 2 })
    await importJobShare(jefe, await ana.file())
    const [edit, ...rest] = await edits()
    expect(rest).toHaveLength(0)
    expect([edit!.before, edit!.after]).toMatchObject([{ quantity: 1 }, { quantity: 2 }])
    expect((edit!.after as Job).sources).toBeUndefined()
    await ana.db.delete(); await jefe.delete()
  })
})

describe('a technician renamed on their phone (1.66)', () => {
  it('takes the new name on the lead, but not over one the lead wrote, an older file or a name already taken', async () => {
    const ana = await phone('Ana'), jefe = await lead()
    const file = async (from: string, when?: number) => ({ ...(await ana.file(when)), from })
    const name = async () => (await jefe.people.get(ana.personId))!.name
    await importJobShare(jefe, await file('Ana'))
    await importJobShare(jefe, await file('Anita', mon + 50_000))
    expect(await name()).toBe('Anita')
    await importJobShare(jefe, await file('Ana', mon + 40_000))
    expect(await name()).toBe('Anita')
    await jefe.people.add({ id: 'otro', createdAt: 1, updatedAt: 1, name: 'Beto', role: 'technician', countsForStats: true, active: true })
    await importJobShare(jefe, await file('Beto', mon + 60_000))
    expect(await name()).toBe('Anita')
    await jefe.people.update(ana.personId, { name: 'Ana López' })
    await importJobShare(jefe, await file('Ana M', mon + 70_000))
    expect(await name()).toBe('Ana López')
    for (const x of [ana.db, jefe]) await x.delete()
  })
})

describe('finishing a job done by several (1.42)', () => {
  it('stays open for the lead while there are stages left or someone else on it, and says who finished', async () => {
    const ana = await phone('Ana', { stages: 3 }), memo = await phone('Memo', { stages: 3 }), jefe = await lead()
    await ana.work('e', at(0, 7), at(0, 16)); await memo.work('e', at(0, 7), at(0, 9))
    const { jobId } = await importJobShare(jefe, await ana.file())
    await memo.finish()
    const res = await importJobShare(jefe, await memo.file())
    expect(res.part).toEqual({ name: 'Memo', stages: 2, others: ['Ana'] })
    expect((await jefe.jobs.get(jobId))!.status).toBe('in_progress')
    // Ana does the rest and finishes: now it is.
    await ana.db.jobStages.toCollection().modify({ status: 'done', updatedAt: 5_000 })
    await ana.finish()
    expect((await importJobShare(jefe, await ana.file())).part).toBeUndefined()
    expect((await jefe.jobs.get(jobId))!.status).toBe('done')
    for (const x of [ana.db, memo.db, jefe]) await x.delete()
  })

  it('a job of one person closes, and one finished with stages left comes in open', async () => {
    const ana = await phone('Ana'), memo = await phone('Memo', { stages: 2, order: 'WO-200102' }), jefe = await lead()
    await ana.finish(); await memo.finish()
    const a = await importJobShare(jefe, await ana.file()), b = await importJobShare(jefe, await memo.file())
    expect((await jefe.jobs.get(a.jobId))!.status).toBe('done')
    expect((await jefe.jobs.get(b.jobId))!.status).toBe('in_progress')
    expect(b.part).toMatchObject({ name: 'Memo', stages: 1 })
    // "The whole job": the stages nobody started were not needed, so it closes.
    const eva = await phone('Eva', { stages: 3, order: 'WO-200103' })
    await eva.finish(true)
    expect((await jefe.jobs.get((await importJobShare(jefe, await eva.file())).jobId))!.status).toBe('done')
    for (const x of [ana.db, memo.db, eva.db, jefe]) await x.delete()
  })

  it('says so when time comes into a job already delivered', async () => {
    const ana = await phone('Ana'), jefe = await lead()
    await ana.work('e', at(0, 7), at(0, 16))
    const { jobId } = await importJobShare(jefe, await ana.file())
    await jefe.jobs.update(jobId, { status: 'shipped' })
    expect((await importJobShare(jefe, await ana.file())).late).toBeUndefined()
    await ana.work('f', at(1, 7), at(1, 16)); await ana.work('g', at(2, 7), at(2, 16))
    expect((await importJobShare(jefe, await ana.file())).late).toEqual({ status: 'shipped', ms: 16 * H })
    expect((await jefe.jobs.get(jobId))!.status).toBe('shipped')
    await ana.db.delete(); await jefe.delete()
  })
})

describe('each technician with their own shift (1.42)', () => {
  it('afternoon time is counted with the afternoon shift on the lead\'s phone', async () => {
    const eva = await phone('Eva', { shift: LATE }), jefe = await lead()
    for (let d = 0; d < 5; d++) await eva.work(`e${d}`, at(d, 14), at(d, 22))
    await importJobShare(jefe, await eva.file())
    expect(await hours(jefe)).toBe(35)
    // What the lead adds by hand for them, too.
    const p = (await jefe.people.toArray()).find((x) => x.name === 'Eva')!
    expect((await createEntryRepo(jefe).add({ jobId: eva.jobId, personId: p.id, kind: 'work', startAt: at(4, 20), endAt: at(4, 21) })).shift).toEqual(LATE)
    // A shift set wrong and corrected: the next file counts everything with the right one.
    const wrong = await phone('Luis', { shift: { ...LATE, end: '16:00' }, order: 'WO-7' })
    await wrong.work('e', at(0, 14), at(0, 22))
    await importJobShare(jefe, await wrong.file())
    expect(await hours(jefe, wrong.personId)).toBe(2)
    const fixed = await wrong.file()
    fixed.sender!.shift = LATE
    for (const e of fixed.tables.timeEntries) (e as unknown as { shift: WorkSchedule }).shift = LATE
    await importJobShare(jefe, fixed)
    expect(await hours(jefe, wrong.personId)).toBe(7)
    for (const x of [eva.db, wrong.db, jefe]) await x.delete()
  })

  it('a night shift counts on the lead\'s phone, each night on the day it starts', async () => {
    const NIGHT: WorkSchedule = { workDays: [1, 2, 3, 4, 5], start: '22:00', end: '06:00', mealStart: '02:00', mealEnd: '03:00' }
    const leo = await phone('Leo', { shift: NIGHT }), jefe = await lead()
    for (let d = 0; d < 5; d++) await leo.work(`e${d}`, at(d, 22), at(d + 1, 6))
    await importJobShare(jefe, await leo.file())
    expect(await hours(jefe)).toBe(35)
    const rows = buildTimesheet(await jefe.timeEntries.toArray(), mon, at(7, 0), at(8, 0), () => false, DAY)
    expect(rows.map((r) => [r.day, r.workMs / H])).toEqual([14, 15, 16, 17, 18].map((d) => [`2026-12-${d}`, 7]))
    await leo.db.delete(); await jefe.delete()
  })
})

describe('two people with the same name (1.42)', () => {
  it('asks, keeps them apart when they are two, and remembers it', async () => {
    const a = await phone('Juan', { key: 'juan1' }), b = await phone('Juan', { key: 'juan2', order: 'WO-200102' }), jefe = await lead()
    await a.work('e', at(0, 7), at(0, 16)); await b.work('e', at(0, 7), at(0, 16))
    // Both new in the same go.
    expect(await nameDoubts(jefe, [await a.file(), await b.file()])).toEqual([{ id: b.personId, name: 'Juan', from: 'Juan' }])
    await importJobShare(jefe, await a.file())
    expect(await nameDoubts(jefe, [await a.file()])).toEqual([])
    const res = await importJobShare(jefe, await b.file(), undefined, { people: { [b.personId]: { name: 'Juan 2' } } })
    expect(res).toMatchObject({ newPeople: ['Juan 2'], overlaps: [] })
    expect(await hours(jefe, a.personId)).toBe(8)
    expect(await hours(jefe, b.personId)).toBe(8)
    expect(await nameDoubts(jefe, [await b.file()])).toEqual([])
    for (const x of [a.db, b.db, jefe]) await x.delete()
  })

  it('the same person with a new phone is one, and a name typed by the lead is taken without asking', async () => {
    const old = await phone('Juan', { key: 'old' }), neu = await phone('Juan', { key: 'new', order: 'WO-200102' }), jefe = await lead()
    await jefe.people.add({ id: 'typed', createdAt: 1, updatedAt: 1, name: 'juan', role: 'technician', countsForStats: true, active: true })
    await old.work('e', at(0, 7), at(0, 16)); await neu.work('e', at(1, 7), at(1, 16))
    expect(await nameDoubts(jefe, [await old.file()])).toEqual([])
    await importJobShare(jefe, await old.file())
    expect(await nameDoubts(jefe, [await neu.file()])).toHaveLength(1)
    await importJobShare(jefe, await neu.file(), undefined, { people: { [neu.personId]: 'same' } })
    expect(await jefe.people.count()).toBe(1)
    expect(await hours(jefe, 'typed')).toBe(16)
    expect(await nameDoubts(jefe, [await neu.file(), await old.file()])).toEqual([])
    for (const x of [old.db, neu.db, jefe]) await x.delete()
  })
})

describe('several jobs in one file, and several leads (1.42)', () => {
  it('"Enviar todo" reads back as each of its jobs; a file with one still reads', async () => {
    const a = await phone('Ana'), b = await phone('Beto', { order: 'WO-200102' })
    const back = await readJobShares(await jobShareBundleBytes([await a.file(), await b.file()]))
    expect(back.map((p) => p.job.id)).toEqual([a.jobId, b.jobId])
    expect(await readJobShares(await jobShareBytes(await a.file()))).toHaveLength(1)
    await a.db.delete(); await b.db.delete()
  })

  it('merging two leads\' backups leaves one job per order and model, with everyone\'s time', async () => {
    const ana = await phone('Ana'), luis = await phone('Luis'), one = await lead(), two = await lead(), boss = await lead()
    await ana.work('e', at(0, 7), at(0, 16)); await luis.work('e', at(0, 7), at(0, 16))
    await importJobShare(one, await ana.file()); await importJobShare(two, await luis.file())
    expect(await restoreBackup(boss, await buildPayload(one), 'merge')).toBe(0)
    expect(await restoreBackup(boss, await buildPayload(two), 'merge')).toBe(1)
    expect(await boss.jobs.count()).toBe(1)
    expect(await boss.jobStages.count()).toBe(1)
    expect(await hours(boss)).toBe(16)
    // Again, or with news from the second lead: still one.
    await luis.work('f', at(1, 7), at(1, 16))
    await importJobShare(two, await luis.file())
    await restoreBackup(boss, await buildPayload(two), 'merge')
    await restoreBackup(boss, await buildPayload(one), 'merge')
    expect(await boss.jobs.count()).toBe(1)
    expect(await hours(boss)).toBe(24)
    for (const x of [ana.db, luis.db, one, two, boss]) await x.delete()
  })
})

describe('helping another team (1.67)', () => {
  it('goes with the time of who helps, also when it is marked or changed later, and stays apart from the other team', async () => {
    const ana = await phone('Ana'), leo = await phone('Leo'), kevin = await lead()
    await ana.work('w1', at(0, 8), at(0, 10))
    await leo.work('w1', at(0, 8), at(0, 9))
    const send = async (from?: string) => {
      const p = await readJobShare(await jobShareBytes(await buildJobShare(ana.db, ana.jobId, 'Ana', { id: ana.personId, shift: DAY, team: from })))
      p.createdAt = mon + 50_000 + sent++
      return importJobShare(kevin, p)
    }
    let sent = 0
    const helps = async () => Object.fromEntries((await kevin.timeEntries.toArray()).map((e) => [e.id, e.help]))
    await importJobShare(kevin, await leo.file())
    await send('Cotorrisa')
    expect(await helps()).toEqual({ [ana.id('w1')]: undefined, [leo.id('w1')]: undefined })
    await ana.db.jobs.update(ana.jobId, { help: 'Norte' })
    const { jobId } = await send('Cotorrisa')
    expect(await helps()).toEqual({ [ana.id('w1')]: { from: 'Cotorrisa', to: 'Norte' }, [leo.id('w1')]: undefined })
    const job = (await kevin.jobs.get(jobId))!
    expect(job.help).toBeUndefined()
    expect(Object.values(job.sources!).map((s) => s.help)).toEqual([undefined, { from: 'Cotorrisa', to: 'Norte' }])
    await ana.db.jobs.update(ana.jobId, { help: undefined })
    await send('Cotorrisa')
    expect(Object.values(await helps())).toEqual([undefined, undefined])
  })
})
