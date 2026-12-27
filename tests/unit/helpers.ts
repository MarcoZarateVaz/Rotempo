import { RotempoDB } from '../../src/data/db'
import { createBackup, readBackup } from '../../src/data/backup'
import { ensureSeeded } from '../../src/data/seed'

/** What a backup of this phone holds, once read back. */
export const buildPayload = async (db: RotempoDB) => readBackup(await createBackup(db, 'x'), 'x')

let n = 0
export async function freshDb(): Promise<RotempoDB> {
  const db = new RotempoDB(`t-${Date.now()}-${n++}`)
  await ensureSeeded(db)
  return db
}

/** Controllable clock for timer tests. */
export function fakeClock(start = new Date(2026, 0, 5, 8, 0).getTime()) {
  let t = start
  const clock = () => t
  clock.advance = (ms: number) => { t += ms }
  clock.set = (v: number) => { t = v }
  return clock
}
