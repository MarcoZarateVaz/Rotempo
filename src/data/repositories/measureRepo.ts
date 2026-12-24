import type { RotempoDB } from '../db'
import type { Job, Measure, Photo } from '../../domain/types'
import { byCreated } from '../../domain/measures'
import { newId, now } from '../ids'
import { audit } from '../audit'

export type MeasureDraft = Measure & { photo?: Photo }

/**
 * Gripper measurements (1.55). A job starts with the ones of the last job of the same model (names and reference
 * photos, without numbers), or with a first one when `firstName` is given (grippers). They are only suggestions, with their ids already chosen: `ensure` stores them
 * the first time something is written, so opening a job changes nothing.
 */
export const createMeasureRepo = (db: RotempoDB) => {
  // Chosen once per job and place, so a box being typed in stays the same one when the suggestion is stored.
  const draftIds = new Map<string, string>()
  const draftId = (key: string) => { if (!draftIds.has(key)) draftIds.set(key, newId()); return draftIds.get(key)! }
  const stored = async (jobId: string) => {
    const rows = await db.measures.where('jobId').equals(jobId).toArray()
    // A deleted one still counts: the first measurement does not come back by itself.
    return { any: rows.length > 0, live: rows.filter((m) => !m.deletedAt).sort(byCreated) }
  }
  const photosOf = async (jobId: string) => (await db.photos.where('jobId').equals(jobId).toArray()).filter((p) => p.measureId && !p.deletedAt).sort(byCreated)
  const withPhotos = (rows: Measure[], photos: Photo[]): MeasureDraft[] => rows.map((m) => ({ ...m, photo: photos.find((p) => p.measureId === m.id) }))

  const repo = {
    /** What the job shows; `draft` = suggestions, not stored yet. */
    async list(job: Pick<Job, 'id' | 'jobTypeId' | 'modelId'>, firstName?: string): Promise<{ draft: boolean; rows: MeasureDraft[] }> {
      const own = await stored(job.id)
      if (own.any) return { draft: false, rows: withPhotos(own.live, await photosOf(job.id)) }
      const base = (i: number) => ({ id: draftId(`${job.id}:${i}`), createdAt: i, updatedAt: 0, jobId: job.id, values: [] })
      if (job.modelId) {
        const jobs = (await db.jobs.where('modelId').equals(job.modelId).toArray())
          .filter((j) => !j.deletedAt && j.id !== job.id && j.jobTypeId === job.jobTypeId).sort((a, b) => b.createdAt - a.createdAt)
        for (const j of jobs) {
          const last = await stored(j.id)
          if (!last.any) continue
          if (!last.live.length) break // they were deleted there: not suggested again
          const photos = await photosOf(j.id)
          return { draft: true, rows: last.live.map((m, i) => ({ ...base(i), name: m.name, photo: photos.find((p) => p.measureId === m.id) })) }
        }
      }
      return { draft: true, rows: firstName ? [{ ...base(0), name: firstName }] : [] }
    },
    /** Stores the suggestions the job is showing, if it has none of its own yet. */
    async ensure(job: Pick<Job, 'id' | 'jobTypeId' | 'modelId'>, firstName?: string): Promise<void> {
      await db.transaction('rw', [db.jobs, db.measures, db.photos], async () => {
        const { draft, rows } = await repo.list(job, firstName)
        if (!draft) return
        const t = now()
        for (const [i, { photo, ...m }] of rows.entries()) {
          await db.measures.add({ ...m, createdAt: t + i, updatedAt: t })
          if (photo) await db.photos.add({ ...photo, id: newId(), createdAt: t + i, updatedAt: t, jobId: job.id, jobStageId: undefined, jobItemId: undefined, measureId: m.id })
        }
      })
    },
    async setValue(id: string, i: number, value: number | null): Promise<void> {
      await db.transaction('rw', [db.measures, db.auditLog], async () => {
        const cur = await db.measures.get(id)
        if (!cur || cur.deletedAt || (cur.values[i] ?? null) === value) return
        const values = Array.from({ length: Math.max(cur.values.length, i + 1) }, (_, k) => (k === i ? value : cur.values[k] ?? null))
        const next = { ...cur, values, updatedAt: now() }
        await db.measures.put(next)
        await audit(db, 'measure', id, 'update', cur, next)
      })
    },
    async rename(id: string, name: string): Promise<void> {
      const cur = await db.measures.get(id)
      if (cur && name.trim() && cur.name !== name.trim()) await db.measures.put({ ...cur, name: name.trim(), updatedAt: now() })
    },
    async add(jobId: string, name: string): Promise<string> {
      const t = now()
      const last = Math.max(0, ...(await db.measures.where('jobId').equals(jobId).toArray()).map((m) => m.createdAt))
      const m: Measure = { id: newId(), createdAt: Math.max(t, last + 1), updatedAt: t, jobId, name: name.trim(), values: [] }
      await db.measures.add(m)
      return m.id
    },
    async remove(id: string): Promise<void> {
      await db.transaction('rw', [db.measures, db.photos, db.auditLog], async () => {
        const cur = await db.measures.get(id)
        if (!cur || cur.deletedAt) return
        const t = now()
        await db.measures.put({ ...cur, deletedAt: t, updatedAt: t })
        for (const p of (await photosOf(cur.jobId)).filter((p) => p.measureId === id)) await db.photos.put({ ...p, blob: new Blob(), thumb: new Blob(), original: undefined, full: undefined, deletedAt: t, updatedAt: t })
        await audit(db, 'measure', id, 'delete', cur)
      })
    },
  }
  return repo
}
