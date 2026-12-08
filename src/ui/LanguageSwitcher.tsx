import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '../i18n'
import { useSettings } from '../stores/settingsStore'

/** One-tap language selector, visible on every screen. */
export function LanguageSwitcher() {
  const { t } = useTranslation()
  const language = useSettings((s) => s.settings.language)
  const update = useSettings((s) => s.update)
  return (
    <div role="group" aria-label={t('lang.label')} className="flex rounded-lg border border-border overflow-hidden">
      {LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          lang={lng}
          aria-pressed={language === lng}
          title={t(`lang.${lng}`)}
          onClick={() => void update({ language: lng })}
          className={`min-h-11 min-w-11 px-2 text-sm font-semibold uppercase ${
            language === lng ? 'bg-accent text-on-accent' : 'bg-surface-2 text-text'
          }`}
        >
          {lng}
        </button>
      ))}
    </div>
  )
}
