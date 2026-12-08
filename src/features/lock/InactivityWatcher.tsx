import { useEffect } from 'react'
import { useLock } from '../../stores/lockStore'
import { useSettings } from '../../stores/settingsStore'

/** Locks the app after the configured idle time. Timers keep counting (timestamps). */
export function InactivityWatcher() {
  const { lockEnabled, lockTimeoutMin } = useSettings((s) => s.settings)
  const { touch, lock, hasPin } = useLock()

  useEffect(() => {
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    const onAct = () => touch()
    events.forEach((e) => window.addEventListener(e, onAct, { passive: true }))
    return () => events.forEach((e) => window.removeEventListener(e, onAct))
  }, [touch])

  useEffect(() => {
    if (!hasPin || !lockEnabled || lockTimeoutMin === 0) return
    const check = () => {
      const { lastActivity, locked } = useLock.getState()
      if (!locked && Date.now() - lastActivity >= lockTimeoutMin * 60_000) lock()
    }
    const id = setInterval(check, 5_000)
    // Coming back from background (phone screen off) also checks.
    const onVis = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [hasPin, lockEnabled, lockTimeoutMin, lock])

  return null
}
