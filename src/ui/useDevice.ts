import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import type { Person } from '../domain/types'
import { useSettings } from '../stores/settingsStore'

/**
 * Who uses this phone (1.40). On a technician's phone the app punches only its owner:
 * no list of people to pick from. `owner` is undefined while loading, and null when the
 * technician has not said who they are yet (or their person was deleted).
 */
export function useDevice(): { tech: boolean; owner: Person | null | undefined } {
  const { deviceRole, ownerPersonId } = useSettings((s) => s.settings)
  const tech = deviceRole === 'tech'
  const owner = useLiveQuery(async () => {
    if (!tech || !ownerPersonId) return null
    const p = await db.people.get(ownerPersonId)
    return p && !p.deletedAt ? p : null
  }, [tech, ownerPersonId])
  return { tech, owner: tech ? owner : null }
}
