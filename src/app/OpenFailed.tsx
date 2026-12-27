import { useTranslation } from 'react-i18next'
import { isLanguage } from '../i18n'
import { Button } from '../ui/Button'

/** The database did not open (no space left, most often): say so instead of a blank screen, before someone erases the app. */
export function OpenFailed() {
  const { i18n } = useTranslation()
  // The language is in the settings, and they could not be read: the phone's own.
  const own = navigator.language.slice(0, 2)
  const t = i18n.getFixedT(isLanguage(own) ? own : 'en')
  return (
    <main role="alert" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">{t('app.openFailedTitle')}</h1>
      <p>{t('app.openFailed')}</p>
      <Button big variant="primary" onClick={() => location.reload()}>{t('app.retry')}</Button>
    </main>
  )
}
