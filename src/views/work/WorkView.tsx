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
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { QuickCapture } from '../../features/timer/QuickCapture'
import { ChecklistPanel } from '../../features/checklists/ChecklistPanel'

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
    <section className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <h1 className="sr-only">{t('work.title')}</h1>

      {active ? (
        <>
          <div className={`rounded-2xl border-2 p-5 text-center ${running ? 'border-ok' : 'border-accent'} bg-surface-2`}>
            <p className="flex items-center justify-center gap-2 text-sm font-semibold uppercase tracking-wider">
              <span aria-hidden className={`inline-block h-3 w-3 rounded-full ${running ? 'animate-pulse bg-ok' : 'bg-accent'}`} />
              {running ? t('timer.running') : t('timer.paused', { reason: names.reason(active.entry.pauseReasonId) })}
            </p>
            <Link to={`/admin/jobs/${active.job.id}`} className="mt-2 block text-xl font-bold underline-offset-4 hover:underline">{names.jobTitle(active.job)}</Link>
            {active.job.orderNumber && <p className="text-sm text-muted">{active.job.orderNumber}</p>}
            {active.stage && (
              <p className="mt-1 text-lg">
                {t('timer.stageOf', { n: stageIdx + 1, total: data.stages.length })}: <b>{names.stage(active.stage.stageTemplateId)}</b>
              </p>
            )}
            <p className="mt-3 text-6xl font-bold tabular-nums sm:text-7xl" aria-label={t('timer.totalWork')}>{formatClock(jobWork)}</p>
            <p className="text-sm text-muted">{t('timer.totalWork')}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {active.stage && <p><span className="text-muted">{t('timer.thisStage')}</span><br /><b className="tabular-nums">{formatClock(stageWork)}</b></p>}
              <p className={active.stage ? '' : 'col-span-2'}>
                <span className="text-muted">{running ? t('timer.sessionSince', { time: f.time(active.entry.startAt) }) : t('timer.pausedFor')}</span><br />
                <b className="tabular-nums">{formatClock(now - active.entry.startAt)}</b>
              </p>
            </div>
          </div>

          <TimerWarnings entry={active.entry} now={now} />

          <div className="grid grid-cols-2 gap-3">
            {running ? (
              <Button big mutates onClick={() => setPauseOpen(true)}>⏸ {t('timer.pause')}</Button>
            ) : (
              <Button big mutates variant="primary" onClick={() => void repos.timer.resume(active.job.id)}>▶ {t('timer.resume')}</Button>
            )}
            <Button big mutates onClick={() => void repos.timer.stop(active.job.id)}>⏹ {t('timer.clockOut')}</Button>
            {active.job.timingMode === 'stages' && (
              <Button big mutates variant={running ? 'primary' : 'secondary'} onClick={() => void repos.timer.nextStage(active.job.id)}>
                ⏭ {stageIdx >= data.stages.length - 1 ? t('timer.finishLastStage') : t('timer.nextStage')}
              </Button>
            )}
            <Button big mutates onClick={() => setFinishOpen(true)}>✔ {t('timer.finishJob')}</Button>
          </div>
          <ChecklistPanel big job={active.job} stageTemplateId={active.stage?.stageTemplateId} jobStageId={active.stage?.id} />
          <QuickCapture jobId={active.job.id} stageId={active.stage?.id} />
          <Button onClick={() => setPickOpen(true)}>{t('timer.switchJob')}</Button>
        </>
      ) : (
        <div className="rounded-2xl border border-border bg-surface-2 p-6 text-center">
          <p className="text-6xl font-bold tabular-nums" aria-hidden>00:00:00</p>
          <p className="mt-3 text-lg">{t('work.noActive')}</p>
        </div>
      )}

      {!active && <JobPicker jobs={data.jobs} />}

      <div className="flex flex-wrap gap-2">
        <Link to="/admin/jobs/new" className="min-h-14 flex-1 inline-flex items-center justify-center rounded-lg border border-border bg-surface-2 text-lg">＋ {t('jobs.new')}</Link>
        {data.undo && <Button big mutates className="flex-1" onClick={() => void repos.timer.undo()}>↶ {t('timer.undo')}</Button>}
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
        <li key={j.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{names.jobTitle(j)}</p>
            <p className="truncate text-sm text-muted">{[j.orderNumber, t(`status.${j.status}`)].filter(Boolean).join(' · ')}</p>
          </div>
          <Button big mutates variant="primary" onClick={() => { void repos.timer.start(j.id); onPicked?.() }}>▶ {t('timer.start')}</Button>
        </li>
      ))}
    </ul>
  )
}
