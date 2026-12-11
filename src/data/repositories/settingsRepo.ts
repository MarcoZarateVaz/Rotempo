import type { RotempoDB } from '../db'
import type { Settings } from '../../domain/types'
import { defaultSettings } from '../seed'
import { now } from '../ids'

/** The UI never touches Dexie directly; it goes through repositories like this one. */
export interface SettingsRepository {
  get(): Promise<Settings>
  update(patch: Partial<Omit<Settings, 'id'>>): Promise<Settings>
}

export const createSettingsRepo = (db: RotempoDB): SettingsRepository => ({
  async get() {
    // Merge with defaults so settings added in later versions get a value.
    return { ...defaultSettings(), ...(await db.settings.get('app')) }
  },
  async update(patch) {
    // One transaction: two quick updates (e.g. two fields left one after the other) never overwrite each other.
    return db.transaction('rw', db.settings, async () => {
      const current = { ...defaultSettings(), ...(await db.settings.get('app')) }
      const next: Settings = { ...current, ...patch, id: 'app', updatedAt: now() }
      await db.settings.put(next)
      return next
    })
  },
})
