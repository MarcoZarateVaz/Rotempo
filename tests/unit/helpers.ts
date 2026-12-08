import { RotempoDB } from '../../src/data/db'
import { ensureSeeded } from '../../src/data/seed'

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
