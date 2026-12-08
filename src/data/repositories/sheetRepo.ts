import type { RotempoDB } from '../db'
import type { ItemSheet, Job, JobItem, LaserMark, SheetFieldConfig } from '../../domain/types'
import { BUILTIN_FIELDS, type SheetData, type SheetFieldDef } from '../../domain/sheets'
import { newId, now } from '../ids'
import { audit } from '../audit'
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

export const emptySheet = (): SheetData => ({ values: {}, torqueReadings: [], torqueUnit: 'lbf_in' })

export const createSheetRepo = (db: RotempoDB) => ({
  async get(jobItemId: string, phase: ItemSheet['phase']) {
    return live(await db.itemSheets.where('[jobItemId+phase]').equals([jobItemId, phase]).toArray())[0]
  },

  async save(item: JobItem, phase: ItemSheet['phase'], data: SheetData, diffReasons: Record<string, string> = {}) {
    await db.transaction('rw', [db.itemSheets, db.auditLog], async () => {
      const existing = live(await db.itemSheets.where('[jobItemId+phase]').equals([item.id, phase]).toArray())[0]
      const t = now()
      const next: ItemSheet = existing
        ? { ...existing, ...data, diffReasons, updatedAt: t }
        : { id: newId(), createdAt: t, updatedAt: t, jobId: item.jobId, jobItemId: item.id, phase, ...data, diffReasons }
      await db.itemSheets.put(next)
      await audit(db, 'itemSheet', next.id, existing ? 'update' : 'create', existing, next)
    })
  },

  /** Last departure sheet for the same customer and model (reference for the next job). */
  async previousConfig(job: Job, excludeItemId: string): Promise<{ sheet: ItemSheet; item: JobItem; job: Job } | undefined> {
    if (!job.modelId) return undefined
    const jobs = live(await db.jobs.where('modelId').equals(job.modelId).toArray())
      .filter((j) => j.customerId === job.customerId)
    const byId = new Map(jobs.map((j) => [j.id, j]))
    const sheets = live(await db.itemSheets.toArray())
      .filter((s) => s.phase === 'departure' && byId.has(s.jobId) && s.jobItemId !== excludeItemId)
      .sort((a, b) => b.updatedAt - a.updatedAt)
    const s = sheets[0]
    if (!s) return undefined
    const item = await db.jobItems.get(s.jobItemId)
    return item ? { sheet: s, item, job: byId.get(s.jobId)! } : undefined
  },

  /** Every visit of a serial number: jobs, sheets and laser marks. */
  async serialHistory(serial: string) {
    const key = serial.trim()
    if (!key) return []
    const items = live(await db.jobItems.where('serialNumber').equals(key).toArray())
    const out: Array<{ item: JobItem; job: Job; arrival?: ItemSheet; departure?: ItemSheet; marks: LaserMark[] }> = []
    for (const item of items) {
      const job = await db.jobs.get(item.jobId)
      if (!job || job.deletedAt) continue
      const sheets = live(await db.itemSheets.where('jobItemId').equals(item.id).toArray())
      out.push({
        item, job,
        arrival: sheets.find((s) => s.phase === 'arrival'),
        departure: sheets.find((s) => s.phase === 'departure'),
        marks: live(await db.laserMarks.where('jobItemId').equals(item.id).toArray()),
      })
    }
    return out.sort((a, b) => b.job.receivedAt - a.job.receivedAt)
  },
})
