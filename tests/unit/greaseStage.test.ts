import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { ensureSeeded } from '../../src/data/seed'
import { addGreaseStage, addGreaseStageToOpenJobs } from '../../src/data/greaseStage'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import { createPunchService } from '../../src/data/punchService'
import { newId, now } from '../../src/data/ids'
import type { RotempoDB } from '../../src/data/db'

const keysOf = async (db: RotempoDB, jobId: string) => {
  const tpl = new Map((await db.stageTemplates.toArray()).map((s) => [s.id, s.builtinKey]))
  return (await db.jobStages.where('jobId').equals(jobId).sortBy('order')).map((s) => tpl.get(s.stageTemplateId))
}
const newJob = async (db: RotempoDB, type: string) => {
  const t = (await db.jobTypes.toArray()).find((x) => x.builtinKey === type)!
  return createJobRepo(db).create({ jobTypeId: t.id, quantity: 1, timingMode: 'stages', status: 'received', isRework: false, excludeFromStats: false, receivedAt: Date.now() })
}

describe('grease filling stage (1.38)', () => {
  it('new spindle jobs get it right after assembly; heads and chucks do not', async () => {
    const db = await freshDb()
    await ensureSeeded(db)
    const sp = await newJob(db, 'spindle')
    expect(await keysOf(db, sp.id)).toEqual(['disassembly', 'inspection', 'cleaning', 'partsCheck', 'assembly', 'greaseFill', 'calibration', 'laserMarking', 'finalTest'])
    const head = await newJob(db, 'head')
    expect(await keysOf(db, head.id)).not.toContain('greaseFill')
    expect(await keysOf(db, head.id)).toHaveLength(8)
  })

  it('an existing device gets it once, keeps its own stage lists, and existing jobs keep their stages', async () => {
    const db = await freshDb()
    await ensureSeeded(db)
    // Simulate a device from before 1.38: no grease template, no lists.
    const g = (await db.stageTemplates.toArray()).find((s) => s.builtinKey === 'greaseFill')!
    await db.stageTemplates.delete(g.id)
    await db.stageConfigs.clear()
    const old = await newJob(db, 'spindle')
    // A spindle model with its own list (no calibration).
    const type = (await db.jobTypes.toArray()).find((x) => x.builtinKey === 'spindle')!
    const tpls = (await db.stageTemplates.orderBy('order').toArray()).filter((s) => s.builtinKey !== 'calibration')
    const t = now()
    await db.stageConfigs.bulkAdd(tpls.map((s, i) => ({ id: newId(), createdAt: t, updatedAt: t, jobTypeId: type.id, modelId: 'm1', stageTemplateId: s.id, order: i, active: true })))

    expect(await addGreaseStage(db)).toBe(true)
    expect(await addGreaseStage(db)).toBe(false)
    expect(await keysOf(db, old.id)).not.toContain('greaseFill')
    const sp = await newJob(db, 'spindle')
    expect(await keysOf(db, sp.id)).toEqual(['disassembly', 'inspection', 'cleaning', 'partsCheck', 'assembly', 'greaseFill', 'calibration', 'laserMarking', 'finalTest'])
    const m = await createJobRepo(db).create({ jobTypeId: type.id, modelId: 'm1', quantity: 1, timingMode: 'stages', status: 'received', isRework: false, excludeFromStats: false, receivedAt: Date.now() })
    expect(await keysOf(db, m.id)).toEqual(['disassembly', 'inspection', 'cleaning', 'partsCheck', 'assembly', 'greaseFill', 'laserMarking', 'finalTest'])
    expect(await keysOf(db, (await newJob(db, 'chuck')).id)).not.toContain('greaseFill')
  })

  it('is not brought back after the user deletes it', async () => {
    const db = await freshDb()
    await ensureSeeded(db)
    const g = (await db.stageTemplates.toArray()).find((s) => s.builtinKey === 'greaseFill')!
    await db.stageTemplates.update(g.id, { deletedAt: now() })
    await ensureSeeded(db)
    expect((await db.stageTemplates.toArray()).filter((s) => s.builtinKey === 'greaseFill')).toHaveLength(1)
  })

  it('1.39: open spindle jobs from before get the stage once, right after assembly', async () => {
    const db = await freshDb()
    const grease = (await db.stageTemplates.toArray()).find((s) => s.builtinKey === 'greaseFill')!
    // Jobs made before 1.38: no grease stage.
    const strip = async (jobId: string) => {
      const list = (await db.jobStages.where('jobId').equals(jobId).sortBy('order'))
      for (const s of list) if (s.stageTemplateId === grease.id) await db.jobStages.delete(s.id)
      for (const [i, s] of list.filter((x) => x.stageTemplateId !== grease.id).entries()) await db.jobStages.update(s.id, { order: i })
    }
    const open = await newJob(db, 'spindle')
    const shipped = await newJob(db, 'spindle')
    const head = await newJob(db, 'head')
    for (const j of [open, shipped]) await strip(j.id)
    await db.jobs.update(shipped.id, { status: 'shipped' })
    const assembly = (await db.jobStages.where('jobId').equals(open.id).toArray()).find((s) => s.order === 4)!
    await db.jobStages.update(assembly.id, { status: 'done' })
    // A spindle type made by hand.
    const t = now()
    const custom = { id: newId(), createdAt: t, updatedAt: t, name: 'Spindle HSK', active: true, order: 9 }
    await db.jobTypes.add(custom)
    await db.settings.update('app', { greaseStageOpenJobs: undefined })

    expect(await addGreaseStageToOpenJobs(db)).toBe(1)
    expect(await addGreaseStageToOpenJobs(db)).toBe(0)
    expect(await keysOf(db, open.id)).toEqual(['disassembly', 'inspection', 'cleaning', 'partsCheck', 'assembly', 'greaseFill', 'calibration', 'laserMarking', 'finalTest'])
    const added = (await db.jobStages.where('jobId').equals(open.id).toArray()).find((s) => s.stageTemplateId === grease.id)!
    expect(added.status).toBe('pending')
    expect(await keysOf(db, shipped.id)).not.toContain('greaseFill')
    expect(await keysOf(db, head.id)).not.toContain('greaseFill')
    const c = await createJobRepo(db).create({ jobTypeId: custom.id, quantity: 1, timingMode: 'stages', status: 'received', isRework: false, excludeFromStats: false, receivedAt: Date.now() })
    expect(await keysOf(db, c.id)).toEqual(['disassembly', 'inspection', 'cleaning', 'partsCheck', 'assembly', 'greaseFill', 'calibration', 'laserMarking', 'finalTest'])
  })

  it('1.40: finishing the grease stage answers yes, skipping it answers no, and undo takes it back', async () => {
    const db = await freshDb()
    const punch = createPunchService(db)
    const grease = (await db.stageTemplates.toArray()).find((s) => s.builtinKey === 'greaseFill')!
    const stageOf = async (jobId: string) => (await db.jobStages.where('jobId').equals(jobId).toArray()).find((s) => s.stageTemplateId === grease.id)!
    const a = await newJob(db, 'spindle')
    await punch.finishStage(a.id, (await stageOf(a.id)).id)
    expect((await db.jobs.get(a.id))!.greaseFilled).toBe(true)
    await punch.undo()
    expect((await db.jobs.get(a.id))!.greaseFilled).toBeUndefined()
    const b = await newJob(db, 'spindle')
    await punch.finishStage(b.id, (await stageOf(b.id)).id, 'skipped')
    expect((await db.jobs.get(b.id))!.greaseFilled).toBe(false)
  })
})

