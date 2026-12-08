import { NavLink, Outlet } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useLock } from '../../stores/lockStore'
import { useSettings } from '../../stores/settingsStore'
import { LockScreen } from '../../features/lock/LockScreen'
import { useNavigate } from 'react-router'

const LINKS = [
  ['/admin', 'dashboard', '◉'],
  ['/admin/jobs', 'jobs', '📋'],
  ['/admin/timesheet', 'timesheet', '🕑'],
  ['/admin/stats', 'stats', '📊'],
  ['/admin/catalogs', 'catalogs', '🗂'],
  ['/admin/reports', 'reports', '📄'],
  ['/admin/settings', 'settings', '⚙'],
] as const

/** Industrial control-panel shell for the admin side. Optional PIN re-check on entry. */
export function AdminLayout() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const { adminRequiresPin, presentationMode } = useSettings((s) => s.settings)
  const { hasPin, adminUnlocked } = useLock()
  if (adminRequiresPin && hasPin && !adminUnlocked) return <LockScreen admin onCancel={() => nav('/work')} />
  const link = ({ isActive }: { isActive: boolean }) =>
    `min-h-11 inline-flex items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap ${isActive ? 'bg-accent text-on-accent' : 'text-text hover:bg-surface-2'}`
  return (
    <div className="mx-auto max-w-6xl p-4">
      {presentationMode && <p role="status" className="mb-3 rounded-lg border-2 border-steel p-2 text-center text-sm font-semibold">👁 {t('data.presentationBanner')}</p>}
      <nav aria-label={t('nav.admin')} className="-mx-4 mb-4 flex gap-1 overflow-x-auto border-b border-border px-4 pb-3">
        {LINKS.map(([to, key, icon]) => (
          <NavLink key={to} to={to} end={to === '/admin'} className={link}><span aria-hidden>{icon}</span>{t(`nav.${key}`)}</NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
