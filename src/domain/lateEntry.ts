import type { TimeEntry } from './types'
import { MS_MIN } from './time'

export interface EntryLimit {
  /** The new punch in can't be earlier than this. */
  at: number
  /** The session in the way. Still open = they are on it now, and it would end when the new one starts. */
  entry: TimeEntry
}

/**
 * How early a forgotten punch in can go without counting the same minutes twice: the new session runs until now,
 * so it has to start after everything this person already has. `moving` is the open session being corrected.
 */
export function entryLimit(entries: TimeEntry[], now: number, moving?: string): EntryLimit | undefined {
  let out: EntryLimit | undefined
  for (const entry of entries) {
    if (entry.deletedAt || entry.kind !== 'work' || entry.id === moving || entry.startAt >= now) continue
    const at = entry.endAt === undefined ? entry.startAt + MS_MIN : Math.min(entry.endAt, now)
    if (!out || at > out.at) out = { at, entry }
  }
  return out
}

/** The time as typed has no seconds: "10:30" when the last punch out was at 10:30:40 means right after it. */
export const afterLimit = (at: number, limit?: EntryLimit): number | undefined =>
  !limit || at >= limit.at ? at : limit.at - at < MS_MIN ? limit.at : undefined
