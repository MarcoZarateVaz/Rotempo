import { NavLink, Outlet } from 'react-router'
import { useTranslation } from 'react-i18next'
import { GaugeIcon, SettingsIcon } from '../../ui/icons'

/** Industrial control-panel shell for the admin side. */
export function AdminLayout() {
  const { t } = useTranslation()
  const link = ({ isActive }: { isActive: boolean }) =>
    `min-h-11 inline-flex items-center gap-2 rounded-lg px-3 text-sm font-medium ${
      isActive ? 'bg-accent text-on-accent' : 'text-text hover:bg-surface-2'
    }`
  return (
    <div className="mx-auto max-w-5xl p-4">
      <nav aria-label={t('nav.admin')} className="mb-4 flex flex-wrap gap-2 border-b border-border pb-3">
        <NavLink to="/admin" end className={link}><GaugeIcon /> {t('nav.dashboard')}</NavLink>
        <NavLink to="/admin/settings" className={link}><SettingsIcon /> {t('nav.settings')}</NavLink>
      </nav>
      <Outlet />
    </div>
  )
}
