import { useEffect } from 'react'
import { RouterProvider } from 'react-router'
import { router } from './router'
import { useSettings } from '../stores/settingsStore'
import { useLock } from '../stores/lockStore'
import { db } from '../data/db'
import { ensureSeeded } from '../data/seed'
import { requestPersistence } from '../domain/storage'
import { RoleScreen } from '../features/device/RoleScreen'
import { SetupWizard } from '../features/setup/SetupWizard'
import { LockScreen } from '../features/lock/LockScreen'
import { InactivityWatcher } from '../features/lock/InactivityWatcher'
import { splitLegacyGroups } from '../data/legacyGroups'
import { repairJobDates } from '../data/repairJobDates'
import { oneOpenPerPerson } from '../data/oneOpen'
import { PunchGuard } from '../features/punch/PunchGuard'

export function App() {
  const loaded = useSettings((s) => s.loaded)
  const setupCompleted = useSettings((s) => s.settings.setupCompleted)
  const role = useSettings((s) => s.settings.deviceRole)
  const load = useSettings((s) => s.load)
  const locked = useLock((s) => s.locked)
  const initLock = useLock((s) => s.init)

  useEffect(() => {
    void ensureSeeded(db).then(() => splitLegacyGroups(db).then(() => repairJobDates(db)).then(() => oneOpenPerPerson(db)).catch((e: unknown) => console.error(e))).then(load).then(initLock)
    // Ask the browser not to evict our data under storage pressure.
    void requestPersistence()
  }, [load, initLock])

  if (!loaded) return null
  if (!setupCompleted) return <SetupWizard />
  // Updated from the one-board app: ask who uses this phone (behind the PIN, if it is locked).
  if (!role) return locked ? <LockScreen /> : <RoleScreen />
  return (
    <>
      <InactivityWatcher />
      {/* The router stays mounted under the lock screen so timers and state are untouched. */}
      <div aria-hidden={locked} className={locked ? 'invisible' : ''}>
        <RouterProvider router={router} />
        <PunchGuard />
      </div>
      {locked && <LockScreen />}
    </>
  )
}
