import type { RotempoDB } from '../db'
import type { SheetFieldConfig } from '../../domain/types'
import { BUILTIN_FIELDS, type SheetFieldDef } from '../../domain/sheets'
import { live } from '../../domain/time'

/** Field list for a type/model: built-ins, then type overrides, then model overrides (by key). */
export async function resolveFields(db: RotempoDB, jobTypeId?: string, modelId?: string): Promise<SheetFieldDef[]> {
  const all = live(await db.sheetFields.toArray())
  const map = new Map<string, SheetFieldDef & { order: number; active: boolean }>()
  BUILTIN_FIELDS.forEach((f, i) => map.set(f.key, { ...f, order: i, active: true }))
  const apply = (rows: SheetFieldConfig[]) => {
    for (const r of rows) map.set(r.key, { ...(map.get(r.key) ?? {}), ...r, options: r.options ?? map.get(r.key)?.options })
  }
  apply(all.filter((r) => !r.jobTypeId && !r.modelId))
  if (jobTypeId) apply(all.filter((r) => r.jobTypeId === jobTypeId && !r.modelId))
  if (modelId) apply(all.filter((r) => r.modelId === modelId))
  return [...map.values()].filter((f) => f.active).sort((a, b) => a.order - b.order)
}
