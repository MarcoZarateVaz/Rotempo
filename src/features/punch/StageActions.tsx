import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import { isComplete } from '../../data/punchService'
import type { JobStage, Person, TimeEntry } from '../../domain/types'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { Modal } from '../../ui/Modal'
import { CheckCircleIcon, CheckIcon, ClockIcon, MoreIcon, NextIcon, PunchInIcon, PunchOutIcon, ReopenIcon, TimerIcon, TrashIcon } from '../../ui/icons'
import { useNames } from '../../ui/useNames'
import { useDevice } from '../../ui/useDevice'
import { PunchDialog } from './PunchDialog'
import { PunchOutDialog } from './PunchOutDialog'
import { OvertimeDialog } from './OvertimeDialog'
import { StageTimesDialog } from './StageTimesDialog'

interface Props {
  jobId: string
  stage: JobStage
  /** Every stage of the job, in order (to offer the next one after finishing). */
  stages: JobStage[]
  /** Open work sessions on this stage. */
  here: TimeEntry[]
  people: Person[]
  /** Highlight Punch in (the job's current stage with nobody working on the job). */
  suggestIn?: boolean
  /**
   * Offer the next stage from the parent instead of here: on the compact board a finished
   * stage is hidden at once, which would unmount this component and close the offer.
   */
  onFinished?: (personIds: string[], nextStageId: string) => void
}

/**
 * The buttons of one stage, the same on the punch board and in the job's admin page:
 * punch in and out (as often as needed), finish, and a menu to see, correct or delete its
 * times, add overtime by hand, skip it, reopen it (a finish or skip tapped by mistake) or remove it from the job.
 * Everything can be undone.
 */
export function StageActions({ jobId, stage, stages, here, people, suggestIn, onFinished }: Props) {
  const { t } = useTranslation()
  const names = useNames()
  const [punch, setPunch] = useState<{ personIds?: string[]; stageId: string; next?: boolean } | null>(null)
  const [out, setOut] = useState(false)
  const [menu, setMenu] = useState(false)
  const [del, setDel] = useState(false)
  const [extra, setExtra] = useState(false)
  const [times, setTimes] = useState(false)
  const name = names.stage(stage.stageTemplateId)
  // A technician's phone punches only its owner, in one tap (no dialog): the time is now, and Undo is on the board.
  const me = useDevice().owner?.id
  const meHere = !!me && here.some((e) => e.personId === me)
  const live = me ? meHere : here.length > 0
  const complete = isComplete(stage)
  const i = stages.findIndex((s) => s.id === stage.id)
  const lastOpen = !stages.slice(i + 1).some((s) => !isComplete(s))

  // Finishing (or skipping) punches its people out; offer to punch them into the next open stage.
  const close = async (as: 'done' | 'skipped') => {
    setMenu(false)
    const left = as === 'done' ? await repos.punch.finishStage(jobId, stage.id) : await repos.punch.skipStage(jobId, stage.id)
    const next = stages.slice(i + 1).find((s) => !isComplete(s)) ?? stages.find((s) => s.id !== stage.id && !isComplete(s))
    if (!left.length || !next) return
    if (onFinished) onFinished(left, next.id)
    else setPunch({ personIds: left, stageId: next.id, next: true })
  }
  const outList = here.filter((e) => e.personId).map((e) => ({ id: e.personId!, name: people.find((p) => p.id === e.personId)?.name ?? '—', since: e.startAt }))
  // Phones: icon over label so Entrada, Salida and Terminar fit beside the camera and ⋯ (it used to be pushed off-screen).
  const cls = 'min-h-14 px-3 max-sm:min-w-0 max-sm:flex-1 max-sm:flex-col max-sm:gap-0.5 max-sm:px-1 max-sm:text-[0.8125rem] max-sm:leading-tight'

  return (
    <>
      {!meHere && <Button mutates variant={suggestIn && !live ? 'go' : 'secondary'} icon={PunchInIcon} className={cls}
        onClick={() => (me ? void repos.punch.punchIn([me], jobId, { stageId: stage.id }) : setPunch({ stageId: stage.id }))} aria-label={`${t('punch.in')}: ${name}`} title={t('punch.in')}>
        <span>{t('punch.in')}</span>
      </Button>}
      {live && (
        <Button mutates variant="secondary" icon={PunchOutIcon} className={`${cls} text-alert`}
          onClick={() => (me ? void repos.punch.punchOut([me]) : setOut(true))} aria-label={`${t('punch.out')}: ${name}`} title={t('punch.out')}>
          <span>{t('punch.out')}</span>
        </Button>
      )}
      {!complete && (
        <Button mutates variant="secondary" icon={lastOpen ? CheckCircleIcon : CheckIcon} className={cls}
          onClick={() => void close('done')} aria-label={`${t('punch.finishStage')}: ${name}`} title={t('punch.finishStage')}>
          <span>{t('punch.finishShort')}</span>
        </Button>
      )}
      <Button mutates variant="ghost" icon={MoreIcon} className="min-h-14 shrink-0 px-3 max-sm:px-2" onClick={() => setMenu(true)}
        aria-label={`${t('punch.stageMenu')}: ${name}`} title={t('punch.stageMenu')} />

      <Modal open={menu} title={name} onClose={() => setMenu(false)} footer={<Button big onClick={() => setMenu(false)}>{t('common.close')}</Button>}>
        <div className="grid gap-2">
          <Button big icon={ClockIcon} className="justify-start" onClick={() => { setMenu(false); setTimes(true) }}>{t('stageTimes.open')}</Button>
          <Button big mutates icon={TimerIcon} className="justify-start" onClick={() => { setMenu(false); setExtra(true) }}>{t('overtime.add')}</Button>
          {complete ? (
            <Button big mutates icon={ReopenIcon} className="justify-start" onClick={() => { setMenu(false); void repos.punch.reopenStage(jobId, stage.id) }}>
              {stage.status === 'skipped' ? t('punch.cancelSkip') : t('punch.cancelFinish')}
            </Button>
          ) : (
            <Button big mutates icon={NextIcon} className="justify-start" onClick={() => void close('skipped')}>{t('punch.skipStage')}</Button>
          )}
          <Button big mutates icon={TrashIcon} className="justify-start !text-alert" onClick={() => { setMenu(false); setDel(true) }}>{t('punch.deleteStage')}</Button>
          <p className="text-sm text-muted">{t('punch.stageMenuHelp')}</p>
        </div>
      </Modal>
      <ConfirmDialog open={del} danger title={t('punch.deleteStage')} message={t('punch.deleteStageMessage', { stage: name })} confirmLabel={t('common.delete')}
        onCancel={() => setDel(false)} onConfirm={() => { setDel(false); void repos.punch.removeStage(jobId, stage.id) }} />
      <PunchDialog open={!!punch} jobId={jobId} personIds={punch?.personIds} stageId={punch?.stageId}
        hint={punch?.next ? t('punch.continueHint') : undefined} onClose={() => setPunch(null)} />
      <OvertimeDialog open={extra} onClose={() => setExtra(false)} jobId={jobId} stageId={stage.id} stageName={name}
        personIds={here.flatMap((e) => (e.personId ? [e.personId] : []))} />
      <PunchOutDialog people={out ? outList : null} onClose={() => setOut(false)} />
      <StageTimesDialog open={times} jobId={jobId} stageId={stage.id} title={name} onClose={() => setTimes(false)} />
    </>
  )
}
