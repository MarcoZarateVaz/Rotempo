import type { RotempoDB } from '../db'
import type { Person, PersonRole } from '../../domain/types'
import { newId, now } from '../ids'
import { audit } from '../audit'
import { live } from '../../domain/time'

/** Technicians count toward averages by default; area leads and managers do not. */
export const defaultCountsForStats = (role: PersonRole) => role === 'technician'

export const createPeopleRepo = (db: RotempoDB) => ({
  async create(name: string, role: PersonRole): Promise<Person> {
    const t = now()
    const p: Person = { id: newId(), createdAt: t, updatedAt: t, name: name.trim(), role, countsForStats: defaultCountsForStats(role), active: true }
    await db.transaction('rw', [db.people, db.auditLog], async () => {
      await db.people.add(p)
      await audit(db, 'person', p.id, 'create', undefined, p)
    })
    return p
  },
  async update(id: string, patch: Partial<Omit<Person, 'id'>>) {
    await db.transaction('rw', [db.people, db.auditLog], async () => {
      const before = await db.people.get(id)
      if (!before) return
      const after = { ...before, ...patch, id, updatedAt: now() }
      await db.people.put(after)
      await audit(db, 'person', id, 'update', before, after)
    })
  },
  /** Soft delete: their past hours stay in the history and the averages. Open punches are closed. */
  async remove(id: string) {
    await db.transaction('rw', [db.people, db.timeEntries, db.auditLog], async () => {
      const before = await db.people.get(id)
      if (!before) return
      const t = now()
      await db.people.put({ ...before, deletedAt: t, active: false, updatedAt: t })
      for (const e of await db.timeEntries.where('personId').equals(id).toArray()) if (e.endAt === undefined) await db.timeEntries.put({ ...e, endAt: t, updatedAt: t })
      await audit(db, 'person', id, 'delete', before)
    })
  },
  list: async () => live(await db.people.toArray()).sort((a, b) => a.name.localeCompare(b.name)),
})
