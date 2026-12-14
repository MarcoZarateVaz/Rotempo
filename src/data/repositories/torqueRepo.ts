import type { RotempoDB } from '../db'
import { newId, now } from '../ids'
import { audit } from '../audit'
import type { TorqueMeasurement } from '../../domain/types'

export type TorqueInput = Omit<TorqueMeasurement, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'jobId'>

/** Cleans a row: trims text, drops empty optional fields. */
const clean = (r: TorqueInput): TorqueInput => {
  const out: TorqueInput = { spindle: r.spindle.trim() }
  if (r.mode) out.mode = r.mode
  if (r.groupId && r.groupId !== 'main') out.groupId = r.groupId
  if (r.head) out.head = r.head
  if (r.controllerSn?.trim()) out.controllerSn = r.controllerSn.trim()
  for (const k of ['min', 'mean', 'max', 'oscil', 'dev', 'value', 'target', 'limit', 'devLimit'] as const) if (r[k] !== undefined && Number.isFinite(r[k])) out[k] = r[k]
  if (r.limitsSaved) out.limitsSaved = true
  if (r.ok === false) out.ok = false
  if (r.note?.trim()) out.note = r.note.trim().slice(0, 300)
  return out
}

/** Spindle torque readings of a job. Deleting is soft and goes to the job's change history. */
export function createTorqueRepo(db: RotempoDB) {
  return {
    list: async (jobId: string) =>
      (await db.torqueMeasurements.where('jobId').equals(jobId).toArray()).filter((m) => !m.deletedAt).sort((a, b) => a.createdAt - b.createdAt),

    async add(jobId: string, input: TorqueInput): Promise<TorqueMeasurement> {
      return db.transaction('rw', [db.torqueMeasurements, db.auditLog], async () => {
        const t = now()
        // createdAt keeps the capture order; never equal to the previous row so the order is stable.
        const last = (await db.torqueMeasurements.where('jobId').equals(jobId).toArray()).reduce((a, m) => Math.max(a, m.createdAt), 0)
        const m: TorqueMeasurement = { id: newId(), createdAt: Math.max(t, last + 1), updatedAt: t, jobId, ...clean(input) }
        await db.torqueMeasurements.add(m)
        await audit(db, 'torqueMeasurement', m.id, 'create', undefined, m)
        return m
      })
    },

    /** Several rows at once (import from a spreadsheet), in order, in one go: all or none are saved. */
    async addMany(jobId: string, inputs: TorqueInput[]): Promise<number> {
      if (!inputs.length) return 0
      return db.transaction('rw', [db.torqueMeasurements, db.auditLog], async () => {
        const t = now()
        let last = (await db.torqueMeasurements.where('jobId').equals(jobId).toArray()).reduce((a, m) => Math.max(a, m.createdAt), 0)
        for (const input of inputs) {
          last = Math.max(t, last + 1)
          const m: TorqueMeasurement = { id: newId(), createdAt: last, updatedAt: t, jobId, ...clean(input) }
          await db.torqueMeasurements.add(m)
          await audit(db, 'torqueMeasurement', m.id, 'create', undefined, m)
        }
        return inputs.length
      })
    },

    /** false when the row no longer exists or was deleted meanwhile (nothing is written). */
    async update(id: string, input: TorqueInput): Promise<boolean> {
      return db.transaction('rw', [db.torqueMeasurements, db.auditLog], async () => {
        const before = await db.torqueMeasurements.get(id)
        // A row deleted meanwhile (another tab, an undo elsewhere) is not brought back by an edit.
        if (!before || before.deletedAt) return false
        const after: TorqueMeasurement = { id, jobId: before.jobId, createdAt: before.createdAt, updatedAt: now(), ...clean(input) }
        await db.torqueMeasurements.put(after)
        await audit(db, 'torqueMeasurement', id, 'update', before, after)
        return true
      })
    },

    async remove(id: string): Promise<void> {
      await db.transaction('rw', [db.torqueMeasurements, db.auditLog], async () => {
        const before = await db.torqueMeasurements.get(id)
        if (!before || before.deletedAt) return
        const after = { ...before, deletedAt: now(), updatedAt: now() }
        await db.torqueMeasurements.put(after)
        await audit(db, 'torqueMeasurement', id, 'delete', before, after)
      })
    },
  }
}
