import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import type { Job } from '../../domain/types'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { CheckIcon, DropletIcon, XIcon } from '../../ui/icons'

/**
 * Were the pieces filled with grease or shipped empty? (1.37) One answer per job, three states:
 * not answered (left out of the PDF), yes (filled with grease) or no (shipped empty).
 */
export function GreasePanel({ job }: { job: Job }) {
  const { t } = useTranslation()
  const readOnly = useSettings((s) => s.settings.presentationMode)
  const answer = job.greaseFilled
  const set = (v: boolean | undefined) => { if (v !== answer) void repos.jobs.update(job.id, { greaseFilled: v }) }
  const choice = (v: boolean) => {
    const on = answer === v
    return (
      <Button mutates type="button" aria-pressed={on} icon={v ? CheckIcon : XIcon} disabled={readOnly}
        className={on ? (v ? 'border-ok !bg-ok/15 font-semibold' : 'border-accent !bg-accent/15 font-semibold') : ''}
        onClick={() => set(on ? undefined : v)}>
        {v ? t('grease.yes') : t('grease.no')}
      </Button>
    )
  }
  return (
    <section className="card space-y-2" aria-label={t('grease.title')}>
      <h2 className="flex items-center gap-2 font-semibold"><DropletIcon size={18} className="text-muted" />{t('grease.title')}</h2>
      <p className="text-sm">{t('grease.question')}</p>
      <div className="flex flex-wrap items-center gap-2">
        {choice(true)}
        {choice(false)}
        {answer !== undefined && !readOnly && <Button type="button" variant="ghost" mutates onClick={() => set(undefined)}>{t('grease.clear')}</Button>}
      </div>
      <p className="text-xs text-muted">{answer === undefined ? t('grease.unanswered') : t('grease.answered')}</p>
    </section>
  )
}
