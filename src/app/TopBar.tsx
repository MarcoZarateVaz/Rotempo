import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { ThemeToggle } from '../ui/ThemeToggle'
import { GaugeIcon, JobsIcon, WrenchIcon } from '../ui/icons'
import { useSettings } from '../stores/settingsStore'

/**
 * Header shown on every screen: logo, view switch and theme. The language is chosen once
 * (first-run wizard, lock screen or Settings), so it no longer takes room here.
 * Graphite in both themes, like the fixed header of a machine panel.
 */
export function TopBar() {
  const { t } = useTranslation()
  const inWork = useLocation().pathname.startsWith('/work')
  // A technician's phone: "My time" and "Jobs" instead of the punch board and Admin.
  const tech = useSettings((s) => s.settings.deviceRole === 'tech')
  const AdminIcon = tech ? JobsIcon : GaugeIcon
  const seg = (active: boolean) =>
    `min-h-11 min-w-11 inline-flex items-center justify-center gap-2 rounded-md px-2.5 text-sm font-semibold transition-colors sm:px-3 ${
      active ? 'bg-accent text-on-accent' : 'text-bar-muted hover:bg-bar-border hover:text-bar-text'
    }`
  return (
    <header className="sticky top-0 z-20 border-b border-bar-border bg-bar text-bar-text pt-[env(safe-area-inset-top)]">
      <div className="flex items-center gap-1.5 px-2 py-1.5 sm:gap-2 sm:px-4">
        <Link to="/" className="mr-auto flex min-h-11 items-center rounded-md max-[359px]:hidden" aria-label={t('app.name')}>
          <img src="./icon-dark.svg" alt="" width={32} height={32} className="h-8 w-8 sm:hidden" />
          <img src="./logo-dark.svg" alt="" width={146} height={36} className="hidden h-8 w-auto sm:block" />
        </Link>
        {__APP_CHANNEL__ === 'beta' && <span className="rounded bg-accent px-2 py-0.5 text-xs font-bold tracking-wide text-on-accent max-[359px]:hidden">BETA</span>}
        <div role="group" aria-label={t('nav.work') + ' / ' + t('nav.admin')} className="flex gap-0.5 rounded-lg border border-bar-border bg-bar-2 p-0.5 max-[359px]:mr-auto">
          <Link to="/work" className={seg(inWork)} aria-current={inWork ? 'page' : undefined} title={t('nav.switchToWork')}>
            <WrenchIcon size={18} />
            <span className="max-md:sr-only">{tech ? t('nav.myTime') : t('nav.work')}</span>
          </Link>
          <Link to="/admin" className={seg(!inWork)} aria-current={!inWork ? 'page' : undefined} title={t('nav.switchToAdmin')}>
            <AdminIcon size={18} />
            <span className="max-md:sr-only">{tech ? t('nav.jobs') : t('nav.admin')}</span>
          </Link>
        </div>
        <ThemeToggle />
      </div>
    </header>
  )
}
