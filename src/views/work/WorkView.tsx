import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { repos } from '../../data/repositories'
import { useTimerData } from '../../features/timer/useTimerData'
import { PauseDialog } from '../../features/timer/PauseDialog'
import { TimerWarnings } from '../../features/timer/TimerWarnings'
import { formatClock, sumMs } from '../../domain/time'
import { useFormat, useNow, useWakeLock } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useSettings } from '../../stores/settingsStore'
import { Button, buttonBase, buttonSize, buttonVariants } from '../../ui/Button'
import { ArrowIcon, CheckCircleIcon, NextIcon, PauseIcon, PlayIcon, PlusIcon, RefreshIcon, StopIcon, UndoIcon } from '../../ui/icons'
import { Modal } from '../../ui/Modal'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { QuickCapture } from '../../features/timer/QuickCapture'
import { ChecklistPanel } from '../../features/checklists/ChecklistPanel'

const READOUT_XL = 'readout tracking-[-0.06em] text-center text-[clamp(3.25rem,15vw,6.5rem)] leading-none'

/** Bench view: current job, stage, big timer, large buttons usable with gloves. */
export function WorkView() {
  const { t } = useTranslation()
  const data = useTimerData()
  const now = useNow()
  const f = useFormat()
  const names = useNames()
  const wakeLockSetting = useSettings((s) => s.settings.wakeLock)
  const [pauseOpen, setPauseOpen] = useState(false)
  const [pickOpen, setPickOpen] = useState(false)
  const [finishOpen, setFinishOpen] = useState(false)

  const active = data?.active
  const running = active?.entry.kind === 'work'
  useWakeLock(!!running && wakeLockSetting)
  if (!data) return null

  const jobWork = active ? sumMs(data.entries, now, (e) => e.kind === 'work') : 0
  const stageWork = active?.stage ? sumMs(data.entries, now, (e) => e.kind === 'work' && e.jobStageId === active.stage!.id) : 0
  const stageIdx = active?.stage ? data.stages.findIndex((s) => s.id === active.stage!.id) : -1

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4 sm:py-6">
      <h1 className="sr-only">{t('work.title')}</h1>

      {active ? (
        <>
          {/* Timer panel: status strip (LED + icon + text), job, stage track, readouts. */}
          <div className={`overflow-hidden rounded-2xl border bg-surface-2 shadow-panel ${running ? 'border-ok/60' : 'border-accent/70'}`}>
            <div className={`flex items-center gap-2.5 border-b px-4 py-2.5 ${running ? 'border-ok/30 bg-ok/10 text-ok' : 'border-accent/40 bg-accent/15 text-warn'}`}>
              <span aria-hidden className="relative flex h-3 w-3 shrink-0">
                {running && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60 motion-reduce:hidden" />}
                <span className={`relative inline-flex h-3 w-3 rounded-full ${running ? 'bg-ok' : 'bg-accent'}`} />
              </span>
              {running ? <PlayIcon size={16} className="shrink-0" /> : <PauseIcon size={16} className="shrink-0" />}
              <p className="min-w-0 flex-1 truncate text-sm font-semibold uppercase tracking-wider">
                {running ? t('timer.running') : t('timer.paused', { reason: names.reason(active.entry.pauseReasonId) })}
              </p>
              {active.stage && <p className="readout shrink-0 text-sm text-text" aria-hidden>{stageIdx + 1}/{data.stages.length}</p>}
            </div>

            <div className="px-4 pb-5 pt-4 sm:px-6">
              <Link to={`/admin/jobs/${active.job.id}`} className="group inline-flex max-w-full items-center gap-1.5 text-lg font-bold sm:text-xl">
                <span className="truncate underline-offset-4 group-hover:underline">{names.jobTitle(active.job)}</span>
                <ArrowIcon size={18} className="shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
              {active.job.orderNumber && <p className="readout text-sm font-normal text-muted">{active.job.orderNumber}</p>}

              {active.stage && (
                <div className="mt-4">
                  <p className="text-base">
                    <span className="text-muted">{t('timer.stageOf', { n: stageIdx + 1, total: data.stages.length })}:</span>{' '}
                    <b className="font-semibold">{names.stage(active.stage.stageTemplateId)}</b>
                  </p>
                  <ol className="mt-2 flex gap-1" aria-hidden>
                    {data.stages.map((s, i) => (
                      <li
                        key={s.id}
                        className={`h-1.5 flex-1 rounded-full ${
                          i === stageIdx ? (running ? 'bg-ok' : 'bg-accent') : s.status === 'done' || i < stageIdx ? 'bg-steel' : 'bg-surface-3'
                        }`}
                      />
                    ))}
                  </ol>
                </div>
              )}

              <p className={`${READOUT_XL} mt-6`} aria-label={t('timer.totalWork')}>{formatClock(jobWork)}</p>
              <p className="eyebrow mt-2 text-center">{t('timer.totalWork')}</p>

              <dl className={`mt-5 grid gap-px overflow-hidden rounded-xl border border-border bg-border ${active.stage ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {active.stage && (
                  <div className="bg-surface px-3 py-2.5">
                    <dt className="text-xs text-muted">{t('timer.thisStage')}</dt>
                    <dd className="readout text-xl">{formatClock(stageWork)}</dd>
                  </div>
                )}
                <div className="bg-surface px-3 py-2.5">
                  <dt className="text-xs text-muted">{running ? t('timer.sessionSince', { time: f.time(active.entry.startAt) }) : t('timer.pausedFor')}</dt>
                  <dd className="readout text-xl">{formatClock(now - active.entry.startAt)}</dd>
                </div>
              </dl>
            </div>
          </div>

          <TimerWarnings entry={active.entry} now={now} />

          <div className="grid grid-cols-2 gap-3">
            {running ? (
              <Button big mutates icon={PauseIcon} onClick={() => setPauseOpen(true)}>{t('timer.pause')}</Button>
            ) : (
              <Button big mutates variant="go" icon={PlayIcon} onClick={() => void repos.timer.resume(active.job.id)}>{t('timer.resume')}</Button>
            )}
            <Button big mutates icon={StopIcon} onClick={() => void repos.timer.stop(active.job.id)}>{t('timer.clockOut')}</Button>
            {active.job.timingMode === 'stages' && (
              <Button big mutates variant={running ? 'primary' : 'secondary'} icon={NextIcon} onClick={() => void repos.timer.nextStage(active.job.id)}>
                {stageIdx >= data.stages.length - 1 ? t('timer.finishLastStage') : t('timer.nextStage')}
              </Button>
            )}
            <Button big mutates icon={CheckCircleIcon} className={active.job.timingMode === 'stages' ? '' : 'col-span-2'} onClick={() => setFinishOpen(true)}>
              {t('timer.finishJob')}
            </Button>
          </div>
          <ChecklistPanel big job={active.job} stageTemplateId={active.stage?.stageTemplateId} jobStageId={active.stage?.id} />
          <QuickCapture jobId={active.job.id} stageId={active.stage?.id} />
          <Button variant="ghost" icon={RefreshIcon} onClick={() => setPickOpen(true)}>{t('timer.switchJob')}</Button>
        </>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface-2 shadow-panel">
          <div className="flex items-center gap-2.5 border-b border-border bg-surface-3/60 px-4 py-2.5 text-muted">
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border-2 border-steel" />
            <StopIcon size={16} className="shrink-0" />
            <p className="text-sm font-semibold">{t('work.noActive')}</p>
          </div>
          <p className={`${READOUT_XL} px-4 py-8 text-border-strong`} aria-hidden>00:00:00</p>
        </div>
      )}

      {!active && <JobPicker jobs={data.jobs} />}

      <div className="flex flex-wrap gap-3">
        <Link to="/admin/jobs/new" className={`${buttonBase} ${buttonSize(true)} ${buttonVariants.secondary} flex-1`}>
          <PlusIcon size={22} />{t('jobs.new')}
        </Link>
        {data.undo && <Button big mutates icon={UndoIcon} className="flex-1" onClick={() => void repos.timer.undo()}>{t('timer.undo')}</Button>}
      </div>

      <PauseDialog open={pauseOpen} onClose={() => setPauseOpen(false)}
        onPause={(id, note) => { if (active) void repos.timer.pause(active.job.id, id, note); setPauseOpen(false) }} />
      <Modal open={pickOpen} title={t('timer.switchJob')} onClose={() => setPickOpen(false)} footer={<Button onClick={() => setPickOpen(false)}>{t('common.close')}</Button>}>
        <JobPicker jobs={data.jobs.filter((j) => j.id !== active?.job.id)} onPicked={() => setPickOpen(false)} />
      </Modal>
      <ConfirmDialog open={finishOpen} title={t('timer.finishJob')} message={t('timer.finishConfirm')} confirmLabel={t('timer.finishJob')}
        onCancel={() => setFinishOpen(false)} onConfirm={() => { if (active) void repos.timer.finish(active.job.id); setFinishOpen(false) }} />
    </section>
  )
}

function JobPicker({ jobs, onPicked }: { jobs: import('../../domain/types').Job[]; onPicked?: () => void }) {
  const { t } = useTranslation()
  const names = useNames()
  if (!jobs.length) return <p className="text-center text-muted">{t('timer.noOpenJobs')}</p>
  return (
    <ul className="flex flex-col gap-3" aria-label={t('timer.openJobs')}>
      {jobs.map((j) => (
        <li key={j.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3 pl-4 shadow-panel">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{names.jobTitle(j)}</p>
            <p className="truncate text-sm text-muted">
              {j.orderNumber && <><span className="font-mono">{j.orderNumber}</span> · </>}
              {t(`status.${j.status}`)}
            </p>
          </div>
          <Button big mutates variant="go" icon={PlayIcon} onClick={() => { void repos.timer.start(j.id); onPicked?.() }}>{t('timer.start')}</Button>
        </li>
      ))}
    </ul>
  )
}
