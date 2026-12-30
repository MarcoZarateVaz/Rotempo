import { createPortal } from 'react-dom'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { useLock } from '../../stores/lockStore'
import { useSettings } from '../../stores/settingsStore'
import { LockScreen } from '../../features/lock/LockScreen'
import { PageTransition } from '../../app/PageTransition'

// A technician's phone (1.40) shows only what a technician uses: their jobs and Settings
// (with the customers and pieces they typed, 1.49).
const TECH_LINKS = new Set(['jobs', 'settings', 'names'])

/** Frame of every page but the punch board and the quick control: optional PIN re-check on entry, and what a technician may open. */
export function AdminLayout() {
  const nav = useNavigate()
  const path = useLocation().pathname
  const { adminRequiresPin, deviceRole } = useSettings((s) => s.settings)
  const tech = deviceRole === 'tech'
  const { hasPin, adminUnlocked } = useLock()
  // A technician has no dashboard or shop-wide pages: anything else opens their jobs.
  if (tech && !TECH_LINKS.has(path.split('/')[2] ?? '')) return <Navigate to="/admin/jobs" replace />
  // Portal: the PIN screen is position: fixed, and the page entrance animation (a transform on an
  // ancestor) would otherwise shrink it to the page area while it plays.
  if (adminRequiresPin && hasPin && !adminUnlocked) return createPortal(<LockScreen admin onCancel={() => nav('/work')} />, document.body)
  return (
    <div className="mx-auto w-full max-w-6xl p-4 lg:px-6 lg:py-6">
      <PageTransition id={path} skipFirst>
        <Outlet />
      </PageTransition>
    </div>
  )
}
