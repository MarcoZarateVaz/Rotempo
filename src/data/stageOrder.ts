/**
 * 1.57 (Joker): Inspection goes before Polishing (the built-in stage "cleaning"), in every job and every stage list.
 * Databases and files from before this schema version still have them the other way round.
 */
export const INSPECTION_FIRST = 9

interface Ordered { order: number; deletedAt?: number }
interface Template extends Ordered { id: string; builtinKey?: string }

/** The rows that change (as copies): in each group, the two stages trade places if Polishing comes first. */
function trade<T extends Ordered>(rows: readonly T[], group: (r: T) => string, keyOf: (r: T) => string | undefined): T[] {
  const pairs = new Map<string, { cleaning?: T; inspection?: T }>()
  for (const r of rows) {
    const key = keyOf(r)
    if (r.deletedAt || (key !== 'cleaning' && key !== 'inspection')) continue
    const pair = pairs.get(group(r)) ?? {}
    pair[key] ??= r
    pairs.set(group(r), pair)
  }
  return [...pairs.values()].flatMap(({ cleaning: c, inspection: i }) =>
    (c && i && c.order < i.order ? [{ ...c, order: i.order }, { ...i, order: c.order }] : []))
}

const byTemplate = (templates: readonly Template[]) => {
  const keys = new Map(templates.map((t) => [t.id, t.builtinKey]))
  return (r: { stageTemplateId: string }) => keys.get(r.stageTemplateId)
}

export const tradeTemplates = <T extends Template>(templates: readonly T[]) => trade(templates, () => '', (t) => t.builtinKey)
export const tradeConfigs = <T extends Ordered & { stageTemplateId: string; jobTypeId: string; modelId?: string }>(rows: readonly T[], templates: readonly Template[]) =>
  trade(rows, (r) => `${r.jobTypeId}|${r.modelId ?? ''}`, byTemplate(templates))
export const tradeJobStages = <T extends Ordered & { stageTemplateId: string; jobId: string }>(rows: readonly T[], templates: readonly Template[]) =>
  trade(rows, (r) => r.jobId, byTemplate(templates))

/** The tables of a file (a shared job or a backup) with the new order. Doing it twice changes nothing. */
export function inspectionFirst<T extends object>(tables: T, templates: readonly unknown[]): T {
  const t = tables as { stageTemplates?: Array<Template & { id: string }>; stageConfigs?: never[]; jobStages?: never[] }
  const tpl = templates as Template[]
  const put = <R extends { id: string }>(rows: R[] | undefined, changed: R[]) => {
    const by = new Map(changed.map((r) => [r.id, r]))
    return rows?.map((r) => by.get(r.id) ?? r)
  }
  return {
    ...tables,
    ...(t.stageTemplates && { stageTemplates: put(t.stageTemplates, tradeTemplates(t.stageTemplates)) }),
    ...(t.stageConfigs && { stageConfigs: put(t.stageConfigs, tradeConfigs(t.stageConfigs, tpl)) }),
    ...(t.jobStages && { jobStages: put(t.jobStages, tradeJobStages(t.jobStages, tpl)) }),
  }
}
