import type { RotempoDB } from './db'
import { ensureSeeded } from './seed'

/** Deletes every record on this device (including the PIN) and restores starter catalogs. */
export async function eraseAllData(db: RotempoDB): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear()
  })
  await ensureSeeded(db)
}
