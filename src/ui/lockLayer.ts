import { createContext, useContext } from 'react'
import { useLock } from '../stores/lockStore'

/** True inside the lock screen itself: its own dialog and keypad keep working while the app is locked. */
export const LockLayer = createContext(false)

/** The app is locked and this is under the lock screen: it must not show nor react to anything. */
export function useCovered(): boolean {
  const locked = useLock((s) => s.locked)
  const inside = useContext(LockLayer)
  return locked && !inside
}
