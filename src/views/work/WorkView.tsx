import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'

/** Bench view: big targets, one hand, high contrast. Timer arrives in Phase 1b. */
export function WorkView() {
  const { t } = useTranslation()
  return (
    <section className="mx-auto flex max-w-xl flex-col gap-6 p-4">
      <h1 className="text-2xl font-bold">{t('work.title')}</h1>
      <div className="rounded-2xl border border-border bg-surface-2 p-6 text-center">
        <p className="text-6xl font-bold tabular-nums" aria-hidden>00:00:00</p>
        <p className="mt-3 text-lg">{t('work.noActive')}</p>
        <p className="mt-1 text-sm text-muted">{t('work.comingSoon')}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button big variant="primary" disabled>▶ {t('nav.jobs')}</Button>
        <Button big disabled>⏸</Button>
      </div>
    </section>
  )
}
