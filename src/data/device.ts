import { repos } from './repositories'
import type { DeviceRole } from '../domain/types'
import { useSettings } from '../stores/settingsStore'
import { findByName } from '../domain/names'

/**
 * Saves who uses this phone. A technician's name is matched with the people already on
 * the phone (same name; case and accents don't count) or added as a technician, and becomes the phone's owner.
 */
export async function saveDevice(role: DeviceRole, name?: string) {
  const update = useSettings.getState().update
  if (role === 'lead') return update({ deviceRole: 'lead' })
  const clean = (name ?? '').trim()
  const people = await repos.people.list()
  const same = findByName(people, clean)
  const owner = same ?? (await repos.people.create(clean, 'technician'))
  if (same && !same.active) await repos.people.update(same.id, { active: true })
  await update({ deviceRole: 'tech', ownerPersonId: owner.id })
}

/** The same person with another name (1.66): their hours stay theirs. False: someone else here is called that. */
export async function renameOwner(name: string): Promise<boolean> {
  const id = useSettings.getState().settings.ownerPersonId
  const people = await repos.people.list(), owner = people.find((p) => p.id === id), v = name.trim()
  if (!owner || !v || v === owner.name) return true
  if (findByName(people.filter((p) => p.id !== id), v)) return false
  await repos.people.update(owner.id, { name: v })
  return true
}
