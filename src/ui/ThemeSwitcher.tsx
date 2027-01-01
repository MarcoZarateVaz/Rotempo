import { SlidingMark } from './Moving'
import { crossFade } from './motion'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../stores/settingsStore'
import { MoonIcon, PhoneIcon, SunIcon } from './icons'

/** As the device, light or dark, chosen in Settings (1.50: it left the menu bar). */
export function ThemeSwitcher() {
  const { t } = useTranslation()
  const theme = useSettings((s) => s.settings.theme)
  const update = useSettings((s) => s.update)
  return (
    <div role="group" aria-label={t('theme.label')} className="relative flex w-fit gap-0.5 rounded-lg border border-border bg-surface-2 p-0.5 shadow-panel">
      <SlidingMark id="theme" className="rounded-md bg-text" />
      {([['auto', PhoneIcon], ['light', SunIcon], ['dark', MoonIcon]] as const).map(([k, Icon]) => (
        <button key={k} type="button" aria-pressed={theme === k} onClick={() => { if (theme !== k) crossFade(() => update({ theme: k })) }}
          className={`relative inline-flex min-h-11 items-center gap-2 rounded-md px-2.5 text-sm font-semibold transition-colors ${
            theme === k ? 'text-surface' : 'text-muted hover:bg-surface-3 hover:text-text'}`}>
          <Icon size={18} className="max-[399px]:hidden" />{t(`theme.${k}`)}
        </button>
      ))}
    </div>
  )
}
