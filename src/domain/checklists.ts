import type { ChecklistTemplate } from './types'

/** Checklists that apply to a job (and optionally a stage). Unset scope fields mean "any". */
export function applicableChecklists(templates: ChecklistTemplate[], jobTypeId: string, modelId: string | undefined, stageTemplateId: string | undefined): ChecklistTemplate[] {
  return templates.filter(
    (c) =>
      c.active && !c.deletedAt &&
      (!c.jobTypeId || c.jobTypeId === jobTypeId) &&
      (!c.modelId || c.modelId === modelId) &&
      (c.stageTemplateId ?? undefined) === stageTemplateId,
  )
}
