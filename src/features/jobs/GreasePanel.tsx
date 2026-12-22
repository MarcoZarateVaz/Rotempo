import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { GREASE_STAGE } from '../../data/greaseStage'
import type { Job, JobStage } from '../../domain/types'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { Collapsible } from '../../ui/Collapsible'
import { CheckIcon, DropletIcon, XIcon } from '../../ui/icons'

/**
 * Were the pieces filled with grease or shipped empty? (1.37) One answer per job, three states:
 * not answered (left out of the PDF), yes (filled with grease) or no (shipped empty).
 */
export function GreasePanel({ job, stages = [] }: { job: Job; stages?: JobStage[] }) {
  const { t } = useTranslation()
  // 1.40 (S10): with a "Grease filling" stage, finishing it answers yes and skipping it answers no.
  const greaseStage = useLiveQuery(async () => {
    const tpls = await db.stageTemplates.bulkGet(stages.map((s) => s.stageTemplateId))
    return stages.find((_, i) => tpls[i]?.builtinKey === GREASE_STAGE) ?? null
  }, [stages.map((s) => s.id + s.status).join()])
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
    <Collapsible id="job.grease" icon={DropletIcon} title={t('grease.title')} warn={answer === undefined}
      summary={answer === undefined ? t('grease.none') : answer ? t('grease.shortYes') : t('grease.shortNo')}>
      <div className="space-y-2">
      <p className="text-sm">{t('grease.question')}</p>
      <div className="flex flex-wrap items-center gap-2">
        {choice(true)}
        {choice(false)}
        {answer !== undefined && !readOnly && <Button type="button" variant="ghost" mutates onClick={() => set(undefined)}>{t('grease.clear')}</Button>}
      </div>
      <p className="text-xs text-muted">{answer === undefined ? t('grease.unanswered') : t('grease.answered')}</p>
      {greaseStage && <p className="text-xs text-muted">{t('grease.byStage')}</p>}
      </div>
    </Collapsible>
  )
}
