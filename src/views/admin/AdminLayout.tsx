import { createPortal } from 'react-dom'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useLock } from '../../stores/lockStore'
import { useSettings } from '../../stores/settingsStore'
import { LockScreen } from '../../features/lock/LockScreen'
import { PageTransition } from '../../app/PageTransition'
import { EyeIcon } from '../../ui/icons'

// A technician's phone (1.40) shows only what a technician uses: their jobs, their hours and Settings
// (with the customers and pieces they typed, 1.49).
const TECH_LINKS = new Set(['jobs', 'timesheet', 'settings', 'names'])

/** Frame of every page but the punch board and the quick control: optional PIN re-check on entry, and what a technician may open. */
export function AdminLayout() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const path = useLocation().pathname
  const { adminRequiresPin, presentationMode, deviceRole } = useSettings((s) => s.settings)
  const tech = deviceRole === 'tech'
  const { hasPin, adminUnlocked } = useLock()
  // A technician has no dashboard or shop-wide pages: anything else opens their jobs.
  if (tech && (!TECH_LINKS.has(path.split('/')[2] ?? '') || path === '/admin/timesheet/team')) return <Navigate to="/admin/jobs" replace />
  // Portal: the PIN screen is position: fixed, and the page entrance animation (a transform on an
  // ancestor) would otherwise shrink it to the page area while it plays.
  if (adminRequiresPin && hasPin && !adminUnlocked) return createPortal(<LockScreen admin onCancel={() => nav('/work')} />, document.body)
  return (
    <div className="mx-auto w-full max-w-6xl p-4 lg:px-6 lg:py-6">
      {presentationMode && (
        <p role="status" className="notice notice-warn mb-4 items-center text-sm font-semibold">
          <EyeIcon size={18} className="shrink-0" /> {t('data.presentationBanner')}
        </p>
      )}
      <PageTransition id={path} skipFirst>
        <Outlet />
      </PageTransition>
    </div>
  )
}
