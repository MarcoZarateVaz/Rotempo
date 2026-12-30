import { DB_NAME, type RotempoDB } from './db'
import { ensureSeeded } from './seed'

/**
 * Deletes every record on this device and restores starter catalogs.
 * `keepPin` keeps the PIN and device settings (used when loading demo data).
 */
export async function eraseAllData(db: RotempoDB, opts: { keepPin?: boolean } = {}): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      if (opts.keepPin && (t.name === 'security' || t.name === 'settings')) continue
      await t.clear()
    }
  })
  // Kept outside the database: jobs sent, the ones that arrived by themselves (with their customers) and the last one open.
  if (db.name === DB_NAME) for (const k of Object.keys(localStorage)) if (k.startsWith('rotempo.') && k !== 'rotempo.lastActive') localStorage.removeItem(k)
  await ensureSeeded(db)
}
