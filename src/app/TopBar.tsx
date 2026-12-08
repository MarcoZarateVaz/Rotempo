import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { LanguageSwitcher } from '../ui/LanguageSwitcher'
import { ThemeToggle } from '../ui/ThemeToggle'
import { GaugeIcon, WrenchIcon } from '../ui/icons'
import { useSettings } from '../stores/settingsStore'

/** Header shown on every screen: logo, view switch, language and theme. */
export function TopBar() {
  const { t } = useTranslation()
  const theme = useSettings((s) => s.settings.theme)
  const inWork = useLocation().pathname.startsWith('/work')
  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-border bg-surface-2/95 px-3 py-2 backdrop-blur pt-[max(0.5rem,env(safe-area-inset-top))]">
      <Link to="/" className="mr-auto flex items-center" aria-label={t('app.name')}>
        <img src={theme === 'dark' ? './logo-dark.svg' : './logo-light.svg'} alt={t('app.name')} width={146} height={36} className="h-9 w-auto" />
      </Link>
      <Link
        to={inWork ? '/admin' : '/work'}
        className="min-h-11 inline-flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 text-sm font-medium"
        title={inWork ? t('nav.switchToAdmin') : t('nav.switchToWork')}
      >
        {inWork ? <GaugeIcon /> : <WrenchIcon />}
        <span className="hidden sm:inline">{inWork ? t('nav.admin') : t('nav.work')}</span>
      </Link>
      <LanguageSwitcher />
      <ThemeToggle />
    </header>
  )
}
