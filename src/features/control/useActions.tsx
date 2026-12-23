import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { repos } from '../../data/repositories'
import type { Job, JobStage, Person } from '../../domain/types'
import { shiftDayStart } from '../../domain/schedule'
import { effectiveMs } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { CheckIcon, UsersIcon } from '../../ui/icons'
import { PauseDialog } from '../timer/PauseDialog'
import { punch } from '../punch/guard'
import { LateEntryDialog } from './LateEntryDialog'
import { TakePhoto } from '../photos/PhotoPicker'
import { byStages, currentStage, nextStage, type ControlData } from './useControl'

/** 01:24:36 */
export const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

const buzz = () => { try { navigator.vibrate?.(15) } catch { /* no vibration on this phone */ } }

type Ask = { kind: 'finish' | 'other' | 'photo' | 'wait' | 'late' } | null

/**
 * Everything the control's buttons do, shared by the full screen, My time and the mini bar.
 * The same actions as the board's stage buttons; they only ask one confirmation.
 */
export function useActions(owner: Person, data: ControlData, job: Job | undefined) {
  /** The stage picked with ◀ ▶ (1.46). Looking moves no time, and any punch brings the control back to the stage they are on. */
  const [view, setView] = useState<{ stageId: string; mine: string } | null>(null)
  const mineKey = data.mine ? `${data.mine.id}:${data.mine.jobStageId}` : ''
  const { t } = useTranslation()
  const names = useNames()
  const [ask, setAsk] = useState<Ask>(null)
  const [who, setWho] = useState('')
  const stages = job ? data.stages.get(job.id) ?? [] : []
  const current = job ? currentStage(job, stages, data.mine, data.last.get(job.id)) : undefined
  const stage = (current && view?.mine === mineKey && stages.find((s) => s.id === view.stageId)) || current
  const next = stage ? nextStage(stages, stage) : undefined
  /** Their time runs on another stage of this job than the one on screen. */
  const away = !!job && data.mine?.jobId === job.id && stage?.id !== current?.id
  const working = !!job && data.mine?.jobId === job.id && !away
  const whole = !!job && !byStages(job, stages)
  /** Somebody has worked on it; if not, it is "not started", not "paused". */
  const started = !!job && (data.today.some((e) => e.jobId === job.id) || data.last.has(job.id) || job.status !== 'received')
  const people = useLiveQuery(async () => (await repos.people.list()).filter((p) => p.active && p.id !== owner.id), [owner.id])

  const show = (s?: JobStage) => setView(s ? { stageId: s.id, mine: mineKey } : null)
  const step = (d: number) => stage && stages[stages.indexOf(stage) + d]

  const toggle = () => {
    if (!job) return
    buzz()
    if (working) void punch.out([owner.id])
    else void punch.in([owner.id], job.id, stage ? { stageId: stage.id } : {})
  }
  /** Finish (or mark as done by someone else) and, if the owner was on it, keep their time running on the next stage. */
  const close = async (other: boolean) => {
    setAsk(null)
    if (!job) return
    buzz()
    if (whole) { await punch.finishJob(job.id); return }
    if (!stage) return
    const done = await punch.closeStage(job.id, stage.id, other ? { byOther: who, carryTo: next?.id } : 'done')
    // Stay with the order they were following; with their time running on another stage, back to that one.
    if (done && !working) show(away ? undefined : next)
    if (done?.left.includes(owner.id) && next) await punch.in([owner.id], job.id, { stageId: next.id, overtime: done.overtime })
  }
  const stageName = stage ? names.stage(stage.stageTemplateId) : ''
  const nextName = next ? names.stage(next.stageTemplateId) : ''
  const nextNo = next ? stages.indexOf(next) + 1 : 0

  const currentName = current ? names.stage(current.stageTemplateId) : ''
  const currentNo = current ? stages.indexOf(current) + 1 : 0
  const nextText = away ? t('quick.staysRunning', { n: currentNo, stage: currentName })
    : working ? t('quick.nextRunning', { n: nextNo, stage: nextName }) : t('quick.nextStopped', { n: nextNo, stage: nextName })

  const confirmText = whole ? t('quick.finishJobText')
    : !next ? t('quick.lastStageText')
    : nextText

  const dialogs = (
    <>
      <Sheet open={ask?.kind === 'finish'} title={whole ? t('quick.finishJobTitle') : t('quick.finishTitle', { stage: stageName })} onClose={() => setAsk(null)}
        footer={<>
          <Button big onClick={() => setAsk(null)}>{t('common.cancel')}</Button>
          <Button big mutates variant="go" icon={CheckIcon} onClick={() => void close(false)}>{next && !whole && !away ? t('quick.finishAndGo') : t('punch.finishShort')}</Button>
        </>}>
        <p>{confirmText}</p>
      </Sheet>
      <Sheet open={ask?.kind === 'other'} title={t('quick.otherTitle', { stage: stageName })} onClose={() => setAsk(null)}
        footer={<>
          <Button big onClick={() => setAsk(null)}>{t('common.cancel')}</Button>
          <Button big mutates variant="primary" icon={UsersIcon} onClick={() => void close(true)}>{t('quick.otherConfirm')}</Button>
        </>}>
        <div className="space-y-3">
          <p>{t('quick.otherText')}</p>
          <div>
            <p className="label mb-1.5">{t('quick.who')}</p>
            <div role="radiogroup" aria-label={t('quick.who')} className="flex flex-wrap gap-2">
              {[...(people ?? []).map((p) => ({ v: p.name, l: p.name })), { v: '', l: t('quick.dontKnow') }].map((o) => (
                <button key={o.l} type="button" role="radio" aria-checked={who === o.v} onClick={() => setWho(o.v)}
                  className={`min-h-11 rounded-full border px-4 text-sm font-medium ${who === o.v ? 'border-accent bg-accent text-on-accent' : 'border-border bg-surface-3 text-text'}`}>
                  {o.l}
                </button>
              ))}
            </div>
          </div>
          {next && <p className="text-sm text-muted">{nextText}</p>}
          <p className="text-sm text-muted">{t('quick.otherMerge')}</p>
        </div>
      </Sheet>
      {ask?.kind === 'photo' && job && <TakePhoto title={stage ? `${t('punch.photo')}: ${stageName}` : t('punch.jobPhoto')} links={{ jobId: job.id, jobStageId: stage?.id }} onClose={() => setAsk(null)} />}
      {ask?.kind === 'late' && job && (
        <LateEntryDialog ownerId={owner.id} job={job} stageId={stage?.id} mine={working ? data.mine : undefined} today={data.today} jobs={data.jobs}
          where={[job.orderNumber || names.jobTitle(job), stageName].filter(Boolean).join(' · ')} onClose={() => setAsk(null)} />
      )}
      <PauseDialog open={ask?.kind === 'wait'} onClose={() => setAsk(null)}
        onPause={(id, note) => { if (job) void punch.wait(job.id, id, note); setAsk(null) }} />
    </>
  )
  return {
    stages, stage, next, working, started, whole, dialogs, toggle, away, current, currentName, currentNo, show,
    prev: step(-1), following: step(1),
    finish: () => setAsk({ kind: 'finish' }),
    other: () => { setWho(''); setAsk({ kind: 'other' }) },
    photo: () => setAsk({ kind: 'photo' }),
    late: () => setAsk({ kind: 'late' }),
    wait: () => (job && data.waiting.has(job.id) ? void repos.punch.endWaiting(job.id) : setAsk({ kind: 'wait' })),
  }
}

/** A dialog that rises from the bottom on phones (closer to the thumb), centered on bigger screens. */
function Sheet({ open, title, onClose, footer, children }: { open: boolean; title: string; onClose: () => void; footer: ReactNode; children: ReactNode }) {
  return <Modal sheet open={open} title={title} onClose={onClose} footer={footer}>{children}</Modal>
}

/** Today's time of the owner on a job (inside the work schedule, as everywhere). */
export function useTodayOnJob(data: ControlData, jobId: string | undefined, now: number) {
  const schedule = useSettings((s) => s.settings.workSchedule)
  const from = shiftDayStart(now, schedule)
  return data.today.filter((e) => e.jobId === jobId).reduce((a, e) => a + effectiveMs({ ...e, startAt: Math.max(e.startAt, from) }, now, schedule), 0)
}
