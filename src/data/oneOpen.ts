import type { RotempoDB } from './db'
import type { TimeEntry } from '../domain/types'

/**
 * A technician can only be on one job at a time. Punching in always closes the other session,
 * but older data (an undo, a restored backup, an earlier version) could leave someone open on two
 * jobs. This keeps the newest one and closes each older one when the newest started.
 * Returns how many sessions it closed; with nothing wrong it changes nothing.
 */
export async function oneOpenPerPerson(db: RotempoDB): Promise<number> {
  const open = await db.timeEntries.filter((e) => e.endAt === undefined && !e.deletedAt && e.kind === 'work' && !!e.personId).toArray()
  const byPerson = new Map<string, TimeEntry[]>()
  for (const e of open) (byPerson.get(e.personId!) ?? byPerson.set(e.personId!, []).get(e.personId!)!).push(e)
  let closed = 0
  for (const list of byPerson.values()) {
    if (list.length < 2) continue
    list.sort((a, b) => b.startAt - a.startAt)
    const newest = list[0]!
    for (const e of list.slice(1)) {
      await db.timeEntries.update(e.id, { endAt: Math.max(e.startAt, newest.startAt), updatedAt: Date.now() })
      closed++
    }
  }
  return closed
}
