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

/** Last time this device was used (ms), kept across app restarts so reopening soon after doesn't ask for the PIN. 0 = it was locked. */
const LAST_KEY = `rotempo${__APP_CHANNEL__ === 'beta' ? '-beta' : ''}.lastActive`
let lastSaved = 0
const saveLast = (v: number) => {
  lastSaved = v
  try { localStorage.setItem(LAST_KEY, String(v)) } catch { /* private mode: lock on every open, as before */ }
}
const readLast = () => { try { return Number(localStorage.getItem(LAST_KEY)) || 0 } catch { return 0 } }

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
    // Locks on open when "only on open" is chosen, when it was locked, or when it sat idle longer than the timeout
    // (Android often closes the app in the background: that alone shouldn't ask for the PIN again).
    const idle = Date.now() - readLast()
    const locked = hasPin && s.lockEnabled && s.setupCompleted && (s.lockTimeoutMin === 0 || idle >= s.lockTimeoutMin * 60_000)
    set({ hasPin, locked })
    if (!locked) saveLast(Date.now())
  },
  lock() {
    if (!get().hasPin) return
    set({ locked: true, adminUnlocked: false })
    saveLast(0)
  },
  unlock(admin = false) {
    set({ locked: false, lastActivity: Date.now(), adminUnlocked: admin || get().adminUnlocked })
    saveLast(Date.now())
  },
  touch() {
    const t = Date.now()
    set({ lastActivity: t })
    // Typing on the lock screen isn't use of the app; saved at most every 15 s.
    if (!get().locked && t - lastSaved > 15_000) saveLast(t)
  },
  async refreshHasPin() {
    set({ hasPin: await repos.security.hasPin() })
  },
}))
