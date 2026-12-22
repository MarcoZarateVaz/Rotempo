import { useTranslation } from 'react-i18next'
import { useSettings } from '../stores/settingsStore'
import { MoonIcon, SunIcon } from './icons'

/** Light or dark, chosen in Settings (1.50: it left the menu bar). */
export function ThemeSwitcher() {
  const { t } = useTranslation()
  const theme = useSettings((s) => s.settings.theme)
  const update = useSettings((s) => s.update)
  return (
    <div role="group" aria-label={t('theme.label')} className="flex gap-0.5 rounded-lg border border-border bg-surface-2 p-0.5 shadow-panel">
      {([['light', SunIcon], ['dark', MoonIcon]] as const).map(([k, Icon]) => (
        <button key={k} type="button" aria-pressed={theme === k} onClick={() => void update({ theme: k })}
          className={`inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-semibold transition-colors ${
            theme === k ? 'bg-accent text-on-accent' : 'text-muted hover:bg-surface-3 hover:text-text'}`}>
          <Icon size={18} />{t(`theme.${k}`)}
        </button>
      ))}
    </div>
  )
}
