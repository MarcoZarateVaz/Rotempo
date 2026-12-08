import { create } from 'zustand'
import { repos } from '../data/repositories'

interface LockState {
  locked: boolean
  hasPin: boolean
  /** Admin view re-auth (when "admin requires PIN" is on). */
  adminUnlocked: boolean
  lastActivity: number
  init(): Promise<void>
  lock(): void
  unlock(admin?: boolean): void
  touch(): void
  refreshHasPin(): Promise<void>
}

/**
 * Lock state. Locking only hides the UI: running timers are stored as
 * timestamps in the database, so they keep counting while locked.
 */
export const useLock = create<LockState>((set, get) => ({
  locked: false,
  hasPin: false,
  adminUnlocked: false,
  lastActivity: Date.now(),
  async init() {
    const hasPin = await repos.security.hasPin()
    const s = await repos.settings.get()
    set({ hasPin, locked: hasPin && s.lockEnabled && s.setupCompleted })
  },
  lock() {
    if (get().hasPin) set({ locked: true, adminUnlocked: false })
  },
  unlock(admin = false) {
    set({ locked: false, lastActivity: Date.now(), adminUnlocked: admin || get().adminUnlocked })
  },
  touch() {
    set({ lastActivity: Date.now() })
  },
  async refreshHasPin() {
    set({ hasPin: await repos.security.hasPin() })
  },
}))
