import { useEffect } from 'react'
import { syncNow } from '../../data/sync'
import { useSettings } from '../../stores/settingsStore'

/** While the app is open and sync is on: on opening it, on coming back to it, when the internet is back, and every so often. */
export function useAutoSync() {
  const on = useSettings((s) => s.loaded && s.settings.setupCompleted && !!s.settings.syncOn)
  const tech = useSettings((s) => s.settings.deviceRole === 'tech')
  useEffect(() => {
    if (!on) return
    const now = () => { if (document.visibilityState === 'visible') void syncNow({ ask: true }) }
    // Put away right after punching out: what just changed goes now, not the next time the app is opened.
    const shown = () => { if (tech && document.visibilityState === 'hidden') void syncNow({ all: true }); else now() }
    now()
    // A technician's phone only uses the network when there is something to send.
    const id = setInterval(() => { if (document.visibilityState === 'visible') void syncNow() }, tech ? 15_000 : 20_000)
    window.addEventListener('online', now)
    document.addEventListener('visibilitychange', shown)
    return () => { clearInterval(id); window.removeEventListener('online', now); document.removeEventListener('visibilitychange', shown) }
  }, [on, tech])
}
