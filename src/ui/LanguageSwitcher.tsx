import { SlidingMark } from './Moving'
import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '../i18n'
import { useSettings } from '../stores/settingsStore'

/** One-tap language selector (Settings and lock screen). `bar`: styled for the graphite top bar. */
export function LanguageSwitcher({ bar }: { bar?: boolean }) {
  const { t } = useTranslation()
  const language = useSettings((s) => s.settings.language)
  const update = useSettings((s) => s.update)
  return (
    <div role="group" aria-label={t('lang.label')} className={`relative flex gap-0.5 rounded-lg border p-0.5 ${bar ? 'border-bar-border bg-bar-2' : 'border-border bg-surface-2 shadow-panel'}`}>
      <SlidingMark id="language" className="rounded-md bg-accent" />
      {LANGUAGES.map((lng) => {
        const on = language === lng
        return (
          <button
            key={lng}
            type="button"
            lang={lng}
            aria-pressed={on}
            title={t(`lang.${lng}`)}
            onClick={() => void update({ language: lng })}
            className={`relative min-h-11 min-w-11 rounded-md px-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors ${
              on ? 'text-on-accent' : bar ? 'text-bar-muted hover:bg-bar-border hover:text-bar-text' : 'text-muted hover:bg-surface-3 hover:text-text'
            }`}
          >
            {lng}
          </button>
        )
      })}
    </div>
  )
}
