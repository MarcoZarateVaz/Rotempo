import { useTranslation } from 'react-i18next'
import { useSettings } from '../stores/settingsStore'
import { MoonIcon, SunIcon } from './icons'

/** Light/dark switch, styled for the graphite top bar. */
export function ThemeToggle() {
  const { t } = useTranslation()
  const theme = useSettings((s) => s.settings.theme)
  const update = useSettings((s) => s.update)
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      onClick={() => void update({ theme: next })}
      aria-label={t('theme.toggle')}
      title={t(`theme.${next}`)}
      className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-lg border border-bar-border bg-bar-2 text-bar-muted transition-colors hover:text-bar-text active:scale-95"
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}
