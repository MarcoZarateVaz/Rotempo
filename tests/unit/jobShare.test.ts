// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { fakeClock, freshDb } from './helpers'
import { loadDemoData } from '../../src/data/demo'
import { buildJobShare, importJobShare, jobShareBytes, readJobShare, InvalidJobFileError } from '../../src/data/jobShare'
import { createBackup, NewerFileError } from '../../src/data/backup'
import { createTorqueRepo } from '../../src/data/repositories/torqueRepo'
import { findMergeTarget } from '../../src/data/jobShare'
import { createPunchService } from '../../src/data/punchService'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import type { RotempoDB } from '../../src/data/db'
import type { Job } from '../../src/domain/types'

/** One technician's phone with one job (its own ids) on order ORD-7, model HSK-63, and one closed session. */
async function techPhone(name: string, start: number, order = 'ORD-7') {
  const db = await freshDb()
  const first = <T extends { builtinKey?: string }>(a: T[]) => a.filter((x) => x.builtinKey).sort((x, y) => x.builtinKey!.localeCompare(y.builtinKey!))[0]!
  const type = first(await db.jobTypes.toArray())
  const tpl = first(await db.stageTemplates.toArray())
  const t = 1_000
  const modelId = `m-${name}`, jobId = `j-${name}`, stageId = `s-${name}`, personId = `p-${name}`
  await db.models.add({ id: modelId, createdAt: t, updatedAt: t, jobTypeId: type.id, name: 'HSK-63', active: true })
  await db.people.add({ id: personId, createdAt: t, updatedAt: t, name, role: 'technician', countsForStats: true, active: true })
  await db.jobs.add({ id: jobId, createdAt: t, updatedAt: t, jobTypeId: type.id, modelId, quantity: 1, status: 'in_progress', timingMode: 'stages', isRework: false, excludeFromStats: false, receivedAt: start, orderNumber: order } as Job)
  await db.jobStages.add({ id: stageId, createdAt: t, updatedAt: t, jobId, stageTemplateId: tpl.id, order: 0, status: 'active', excludeFromStats: false })
  await db.timeEntries.add({ id: `e-${name}`, createdAt: t, updatedAt: t, jobId, jobStageId: stageId, personId, kind: 'work', startAt: start, endAt: start + 3_600_000, source: 'live' })
  return { db, jobId, stageId, personId }
}
const send = async (db: RotempoDB, jobId: string) => readJobShare(await jobShareBytes(await buildJobShare(db, jobId)))

describe('sharing one job with another device', () => {
  it('adds the job with its stages, sessions, items and readings as a new job, matching types by built-in key', async () => {
    const a = await freshDb()
    await loadDemoData(a)
    const job = (await a.jobs.toArray()).find((j) => j.status === 'in_progress')!
    await createTorqueRepo(a).add(job.id, { mode: 'machine', spindle: '2717', mean: 0.39 })
    await a.photos.add({ id: 'p1', createdAt: 1, updatedAt: 1, jobId: job.id, blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), thumb: new Blob([new Uint8Array([4])]), width: 1, height: 1, tags: [], shapes: [], caption: 'demo' })
    // A session still open on device A.
    await a.timeEntries.add({ id: 'open1', createdAt: 1, updatedAt: 1, jobId: job.id, kind: 'work', startAt: Date.now() - 60_000, source: 'live', personId: (await a.people.toArray())[0]!.id })
    const count = async (db: typeof a, jobId: string, t: string) => (await db.table(t).where('jobId').equals(jobId).toArray()).filter((r) => !r.deletedAt).length

    const bytes = await jobShareBytes(await buildJobShare(a, job.id))
    const b = await freshDb() // another device: its own seed ids, no people
    const res = await importJobShare(b, await readJobShare(bytes))
    const copy = (await b.jobs.get(res.jobId))!
    // The job keeps its id (free on this device), so sending it again finds it.
    expect(copy.id).toBe(job.id)
    expect(res.merged).toBe(false)
    expect(copy.orderNumber).toBe(job.orderNumber)
    // Types are this device's own (matched by built-in key), not copies.
    expect((await b.jobTypes.get(copy.jobTypeId))?.builtinKey).toBe((await a.jobTypes.get(job.jobTypeId))?.builtinKey)
    expect(await b.jobTypes.count()).toBe(await a.jobTypes.count())
    for (const t of ['jobStages', 'timeEntries', 'jobItems', 'torqueMeasurements', 'photos', 'parts']) expect(await count(b, res.jobId, t), t).toBe(await count(a, job.id, t))
    // Stage links follow the new ids; the open session is closed; people come in inactive.
    const stages = new Set((await b.jobStages.where('jobId').equals(res.jobId).toArray()).map((s) => s.id))
    const entries = await b.timeEntries.where('jobId').equals(res.jobId).toArray()
    expect(entries.filter((e) => e.jobStageId).every((e) => stages.has(e.jobStageId!))).toBe(true)
    expect(entries.every((e) => e.endAt !== undefined)).toBe(true)
    expect(res.closedSessions).toBe(1)
    expect(res.newPeople.length).toBeGreaterThan(0)
    expect((await b.people.toArray()).every((p) => !p.active)).toBe(true)
    expect((await b.torqueMeasurements.where('jobId').equals(res.jobId).first())?.spindle).toBe('2717')
    const photo = (await b.photos.where('jobId').equals(res.jobId).first())!
    expect(photo.caption).toBe('demo')
    expect(new Uint8Array(await photo.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))

    // Importing the same file again joins it to the same job and adds nothing.
    const people = await b.people.count()
    const again = await importJobShare(b, await readJobShare(bytes))
    expect(again.jobId).toBe(res.jobId)
    expect(again.merged).toBe(true)
    expect(again.added).toBe(0)
    expect(again.newPeople).toEqual([])
    expect(await b.people.count()).toBe(people)
    expect(await b.jobs.count()).toBe(1)
    expect(await count(b, res.jobId, 'timeEntries')).toBe(entries.length)
    // "New job" on purpose still makes a separate copy, with new ids.
    const copy2 = await importJobShare(b, await readJobShare(bytes), null)
    expect(copy2.jobId).not.toBe(res.jobId)
    expect(await count(b, copy2.jobId, 'timeEntries')).toBe(entries.length)
    await a.delete(); await b.delete()
  })

  it('refuses a backup or any other file', async () => {
    const a = await freshDb()
    await expect(readJobShare(await createBackup(a, 'contraseña-larga'))).rejects.toBeInstanceOf(InvalidJobFileError)
    await expect(readJobShare(new TextEncoder().encode('hola'))).rejects.toBeInstanceOf(InvalidJobFileError)
    await a.delete()
  })

  it('joins two technicians\' jobs of the same order and model into one job on the lead\'s phone', async () => {
    const day = new Date(2026, 11, 14, 8).getTime()
    const ana = await techPhone('Ana', day)
    const luis = await techPhone('Luis', day + 7_200_000)
    const lead = await freshDb()
    const first = await importJobShare(lead, await send(ana.db, ana.jobId))
    expect(first.merged).toBe(false)
    const fileLuis = await send(luis.db, luis.jobId)
    // The model is matched by name and the order by text (case and spaces ignored).
    expect((await findMergeTarget(lead, fileLuis))?.by).toBe('order')
    const second = await importJobShare(lead, fileLuis)
    expect(second).toMatchObject({ merged: true, jobId: first.jobId, overlaps: [] })
    expect(await lead.jobs.count()).toBe(1)
    // Both sessions are on the same stage.
    const stages = await lead.jobStages.where('jobId').equals(first.jobId).toArray()
    expect(stages).toHaveLength(1)
    const entries = await lead.timeEntries.where('jobId').equals(first.jobId).toArray()
    expect(entries).toHaveLength(2)
    expect(entries.every((e) => e.jobStageId === stages[0]!.id)).toBe(true)
    expect((await lead.jobs.get(first.jobId))!.mergedFrom).toEqual([luis.jobId])

    // Luis sends again after more work, an edit and a deletion: only the changes come in.
    const t2 = Date.now()
    await luis.db.timeEntries.update(`e-${'Luis'}`, { endAt: day + 7_200_000 + 1_800_000, updatedAt: t2 })
    await luis.db.timeEntries.add({ id: 'e-Luis-2', createdAt: t2, updatedAt: t2, jobId: luis.jobId, jobStageId: luis.stageId, personId: luis.personId, kind: 'work', startAt: day + 86_400_000, endAt: day + 86_400_000 + 3_600_000, source: 'live' })
    await luis.db.timeEntries.add({ id: 'e-Luis-3', createdAt: t2, updatedAt: t2, jobId: luis.jobId, jobStageId: luis.stageId, personId: luis.personId, kind: 'work', startAt: day + 172_800_000, endAt: day + 172_800_000 + 60_000, source: 'live' })
    const third = await importJobShare(lead, await send(luis.db, luis.jobId))
    expect(third).toMatchObject({ merged: true, jobId: first.jobId, added: 2, updated: 1 })
    await luis.db.timeEntries.update('e-Luis-3', { deletedAt: t2 + 1, updatedAt: t2 + 1 })
    // Even with the order renamed on Luis's phone, the job is found as the one already joined.
    await luis.db.jobs.update(luis.jobId, { orderNumber: 'ORD-0007' })
    const fourth = await importJobShare(lead, await send(luis.db, luis.jobId))
    expect(fourth).toMatchObject({ merged: true, jobId: first.jobId, added: 0, updated: 1 })
    const live = (await lead.timeEntries.where('jobId').equals(first.jobId).toArray()).filter((e) => !e.deletedAt)
    expect(live.map((e) => e.id).sort()).toEqual(['e-Ana', 'e-Luis', 'e-Luis-2'])
    expect(live.find((e) => e.id === 'e-Luis')!.endAt).toBe(day + 7_200_000 + 1_800_000)
    for (const x of [ana.db, luis.db, lead]) await x.delete()
  })

  it('flags the same person\'s overlapping time and keeps this phone\'s job fields', async () => {
    const day = new Date(2026, 11, 14, 8).getTime()
    const ana = await techPhone('Ana', day)
    const lead = await freshDb()
    await importJobShare(lead, await send(ana.db, ana.jobId))
    await lead.jobs.update(ana.jobId, { greaseFilled: true })
    // The same hour typed again on another job of the same order (e.g. Ana made the job twice).
    const twin = await techPhone('Ana', day + 1_800_000)
    await twin.db.jobs.update(twin.jobId, { greaseFilled: false, notes: 'otra vez' })
    const file = await send(twin.db, twin.jobId)
    ;(file.tables.timeEntries[0] as { id: string }).id = 'e-Ana-twin'
    ;(file.job as { id: string }).id = 'j-Ana-twin'
    for (const r of [...file.tables.timeEntries, ...file.tables.jobStages] as unknown as Array<{ jobId: string }>) r.jobId = 'j-Ana-twin'
    const res = await importJobShare(lead, file)
    expect(res.merged).toBe(true)
    expect(res.overlaps).toEqual([{ person: 'Ana', startAt: day + 1_800_000 }])
    expect(res.conflicts.map((c) => c.field)).toEqual(['greaseFilled'])
    const job = (await lead.jobs.get(ana.jobId))!
    expect(job.greaseFilled).toBe(true)
    expect(job.notes).toBe('otra vez')
    for (const x of [ana.db, twin.db, lead]) await x.delete()
  })

  it('the job closes on the lead\'s phone when everyone who sent it has finished (1.42); stages done by different people make it ready for testing', async () => {
    const ana = await techPhone('Ana', Date.UTC(2026, 11, 14, 14))
    const beto = await techPhone('Beto', Date.UTC(2026, 11, 15, 14))
    const lead = await freshDb()
    await importJobShare(lead, await send(ana.db, ana.jobId))
    const res = await importJobShare(lead, await send(beto.db, beto.jobId))
    expect((await lead.jobs.get(res.jobId))?.status).toBe('in_progress')
    // Beto finishes his stage (the same template as Ana's): every stage is done here, so the job goes to testing.
    await beto.db.jobStages.update(beto.stageId, { status: 'done', updatedAt: 5_000 })
    await importJobShare(lead, await send(beto.db, beto.jobId))
    expect((await lead.jobs.get(res.jobId))?.status).toBe('testing')
    // Then he taps Terminar: his part is done, and Ana's is not.
    await beto.db.jobs.update(beto.jobId, { status: 'done', closedAt: 9_000, updatedAt: 9_000 })
    expect((await importJobShare(lead, await send(beto.db, beto.jobId))).part).toMatchObject({ stages: 0 })
    expect((await lead.jobs.get(res.jobId))?.status).toBe('testing')
    // Ana finishes too: done, with its close time.
    const older = await send(ana.db, ana.jobId)
    await ana.db.jobs.update(ana.jobId, { status: 'done', closedAt: 9_000, updatedAt: 9_000 })
    await importJobShare(lead, await send(ana.db, ana.jobId))
    expect(await lead.jobs.get(res.jobId)).toMatchObject({ status: 'done', closedAt: 9_000 })
    // An older file never moves it back.
    older.createdAt -= 1_000
    await importJobShare(lead, older)
    expect((await lead.jobs.get(res.jobId))?.status).toBe('done')
    for (const x of [ana.db, beto.db, lead]) await x.delete()
  })

  it('importing again after the job went to the trash adds it once, and a re-send updates instead of repeating', async () => {
    const ana = await techPhone('Ana', Date.UTC(2026, 11, 14, 14))
    const lead = await freshDb()
    const first = await importJobShare(lead, await send(ana.db, ana.jobId))
    await createJobRepo(lead).remove(first.jobId)
    const again = await importJobShare(lead, await send(ana.db, ana.jobId))
    expect(again.jobId).not.toBe(first.jobId)
    await ana.db.timeEntries.add({ id: 'e2', createdAt: 2, updatedAt: 2, jobId: ana.jobId, jobStageId: ana.stageId, personId: ana.personId, kind: 'work', startAt: 5e12, endAt: 5e12 + 60_000, source: 'live' })
    const third = await importJobShare(lead, await send(ana.db, ana.jobId))
    expect(third.jobId).toBe(again.jobId)
    expect(third.added).toBe(1)
    expect((await lead.timeEntries.where('jobId').equals(again.jobId).toArray()).filter((e) => !e.deletedAt)).toHaveLength(2)
    for (const x of [ana.db, lead]) await x.delete()
  })
})

describe('what the technician corrects reaches the lead (1.41)', () => {
  const day = new Date(2026, 11, 14, 8).getTime()
  const setup = async () => {
    const ana = await techPhone('Ana', day)
    const lead = await freshDb()
    const { jobId } = await importJobShare(lead, await send(ana.db, ana.jobId))
    return { ana, lead, jobId, resend: async () => importJobShare(lead, await send(ana.db, ana.jobId)), done: async () => { await ana.db.delete(); await lead.delete() } }
  }

  it('a job sent again while still punched in brings the time worked since', async () => {
    const x = await setup()
    await x.ana.db.timeEntries.add({ id: 'open', createdAt: 5, updatedAt: 5, jobId: x.ana.jobId, jobStageId: x.ana.stageId, personId: x.ana.personId, kind: 'work', startAt: day + 7_200_000, source: 'live' })
    const at = async (h: number) => { const f = await send(x.ana.db, x.ana.jobId); f.createdAt = day + h * 3_600_000; return f }
    const ten = await at(4), noon = await at(6)
    await importJobShare(x.lead, ten)
    expect((await x.lead.timeEntries.get('open'))!.endAt).toBe(day + 4 * 3_600_000)
    expect((await importJobShare(x.lead, noon)).updated).toBe(1)
    expect((await x.lead.timeEntries.get('open'))!.endAt).toBe(day + 6 * 3_600_000)
    // The older file again changes nothing, and neither does a new one once the lead corrected that time.
    await importJobShare(x.lead, ten)
    expect((await x.lead.timeEntries.get('open'))!.endAt).toBe(day + 6 * 3_600_000)
    await x.lead.timeEntries.update('open', { endAt: day + 5 * 3_600_000, updatedAt: Date.now() })
    await importJobShare(x.lead, await at(8))
    expect((await x.lead.timeEntries.get('open'))!.endAt).toBe(day + 5 * 3_600_000)
    await x.done()
  })

  it('takes a reopened stage, quantity, notes, customer and "waiting for parts"', async () => {
    const x = await setup()
    await x.ana.db.jobStages.update(x.ana.stageId, { status: 'done', updatedAt: 10 })
    await x.ana.db.jobs.update(x.ana.jobId, { status: 'testing', updatedAt: 10 })
    await x.resend()
    expect((await x.lead.jobs.get(x.jobId))!.status).toBe('testing')
    await x.ana.db.jobStages.update(x.ana.stageId, { status: 'active', updatedAt: 20 })
    await x.ana.db.customers.add({ id: 'c1', createdAt: 1, updatedAt: 1, name: 'Acme' })
    await x.ana.db.jobs.update(x.ana.jobId, { status: 'waiting_parts', quantity: 2, notes: 'falta un sello', customerId: 'c1', updatedAt: 20 })
    const res = await x.resend()
    const job = (await x.lead.jobs.get(x.jobId))!
    expect(job).toMatchObject({ status: 'waiting_parts', quantity: 2, notes: 'falta un sello' })
    expect((await x.lead.customers.get(job.customerId!))?.name).toBe('Acme')
    expect((await x.lead.jobStages.get(x.ana.stageId))!.status).toBe('active')
    expect(res.conflicts).toEqual([])
    expect(res.changed).toContainEqual({ field: 'quantity', mine: '1', theirs: '2' })
    // Nothing new: nothing changes, and what the lead edits here is not undone by the next file.
    await x.lead.jobs.update(x.jobId, { quantity: 3 })
    expect(await x.resend()).toMatchObject({ changed: [], conflicts: [] })
    expect((await x.lead.jobs.get(x.jobId))!.quantity).toBe(3)
    // Both changed it: the lead's value stays and it is reported.
    await x.ana.db.jobs.update(x.ana.jobId, { quantity: 5, updatedAt: 30 })
    expect((await x.resend()).conflicts).toEqual([{ field: 'quantity', mine: '3', theirs: '5' }])
    await x.done()
  })

  it('what was undone after sending is undone on the lead too, but not what the lead corrected', async () => {
    for (const corrected of [false, true]) {
      const x = await setup()
      const live = async (db: RotempoDB) => (await db.timeEntries.toArray()).filter((e) => !e.deletedAt).map((e) => [e.startAt, e.endAt, !!e.overtime]).sort()
      const before = await live(x.lead)
      const clock = fakeClock(Date.now() - 5 * 60_000)
      const punch = createPunchService(x.ana.db, clock)
      await punch.markOvertime(['e-Ana'])
      clock.advance(1000)
      await punch.addOvertime([x.ana.personId], x.ana.jobId, x.ana.stageId, day, 7_200_000)
      await x.resend()
      expect(await live(x.lead)).toEqual(await live(x.ana.db))
      expect(await live(x.lead)).toHaveLength(2)
      if (corrected) await x.lead.timeEntries.toCollection().modify((e) => { e.endAt! += 60_000; e.updatedAt = Date.now() + 1 })
      const mine = await live(x.lead)
      expect(await punch.undo() && await punch.undo()).toBe(true)
      await x.resend()
      expect(await live(x.lead)).toEqual(corrected ? mine : before)
      await x.done()
    }
  })

  it('hours missing on that phone because an old backup was restored stay on the lead', async () => {
    const x = await setup()
    await x.ana.db.timeEntries.delete('e-Ana')
    await x.resend()
    expect((await x.lead.timeEntries.toArray()).filter((e) => !e.deletedAt)).toHaveLength(1)
    await x.done()
  })

  it('an older file imported after a newer one takes nothing back', async () => {
    const x = await setup()
    const old = await send(x.ana.db, x.ana.jobId)
    await x.ana.db.jobs.update(x.ana.jobId, { quantity: 4, updatedAt: 40 })
    const now = await send(x.ana.db, x.ana.jobId)
    now.createdAt = old.createdAt + 1000
    await importJobShare(x.lead, now)
    await importJobShare(x.lead, old)
    expect((await x.lead.jobs.get(x.jobId))!.quantity).toBe(4)
    await x.done()
  })

  it('a job joined with an earlier version (nothing remembered) also takes the newer change', async () => {
    const x = await setup()
    await x.lead.jobs.update(x.jobId, { sources: undefined, updatedAt: 2_000 })
    await x.lead.jobStages.update(x.ana.stageId, { status: 'done', updatedAt: 2_000 })
    await x.ana.db.jobs.update(x.ana.jobId, { quantity: 2, status: 'waiting_parts', updatedAt: 3_000 })
    await x.ana.db.jobStages.update(x.ana.stageId, { status: 'active', updatedAt: 3_000 })
    await x.resend()
    expect(await x.lead.jobs.get(x.jobId)).toMatchObject({ quantity: 2, status: 'waiting_parts' })
    expect((await x.lead.jobStages.get(x.ana.stageId))!.status).toBe('active')
    await x.done()
  })

  it('one of several technicians cannot change the order of the joined job', async () => {
    const x = await setup()
    const luis = await techPhone('Luis', day + 7_200_000)
    await importJobShare(x.lead, await send(luis.db, luis.jobId))
    await x.ana.db.jobs.update(x.ana.jobId, { orderNumber: 'ORD-8', updatedAt: 50 })
    expect((await x.resend()).conflicts).toEqual([{ field: 'orderNumber', mine: 'ORD-7', theirs: 'ORD-8' }])
    expect((await x.lead.jobs.get(x.jobId))!.orderNumber).toBe('ORD-7')
    await luis.db.delete(); await x.done()
  })
})

describe('the same work typed differently on two phones (1.41)', () => {
  const day = new Date(2026, 11, 14, 8).getTime()

  it('joins VP 730 with vp-730 and José with Jose, and says so when the model really is another', async () => {
    const jose = await techPhone('José', day), otro = await techPhone('Jose', day + 7_200_000), tres = await techPhone('Eva', day)
    await jose.db.models.update('m-José', { name: 'VP 730' })
    await otro.db.models.update('m-Jose', { name: 'vp-730' })
    await tres.db.models.update('m-Eva', { name: 'VP 73.0' })
    const lead = await freshDb()
    const a = await importJobShare(lead, await send(jose.db, jose.jobId))
    const b = await importJobShare(lead, await send(otro.db, otro.jobId))
    expect(b).toMatchObject({ merged: true, jobId: a.jobId, newPeople: [], conflicts: [] })
    expect(await lead.people.count()).toBe(1)
    const c = await importJobShare(lead, await send(tres.db, tres.jobId))
    expect(c).toMatchObject({ merged: false, sameOrder: [a.jobId] })
    for (const x of [jose.db, otro.db, tres.db, lead]) await x.delete()
  })

  it('joins pieces by serial number, filling in what each one wrote, also when sent again', async () => {
    const ana = await techPhone('Ana', day), luis = await techPhone('Luis', day + 7_200_000)
    for (const x of [ana, luis]) await x.db.jobs.update(x.jobId, { quantity: 2 })
    const item = (id: string, jobId: string, n: number, more: object) => ({ id, jobId, createdAt: n, updatedAt: n, ...more })
    await ana.db.jobItems.bulkAdd([item('a1', ana.jobId, 1, { serialNumber: 'SN-1', arrivalSet: 40 }), item('a2', ana.jobId, 2, {})])
    await luis.db.jobItems.bulkAdd([item('l1', luis.jobId, 1, { serialNumber: 'sn 1', arrivalReal: 35 }), item('l2', luis.jobId, 2, { serialNumber: 'SN-2' }), item('l3', luis.jobId, 3, {})])
    const lead = await freshDb()
    const { jobId } = await importJobShare(lead, await send(ana.db, ana.jobId))
    const pieces = async () => (await lead.jobItems.where('jobId').equals(jobId).toArray()).filter((i) => !i.deletedAt).sort((x, y) => x.createdAt - y.createdAt)
    expect((await importJobShare(lead, await send(luis.db, luis.jobId))).extraPieces).toBeUndefined()
    expect(await pieces()).toMatchObject([{ id: 'a1', serialNumber: 'SN-1', arrivalSet: 40, arrivalReal: 35 }, { id: 'a2', serialNumber: 'SN-2' }])
    // Luis corrects a serial and sends again: the same piece changes, none is added.
    await luis.db.jobItems.update('l2', { serialNumber: 'SN-22', updatedAt: 99 })
    await importJobShare(lead, await send(luis.db, luis.jobId))
    expect((await pieces()).map((i) => i.serialNumber)).toEqual(['SN-1', 'SN-22'])
    // A third one does not fit the quantity: it comes in and is pointed out.
    await luis.db.jobItems.update('l3', { serialNumber: 'SN-3', updatedAt: 100 })
    expect((await importJobShare(lead, await send(luis.db, luis.jobId))).extraPieces).toEqual({ total: 3, quantity: 2 })
    for (const x of [ana.db, luis.db, lead]) await x.delete()
  })
})

describe('sending through a share sheet that refuses .rtjob', () => {
  it('the .rtjob.txt form (base64 text) reads back as the same job', async () => {
    const { jobShareTextFile } = await import('../../src/data/jobShare')
    const ana = await techPhone('Ana', new Date(2026, 11, 14, 8).getTime())
    const bytes = await jobShareBytes(await buildJobShare(ana.db, ana.jobId, 'Ana'))
    const file = jobShareTextFile(bytes, 'rotempo-trabajo-WO-100001-Ana.rtjob')
    expect(file.name).toBe('rotempo-trabajo-WO-100001-Ana.rtjob.txt')
    expect(file.type).toBe('text/plain')
    const back = await readJobShare(new Uint8Array(await file.arrayBuffer()))
    expect(back.job.id).toBe(ana.jobId)
    expect(back.from).toBe('Ana')
    await expect(readJobShare(new TextEncoder().encode('hola') as Uint8Array<ArrayBuffer>)).rejects.toBeInstanceOf(InvalidJobFileError)
  })
})

describe('file from a newer app (1.63)', () => {
  it('is refused, not imported with parts missing', async () => {
    const db = await freshDb()
    const p = { app: 'rotempo', kind: 'job', schemaVersion: db.verno + 1, job: { id: 'j' }, tables: {}, catalogs: {} }
    await expect(readJobShare(await jobShareBytes(p as never))).rejects.toBeInstanceOf(NewerFileError)
  })
})
