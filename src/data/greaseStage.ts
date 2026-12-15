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
      const spindle = type.builtinKey === 'spindle'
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
