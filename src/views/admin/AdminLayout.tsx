import { createPortal } from 'react-dom'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useLock } from '../../stores/lockStore'
import { useSettings } from '../../stores/settingsStore'
import { LockScreen } from '../../features/lock/LockScreen'
import { PageTransition } from '../../app/PageTransition'
import { ClockIcon, EyeIcon, FolderIcon, HealthIcon, JobsIcon, SettingsIcon, UsersIcon } from '../../ui/icons'

// A technician's phone (1.40) shows only what a technician uses: their jobs, their hours and Settings
// (with the customers and pieces they typed, 1.49).
const TECH_LINKS = new Set(['jobs', 'timesheet', 'settings', 'names'])

// 1.40 (S8): six sections. "Shop health" holds the summary, health and averages as tabs (ShopTabs);
// Excel and the PDF header moved from Reports to Settings.
const LINKS = [
  ['/admin', 'health', HealthIcon],
  ['/admin/jobs', 'jobs', JobsIcon],
  ['/admin/timesheet', 'timesheet', ClockIcon],
  ['/admin/people', 'people', UsersIcon],
  ['/admin/catalogs', 'catalogs', FolderIcon],
  ['/admin/settings', 'settings', SettingsIcon],
] as const
const SHOP = new Set(['', 'health', 'stats'])

/**
 * Industrial control-panel shell for the admin side: a rail of sections on wide
 * screens, a scrolling tab strip on phones and tablets. Optional PIN re-check on entry.
 */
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
  const link = ({ isActive }: { isActive: boolean }) =>
    `group relative min-h-11 inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors ${
      isActive
        ? 'bg-surface-2 text-text shadow-panel ring-1 ring-border lg:ring-border'
        : 'text-muted hover:bg-surface-3 hover:text-text'
    }`
  return (
    <div className="mx-auto w-full max-w-7xl lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-8 lg:px-6 lg:py-6">
      <nav aria-label={t('nav.admin')} className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 border-b border-border bg-surface/95 backdrop-blur lg:static lg:self-start lg:border-0 lg:bg-transparent lg:backdrop-blur-none">
        <p className="eyebrow hidden px-3 pb-2 lg:block">{t('nav.admin')}</p>
        <ul className="flex gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none] lg:sticky lg:top-20 lg:flex-col lg:overflow-visible lg:p-0">
          {LINKS.filter(([, key]) => !tech || TECH_LINKS.has(key)).map(([to, key, Icon]) => (
            <li key={to} className="shrink-0">
              <NavLink to={to} end={to === '/admin'} className={(a) => link({ isActive: a.isActive || (to === '/admin' && SHOP.has(path.split('/')[2] ?? '')) })}>
                {({ isActive: own }) => { const isActive = own || (to === '/admin' && SHOP.has(path.split('/')[2] ?? '')); return (
                  <>
                    <span aria-hidden className={`absolute bottom-[-9px] left-3 right-3 h-[3px] rounded-t bg-accent lg:top-2 lg:bottom-2 lg:left-[-0.75rem] lg:right-auto lg:h-auto lg:w-1 lg:rounded-r lg:rounded-t-none ${isActive ? 'opacity-100' : 'opacity-0'}`} />
                    <Icon size={18} className={isActive ? 'text-text' : 'text-muted group-hover:text-text'} />
                    {t(`nav.${key}`)}
                  </>
                ) }}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 p-4 lg:p-0">
        {presentationMode && (
          <p role="status" className="notice notice-warn mb-4 items-center text-sm font-semibold">
            <EyeIcon size={18} className="shrink-0" /> {t('data.presentationBanner')}
          </p>
        )}
        <PageTransition id={path} skipFirst>
          <Outlet />
        </PageTransition>
      </div>
    </div>
  )
}
