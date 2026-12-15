import type { RotempoDB } from './db'
import type { StageConfig, StageTemplate } from '../domain/types'
import { newId, now } from './ids'
import { live } from '../domain/time'
import { resolveStageTemplates } from './repositories/jobRepo'

export const GREASE_STAGE = 'greaseFill'

/**
 * 1.38: "Grease filling" is its own stage, so its time is measured apart from Assembly.
 * Added once per device (a template that was deleted later is not brought back):
 *  - spindle jobs get it right after Assembly (at the end if they have no Assembly);
 *  - other job types get it listed but turned off, so it can be switched on in Catalogs > Stages per type.
 * Only jobs created from now on get the stage; existing jobs keep the stages they have.
 */
export async function addGreaseStage(db: RotempoDB): Promise<boolean> {
  return db.transaction('rw', [db.jobTypes, db.stageTemplates, db.stageConfigs], async () => {
    const all = await db.stageTemplates.toArray()
    if (all.some((s) => s.builtinKey === GREASE_STAGE)) return false
    const templates = live(all).sort((a, b) => a.order - b.order)
    const types = live(await db.jobTypes.toArray())
    const configs = live(await db.stageConfigs.toArray())

    // What each type (and each model with its own list) uses today, before the new stage exists.
    const groups: Array<{ jobTypeId: string; modelId?: string; spindle: boolean; rows: Array<{ id: string; active: boolean }>; old: StageConfig[] }> = []
    for (const type of types) {
      const spindle = isSpindleType(type)
      const mine = configs.filter((c) => c.jobTypeId === type.id)
      const models = [...new Set(mine.map((c) => c.modelId ?? ''))]
      if (!models.includes('')) {
        // No list for the type yet: it used every active stage. Write that list down so the new stage can be placed.
        const used = await resolveStageTemplates(db, type.id)
        const usedIds = new Set(used.map((s) => s.id))
        groups.push({ jobTypeId: type.id, spindle, old: [], rows: [
          ...used.map((s) => ({ id: s.id, active: true })),
          ...templates.filter((s) => !usedIds.has(s.id)).map((s) => ({ id: s.id, active: false })),
        ] })
      }
      for (const m of models) {
        const old = mine.filter((c) => (c.modelId ?? '') === m).sort((a, b) => a.order - b.order)
        groups.push({ jobTypeId: type.id, modelId: m || undefined, spindle, old, rows: old.map((c) => ({ id: c.stageTemplateId, active: c.active })) })
      }
    }

    const t = now()
    const assembly = templates.find((s) => s.builtinKey === 'assembly')
    const tpl: StageTemplate = {
      id: newId(), createdAt: t, updatedAt: t, builtinKey: GREASE_STAGE, active: true,
      order: assembly ? assembly.order + 0.5 : (templates.at(-1)?.order ?? 0) + 1,
    }
    await db.stageTemplates.add(tpl)

    for (const g of groups) {
      const rows = [...g.rows]
      const at = rows.findIndex((r) => r.id === assembly?.id)
      if (g.spindle) rows.splice(at >= 0 ? at + 1 : rows.filter((r) => r.active).length, 0, { id: tpl.id, active: true })
      else rows.push({ id: tpl.id, active: false })
      for (const o of g.old) await db.stageConfigs.put({ ...o, deletedAt: t, updatedAt: t })
      await db.stageConfigs.bulkAdd(rows.map((r, i): StageConfig => ({
        id: newId(), createdAt: t, updatedAt: t, jobTypeId: g.jobTypeId, modelId: g.modelId, stageTemplateId: r.id, order: i, active: r.active,
      })))
    }
    return true
  })
}

/** A spindle type: the built-in one, or one the user created and named "Spindle…". */
export const isSpindleType = (type: { builtinKey?: string; name?: string }) =>
  type.builtinKey === 'spindle' || (!type.builtinKey && /spindle/i.test(type.name ?? ''))

/**
 * 1.39: 1.38 only gave the stage to new jobs, so the spindle jobs already on the board didn't have it.
 * Once per device, every open spindle job (not in testing, done or shipped) gets "Grease filling" as a pending
 * stage right after Assembly; it can be skipped like any stage. Spindle types the user created by hand get it
 * switched on in their stage list too. Nothing happens if the user deleted the stage from the catalog.
 */
export async function addGreaseStageToOpenJobs(db: RotempoDB): Promise<number> {
  return db.transaction('rw', [db.settings, db.jobTypes, db.stageTemplates, db.stageConfigs, db.jobs, db.jobStages], async () => {
    const settings = await db.settings.get('app')
    if (!settings || settings.greaseStageOpenJobs) return 0
    const t = now()
    const templates = live(await db.stageTemplates.toArray())
    const grease = templates.find((s) => s.builtinKey === GREASE_STAGE)
    const assembly = templates.find((s) => s.builtinKey === 'assembly')
    let added = 0
    if (grease) {
      const spindleTypes = live(await db.jobTypes.toArray()).filter(isSpindleType)
      // Hand-made spindle types got the stage switched off in 1.38: switch it on, after Assembly.
      for (const type of spindleTypes.filter((x) => !x.builtinKey)) {
        const mine = live(await db.stageConfigs.where('jobTypeId').equals(type.id).toArray())
        for (const m of new Set(mine.map((c) => c.modelId ?? ''))) {
          const list = mine.filter((c) => (c.modelId ?? '') === m).sort((a, b) => a.order - b.order)
          const g = list.find((c) => c.stageTemplateId === grease.id)
          if (g?.active) continue
          const rest = list.filter((c) => c !== g)
          const at = rest.findIndex((c) => c.stageTemplateId === assembly?.id)
          const row: StageConfig = g ? { ...g, active: true } : { id: newId(), createdAt: t, updatedAt: t, jobTypeId: type.id, modelId: m || undefined, stageTemplateId: grease.id, order: 0, active: true }
          rest.splice(at >= 0 ? at + 1 : rest.filter((c) => c.active).length, 0, row)
          for (const [i, c] of rest.entries()) await db.stageConfigs.put({ ...c, order: i, updatedAt: t })
        }
      }
      const ids = new Set(spindleTypes.map((x) => x.id))
      const jobs = live(await db.jobs.toArray()).filter((j) => ids.has(j.jobTypeId) && j.timingMode === 'stages' && ['received', 'in_progress', 'waiting_parts'].includes(j.status))
      for (const job of jobs) {
        const list = live(await db.jobStages.where('jobId').equals(job.id).toArray()).sort((a, b) => a.order - b.order)
        if (!list.length || list.some((s) => s.stageTemplateId === grease.id)) continue
        const at = list.findIndex((s) => s.stageTemplateId === assembly?.id)
        const pos = at >= 0 ? at + 1 : list.length
        for (const s of list.slice(pos)) await db.jobStages.put({ ...s, order: s.order + 1, updatedAt: t })
        const prev = list[pos - 1]
        await db.jobStages.add({ id: newId(), createdAt: t, updatedAt: t, jobId: job.id, stageTemplateId: grease.id, order: prev ? prev.order + 1 : 0, status: 'pending', excludeFromStats: false })
        added++
      }
    }
    await db.settings.put({ ...settings, greaseStageOpenJobs: true, updatedAt: t })
    return added
  })
}
