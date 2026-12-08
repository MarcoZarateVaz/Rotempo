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
    return (await db.settings.get('app')) ?? defaultSettings()
  },
  async update(patch) {
    const current = (await db.settings.get('app')) ?? defaultSettings()
    const next: Settings = { ...current, ...patch, id: 'app', updatedAt: now() }
    await db.settings.put(next)
    return next
  },
})
