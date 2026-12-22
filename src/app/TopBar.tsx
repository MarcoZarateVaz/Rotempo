import type { ComponentType, SVGProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { ClockIcon, HealthIcon, JobsIcon, MoreIcon, SettingsIcon, TimerIcon, WrenchIcon } from '../ui/icons'
import { useSettings } from '../stores/settingsStore'
import { MENU_TO, menuFor, menuTab, type MenuTab } from './pageMotion'

const ICONS: Record<MenuTab, ComponentType<SVGProps<SVGSVGElement> & { size?: number }>> = {
  myTime: TimerIcon, board: WrenchIcon, jobs: JobsIcon, hours: ClockIcon, shop: HealthIcon, more: MoreIcon, settings: SettingsIcon,
}

/**
 * The only menu (1.50): it took the place of the Work/Admin switch and the strip of admin sections.
 * Every tab has its name under the icon, so nobody has to guess, and each phone shows what it uses:
 * a technician four tabs, the area lead four, with the rest inside "More". Theme and language are in Settings.
 * Graphite in both themes, like the fixed header of a machine panel.
 */
export function TopBar() {
  const { t } = useTranslation()
  const role = useSettings((s) => s.settings.deviceRole)
  const on = menuTab(useLocation().pathname, role)
  return (
    <header className="sticky top-0 z-20 border-b border-bar-border bg-bar text-bar-text pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-6xl items-stretch gap-2 px-1 sm:px-4 lg:px-6">
        <Link to="/" className="mr-auto hidden items-center rounded-md sm:flex" aria-label={t('app.name')}>
          <img src="./logo-dark.svg" alt="" width={146} height={36} className="h-8 w-auto" />
        </Link>
        {__APP_CHANNEL__ === 'beta' && <span className="self-center rounded bg-accent px-1.5 py-0.5 text-xs font-bold tracking-wide text-on-accent">BETA</span>}
        <nav aria-label={t('nav.main')} className="min-w-0 flex-1 sm:flex-none">
          <ul className="flex">
            {menuFor(role).map((tab) => {
              const Icon = ICONS[tab], active = tab === on
              return (
                <li key={tab} className="min-w-0 flex-1 sm:flex-none">
                  <Link to={MENU_TO[tab]} aria-current={active ? 'page' : undefined}
                    className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md px-1 text-[0.8125rem] leading-tight transition-colors sm:min-w-24 sm:px-3 ${
                      active ? 'font-semibold text-bar-text' : 'font-medium text-bar-muted hover:text-bar-text'}`}>
                    <Icon size={22} className={active ? 'text-accent' : ''} />
                    <span className="max-w-full truncate">{t(`nav.${tab}`)}</span>
                    {active && <span aria-hidden className="absolute inset-x-3 bottom-0 h-[3px] rounded-t bg-accent" />}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </header>
  )
}
