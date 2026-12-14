import { describe, expect, it } from 'vitest'
import { addPreset, defaultTorqueMode, rowMode, formatReading, limitSets, limitsFromSettings, limitsOf, nextSpindle, parseReading, readingWarnings } from '../../src/domain/torque'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import { createTorqueRepo } from '../../src/data/repositories/torqueRepo'
import { buildWorkbookTables, loadReportData, makeCtx } from '../../src/features/reports/reportData'
import { freshDb } from './helpers'

describe('torque readings', () => {
  it('reads decimal point or comma and ignores empty input', () => {
    expect(parseReading('0.386')).toBe(0.386)
    expect(parseReading(' 0,259 ')).toBe(0.259)
    expect(parseReading('')).toBeUndefined()
    expect(parseReading('.')).toBeUndefined()
    expect(parseReading('-0.002')).toBe(-0.002)
    expect(parseReading('0x1A')).toBeUndefined()
    expect(parseReading('1e3')).toBeUndefined()
    expect(Object.is(parseReading('-0'), 0)).toBe(true)
  })

  it('suggests the next spindle number, keeping zeros and prefixes', () => {
    expect(nextSpindle('2706')).toBe('2707')
    expect(nextSpindle('SP-09')).toBe('SP-10')
    expect(nextSpindle('A99')).toBe('A100')
    expect(nextSpindle('abc')).toBe('')
    expect(nextSpindle(undefined)).toBe('')
  })

  it('flags readings that look mistyped', () => {
    expect(readingWarnings({ min: 0.259, mean: 0.39, max: 0.501 })).toEqual([])
    expect(readingWarnings({ min: 0.4, mean: 0.39, max: 0.501 })).toEqual(['minMean'])
    expect(readingWarnings({ min: 0.2, mean: 0.6, max: 0.5 })).toEqual(['meanMax'])
    expect(readingWarnings({ min: 0.6, max: 0.5 })).toEqual(['minMax'])
  })

  it('shows three decimals like the machine', () => {
    expect(formatReading(0.39, 'en')).toBe('0.390')
    expect(formatReading(0.39, 'es-MX')).toBe('0.390')
    expect(formatReading(undefined, 'en')).toBe('')
  })

  it('adds, edits and deletes rows in order, with history, and exports them', async () => {
    const db = await freshDb()
    const jobs = createJobRepo(db)
    const torque = createTorqueRepo(db)
    const type = (await db.jobTypes.toArray())[0]!
    const job = await jobs.create({ jobTypeId: type.id, quantity: 12, timingMode: 'total', status: 'received', isRework: false, excludeFromStats: false, receivedAt: Date.now() })
    const a = await torque.add(job.id, { spindle: ' 2706 ', head: 'A', controllerSn: '4137220172', min: 0.267, mean: 0.386, max: 0.531, oscil: 0.004, dev: 0.003, note: '  ' })
    const b = await torque.add(job.id, { spindle: '2707', min: 0.269, mean: 0.36, max: 0.47 })
    expect(a.spindle).toBe('2706')
    expect(a.note).toBeUndefined()
    expect(b.createdAt).toBeGreaterThan(a.createdAt)
    await torque.update(b.id, { spindle: '2707', min: 0.269, mean: 0.36, max: 0.47, oscil: 0.004, dev: 0.002 })
    expect((await torque.list(job.id)).map((m) => [m.spindle, m.dev])).toEqual([['2706', 0.003], ['2707', 0.002]])

    await jobs.update(job.id, { torqueTestNote: '#20 · 400 · 200' })
    const data = await loadReportData(db)
    const tables = buildWorkbookTables(data, makeCtx(data, (k) => k, false))
    const sheet = tables['excel.sheetTorque']!
    expect(sheet).toHaveLength(3)
    for (const r of sheet) expect(r.length).toBe(sheet[0]!.length)
    expect(sheet[1]).toContain('#20 · 400 · 200')
    expect(sheet[2]).toContain(0.002)

    await torque.remove(a.id)
    expect((await torque.list(job.id)).map((m) => m.spindle)).toEqual(['2707'])
    const history = (await db.auditLog.toArray()).filter((h) => h.entity === 'torqueMeasurement')
    expect(history.map((h) => h.action).sort()).toEqual(['create', 'create', 'delete', 'update'])

    // Purging the job from the trash takes its readings along.
    await jobs.remove(job.id)
    await jobs.purge(job.id)
    expect(await db.torqueMeasurements.count()).toBe(0)
    await db.delete()
  })
})

describe('torque rows deleted meanwhile', () => {
  it('an edit does not bring a deleted row back', async () => {
    const db = await freshDb()
    const torque = createTorqueRepo(db)
    const m = await torque.add('j1', { spindle: '1', mean: 0.4 })
    await torque.remove(m.id)
    expect(await torque.update(m.id, { spindle: '1', mean: 0.5 })).toBe(false)
    expect(await torque.list('j1')).toEqual([])
    expect((await db.torqueMeasurements.get(m.id))?.mean).toBe(0.4)
    await db.delete()
  })
})

describe('torque wrench mode', () => {
  it('heads default to the torque wrench, the rest to the test machine', () => {
    expect(defaultTorqueMode('head')).toBe('wrench')
    expect(defaultTorqueMode('spindle')).toBe('machine')
    expect(defaultTorqueMode(undefined)).toBe('machine')
  })

  it('keeps the lb·ft reading and exports it with the target', async () => {
    const db = await freshDb()
    const jobs = createJobRepo(db)
    const torque = createTorqueRepo(db)
    const type = (await db.jobTypes.toArray())[0]!
    const job = await jobs.create({ jobTypeId: type.id, quantity: 2, timingMode: 'total', status: 'received', isRework: false, excludeFromStats: false, receivedAt: Date.now() })
    await jobs.update(job.id, { torqueMode: 'wrench', torqueTarget: 16 })
    await torque.add(job.id, { spindle: 'H-01', value: 16.2, target: 16 })
    await torque.add(job.id, { spindle: 'H-01', value: 25.1, target: 25 })
    expect((await torque.list(job.id)).map((m) => [m.value, m.target])).toEqual([[16.2, 16], [25.1, 25]])
    const data = await loadReportData(db)
    const sheet = buildWorkbookTables(data, makeCtx(data, (k) => k, false))['excel.sheetTorque']!
    expect(sheet[0]).toContain('torque.value (torque.unitLbFt)')
    expect(sheet[1]!.slice(-6)).toEqual([16.2, 16, null, null, 'common.yes', ''])
    expect(sheet[2]!.slice(-6)).toEqual([25.1, 25, null, null, 'common.yes', ''])
    await db.delete()
  })
})

describe('quick head torques', () => {
  it('adds positive values once, in order, up to six', () => {
    expect(addPreset([10, 16, 25], 20)).toEqual([10, 16, 20, 25])
    expect(addPreset([10, 16, 25], 16)).toEqual([10, 16, 25])
    expect(addPreset([10], 0)).toEqual([10])
    expect(addPreset([10], undefined)).toEqual([10])
    expect(addPreset([1, 2, 3, 4, 5, 6], 7)).toEqual([1, 2, 3, 4, 5, 6])
  })
})

describe('jobs that mix heads and spindles', () => {
  it('each row keeps how it was taken; older rows are told apart by their values', () => {
    expect(rowMode({ mode: 'wrench' })).toBe('wrench')
    expect(rowMode({ value: 16 })).toBe('wrench')
    expect(rowMode({ target: 16 })).toBe('wrench')
    expect(rowMode({})).toBe('machine')
  })

  it('exports both kinds, numbered per table', async () => {
    const db = await freshDb()
    const jobs = createJobRepo(db)
    const torque = createTorqueRepo(db)
    const type = (await db.jobTypes.toArray())[0]!
    const job = await jobs.create({ jobTypeId: type.id, quantity: 3, timingMode: 'total', status: 'received', isRework: false, excludeFromStats: false, receivedAt: Date.now() })
    await torque.add(job.id, { mode: 'machine', spindle: '2706', mean: 0.39 })
    await torque.add(job.id, { mode: 'wrench', spindle: 'H-01', value: 16.1, target: 16 })
    await torque.add(job.id, { mode: 'machine', spindle: '2707', mean: 0.4 })
    const data = await loadReportData(db)
    const sheet = buildWorkbookTables(data, makeCtx(data, (k) => k, false))['excel.sheetTorque']!
    expect(sheet.slice(1).map((r) => [r[2], r[4], r[5]])).toEqual([['torque.mode.machine', 1, '2706'], ['torque.mode.wrench', 1, 'H-01'], ['torque.mode.machine', 2, '2707']])
    // One job, one model: the model column stays empty.
    expect(sheet.slice(1).every((r) => r[3] === '')).toBe(true)
    await db.delete()
  })

  it('a job with several models numbers and names the rows of each group (1.28)', async () => {
    const db = await freshDb()
    const jobs = createJobRepo(db)
    const torque = createTorqueRepo(db)
    const [spindle, head] = await db.jobTypes.toArray()
    const job = await jobs.create({ jobTypeId: spindle!.id, quantity: 13, timingMode: 'total', status: 'received', isRework: false, excludeFromStats: false, receivedAt: Date.now(),
      extraGroups: [{ id: 'g2', jobTypeId: head!.id, quantity: 13 }] })
    await torque.add(job.id, { mode: 'machine', spindle: '2706', mean: 0.39 })
    await torque.add(job.id, { mode: 'machine', spindle: 'X-1', mean: 0.4, groupId: 'g2' })
    await torque.add(job.id, { mode: 'machine', spindle: '2707', mean: 0.4, groupId: 'main' })
    // 'main' is the first group: not stored.
    expect((await torque.list(job.id)).map((r) => r.groupId)).toEqual([undefined, 'g2', undefined])
    const data = await loadReportData(db)
    const c = makeCtx(data, (k) => k, false)
    const sheet = buildWorkbookTables(data, c)['excel.sheetTorque']!
    expect(sheet.slice(1).map((r) => [r[4], r[5]])).toEqual([[1, '2706'], [1, 'X-1'], [2, '2707']])
    expect(sheet[2]![3]).toBe(`${c.jobType(head!.id)} ×13`)
    await db.delete()
  })
})

describe('test machine limits', () => {
  it('uses the machine defaults, can be changed or turned off', () => {
    expect(limitsFromSettings({})).toEqual({ limit: 0.55, dev: 0.07 })
    expect(limitsFromSettings({ torqueLimit: 0.6, torqueDevLimit: null })).toEqual({ limit: 0.6, dev: undefined })
  })

  it('a row keeps the limits it was measured with', async () => {
    const now = { limit: 0.55, dev: 0.07 }
    expect(limitsOf({ limit: 0.5, devLimit: 0.05, limitsSaved: true })).toEqual({ limit: 0.5, dev: 0.05 })
    // Saved while a limit was off: it stays off, it is not filled with today's.
    expect(limitsOf({ limit: 0.5, limitsSaved: true })).toEqual({ limit: 0.5, dev: undefined })
    // Rows from before 1.19 saved no limits: none are shown (today's are not passed off as theirs).
    expect(limitsOf({})).toEqual({})
    expect(limitSets([{ limit: 0.55, devLimit: 0.07, limitsSaved: true }, { limitsSaved: false }, { limit: 0.5, devLimit: 0.07, limitsSaved: true }]))
      .toEqual([now, { limit: 0.5, dev: 0.07 }])
    const db = await freshDb()
    const jobs = createJobRepo(db)
    const torque = createTorqueRepo(db)
    const type = (await db.jobTypes.toArray())[0]!
    const job = await jobs.create({ jobTypeId: type.id, quantity: 1, timingMode: 'total', status: 'received', isRework: false, excludeFromStats: false, receivedAt: Date.now() })
    await torque.add(job.id, { mode: 'machine', spindle: '2706', mean: 0.4, max: 0.6, dev: 0.02, limit: 0.55, devLimit: 0.07, limitsSaved: true })
    const [row] = await torque.list(job.id)
    expect([row!.limit, row!.devLimit, row!.limitsSaved]).toEqual([0.55, 0.07, true])
    const data = await loadReportData(db)
    const sheet = buildWorkbookTables(data, makeCtx(data, (k) => k, false))['excel.sheetTorque']!
    expect(sheet[1]!.slice(-4)).toEqual([0.55, 0.07, 'common.yes', ''])
    await db.delete()
  })
})

describe('correct mark', () => {
  it('rows are correct unless marked otherwise, and the mark is exported', async () => {
    const db = await freshDb()
    const jobs = createJobRepo(db)
    const torque = createTorqueRepo(db)
    const type = (await db.jobTypes.toArray())[0]!
    const job = await jobs.create({ jobTypeId: type.id, quantity: 1, timingMode: 'total', status: 'received', isRework: false, excludeFromStats: false, receivedAt: Date.now() })
    await torque.add(job.id, { mode: 'machine', spindle: '2706', mean: 0.4 })
    const bad = await torque.add(job.id, { mode: 'machine', spindle: '2707', mean: 0.3, ok: false })
    expect((await torque.list(job.id)).map((m) => m.ok)).toEqual([undefined, false])
    await torque.update(bad.id, { mode: 'machine', spindle: '2707', mean: 0.3 })
    expect((await torque.list(job.id)).map((m) => m.ok)).toEqual([undefined, undefined])
    await torque.update(bad.id, { mode: 'machine', spindle: '2707', mean: 0.3, ok: false })
    const data = await loadReportData(db)
    const sheet = buildWorkbookTables(data, makeCtx(data, (k) => k, false))['excel.sheetTorque']!
    expect(sheet.slice(1).map((r) => r.at(-2))).toEqual(['common.yes', 'common.no'])
    await db.delete()
  })
})
