import { AddOrder } from '../jobs/OrderNumber'
import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { repos } from '../../data/repositories'
import { isComplete } from '../../data/punchService'
import { isFinished, useToSend } from '../../data/sendState'
import type { Job, Person } from '../../domain/types'
import { formatHours } from '../../domain/time'
import { shiftDayStart } from '../../domain/schedule'
import { effectiveMs, timerMs, isForgotten } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow, useWakeLock } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useDevice } from '../../ui/useDevice'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import {
  BackIcon, CameraIcon, CheckIcon, HourglassIcon, NextChevronIcon, PauseIcon, PlayIcon, PlusIcon, PrevIcon, UndoIcon, UsersIcon,
} from '../../ui/icons'
import { PauseDialog } from '../timer/PauseDialog'
import { punch } from '../punch/guard'
import { SendToLeadButton } from '../jobs/ShareJob'
import { PhotoPicker } from '../photos/PhotoPicker'
import { byStages, currentStage, nextStage, useControlData, useSelectedJob, type ControlData } from './useControl'

/** 01:24:36 */
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

const buzz = () => { try { navigator.vibrate?.(15) } catch { /* no vibration on this phone */ } }

type Ask = { kind: 'finish' | 'other' | 'photo' | 'wait' } | null

/**
 * Everything the control's buttons do, shared by the full screen and the mini bar.
 * The same actions as the board's stage buttons; they only ask one confirmation.
 */
function useActions(owner: Person, data: ControlData, job: Job | undefined) {
  const { t } = useTranslation()
  const names = useNames()
  const [ask, setAsk] = useState<Ask>(null)
  const [who, setWho] = useState('')
  const stages = job ? data.stages.get(job.id) ?? [] : []
  const stage = job ? currentStage(job, stages, data.mine) : undefined
  const next = stage ? nextStage(stages, stage) : undefined
  const working = !!job && data.mine?.jobId === job.id
  const whole = !!job && !byStages(job, stages)
  const people = useLiveQuery(async () => (await repos.people.list()).filter((p) => p.active && p.id !== owner.id), [owner.id])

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
    if (done?.left.includes(owner.id) && next) await punch.in([owner.id], job.id, { stageId: next.id, overtime: done.overtime })
  }
  const stageName = stage ? names.stage(stage.stageTemplateId) : ''
  const nextName = next ? names.stage(next.stageTemplateId) : ''
  const nextNo = next ? stages.indexOf(next) + 1 : 0

  const confirmText = whole ? t('quick.finishJobText')
    : !next ? t('quick.lastStageText')
    : working ? t('quick.nextRunning', { n: nextNo, stage: nextName }) : t('quick.nextStopped', { n: nextNo, stage: nextName })

  const dialogs = (
    <>
      <Sheet open={ask?.kind === 'finish'} title={whole ? t('quick.finishJobTitle') : t('quick.finishTitle', { stage: stageName })} onClose={() => setAsk(null)}
        footer={<>
          <Button big onClick={() => setAsk(null)}>{t('common.cancel')}</Button>
          <Button big mutates variant="go" icon={CheckIcon} onClick={() => void close(false)}>{next && !whole ? t('quick.finishAndGo') : t('punch.finishShort')}</Button>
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
          {next && <p className="text-sm text-muted">{working ? t('quick.nextRunning', { n: nextNo, stage: nextName }) : t('quick.nextStopped', { n: nextNo, stage: nextName })}</p>}
          <p className="text-sm text-muted">{t('quick.otherMerge')}</p>
        </div>
      </Sheet>
      <Modal open={ask?.kind === 'photo'} title={stage ? `${t('punch.photo')}: ${stageName}` : t('punch.jobPhoto')} onClose={() => setAsk(null)}
        footer={<Button big onClick={() => setAsk(null)}>{t('common.close')}</Button>}>
        {ask?.kind === 'photo' && job && <PhotoPicker big links={{ jobId: job.id, jobStageId: stage?.id }} onAdded={() => setAsk(null)} />}
      </Modal>
      <PauseDialog open={ask?.kind === 'wait'} onClose={() => setAsk(null)}
        onPause={(id, note) => { if (job) void punch.wait(job.id, id, note); setAsk(null) }} />
    </>
  )
  return {
    stages, stage, next, working, whole, dialogs, toggle,
    finish: () => setAsk({ kind: 'finish' }),
    other: () => { setWho(''); setAsk({ kind: 'other' }) },
    photo: () => setAsk({ kind: 'photo' }),
    wait: () => (job && data.waiting.has(job.id) ? void repos.punch.endWaiting(job.id) : setAsk({ kind: 'wait' })),
  }
}

/** A dialog that rises from the bottom on phones (closer to the thumb), centered on bigger screens. */
function Sheet({ open, title, onClose, footer, children }: { open: boolean; title: string; onClose: () => void; footer: ReactNode; children: ReactNode }) {
  return <Modal sheet open={open} title={title} onClose={onClose} footer={footer}>{children}</Modal>
}

/** Today's time of the owner on a job (inside the work schedule, as everywhere). */
function useTodayOnJob(data: ControlData, jobId: string | undefined, now: number) {
  const schedule = useSettings((s) => s.settings.workSchedule)
  const from = shiftDayStart(now, schedule)
  return data.today.filter((e) => e.jobId === jobId).reduce((a, e) => a + effectiveMs({ ...e, startAt: Math.max(e.startAt, from) }, now, schedule), 0)
}

/**
 * Quick control for technicians (1.40): a full screen like a media player for the open jobs.
 * Swipe or ◀ ▶ to change job, like pages (2/3, 1.42): the open ones and then the finished ones not sent to the lead yet; one big button punches in and out; Finish, "Someone else did it",
 * photo, waiting and undo at hand. It replaces nothing: the board and the job page still do it all.
 */
export function QuickControlPage() {
  const { t } = useTranslation()
  const { owner } = useDevice()
  const data = useControlData(owner?.id)
  const toSend = useToSend(true)
  // Open ones first; a job just finished can be in both lists for a moment.
  const pages = data ? [...data.jobs, ...toSend.filter((j) => !data.jobs.some((o) => o.id === j.id))] : []
  const [job, pick] = useSelectedJob(data && { jobs: pages, mine: data.mine })
  useWakeLock(useSettings((s) => s.settings.wakeLock))
  if (owner === undefined || data === undefined) return null
  if (!owner || !data) {
    return (
      <section className="mx-auto w-full max-w-md p-4">
        <p className="card">{t('quick.notTech')} <Link to="/work" className="underline">{t('nav.myTime')}</Link></p>
      </section>
    )
  }
  return <Control owner={owner} data={data} pages={pages} job={job} pick={pick} />
}

function Control({ owner, data, pages, job, pick }: { owner: Person; data: ControlData; pages: Job[]; job?: Job; pick: (id: string) => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const nav = useNavigate()
  const now = useNow(1000)
  const a = useActions(owner, data, job)
  const today = useTodayOnJob(data, job?.id, now)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const undo = useLiveQuery(() => repos.punch.lastUndoable(), [data])
  const touch = useRef<{ x: number; y: number } | null>(null)
  const i = job ? pages.indexOf(job) : -1
  /** Name of the file saved when there was no share sheet: its page is gone, so it is said here. */
  const [saved, setSaved] = useState('')
  const go = (d: number) => { const n = pages[(i + d + pages.length) % pages.length]; if (n) { setSaved(''); pick(n.id) } }
  const savedNote = saved && <p role="status" className="notice text-sm" data-testid="share-downloaded">{t('jobShare.downloaded', { name: saved })}</p>
  const waiting = job ? data.waiting.get(job.id) : undefined
  const busyElsewhere = data.mine && data.mine.jobId !== job?.id ? data.jobs.find((j) => j.id === data.mine!.jobId) : undefined

  const header = (
    <div className="flex items-center gap-2">
      <Button variant="ghost" icon={BackIcon} className="px-2" onClick={() => nav('/work')} aria-label={t('common.back')} />
      <p className="mr-auto text-sm font-semibold text-muted">{owner.name} · {t('quick.title')}</p>
      {job && (
        <p role="img" data-testid="quick-count" aria-label={t('quick.jobOf', { n: i + 1, total: pages.length })}
          className="rounded-full border border-border bg-surface-2 px-4 py-1.5 font-mono text-xl font-bold shadow-panel">{i + 1}/{pages.length}</p>
      )}
    </div>
  )
  if (!job) {
    return (
      <section className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
        {header}
        {savedNote}
        <div className="card space-y-3 text-center">
          <p>{t('timer.noOpenJobs')}</p>
          <Link to="/work/new" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-accent px-4 font-semibold text-on-accent"><PlusIcon size={18} />{t('jobs.new')}</Link>
        </div>
      </section>
    )
  }
  const stageIdx = a.stage ? a.stages.indexOf(a.stage) : -1
  const allDone = !a.whole && !a.stage
  const finished = isFinished(job)
  const sessionMs = a.working && data.mine ? timerMs(data.mine, now, schedule) : 0
  const model = names.jobTitle(job)

  return (
    <section aria-label={t('quick.title')} className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-md flex-col gap-4 p-4 pb-8"
      onTouchStart={(e) => { const p = e.touches[0]; touch.current = p && e.touches.length === 1 ? { x: p.clientX, y: p.clientY } : null }}
      onTouchEnd={(e) => {
        const from = touch.current, to = e.changedTouches[0]
        touch.current = null
        if (!from || !to || pages.length < 2) return
        const dx = to.clientX - from.x, dy = to.clientY - from.y
        // Clearly sideways: scrolling with a slanted thumb must not change the job.
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) go(dx < 0 ? 1 : -1)
      }}>
      {header}
      {savedNote}

      {/* Which job: ◀ ▶ (or swipe) through them. */}
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-surface-2 p-2 shadow-panel">
        <Button variant="ghost" icon={PrevIcon} className="min-h-14 px-2" disabled={pages.length < 2} onClick={() => go(-1)} aria-label={t('quick.prevJob')} />
        <Link to={`/admin/jobs/${job.id}`} className="min-w-0 flex-1 text-center" aria-live="polite">
          <p className={job.orderNumber ? 'font-mono text-xl font-bold tracking-tight' : 'text-base text-muted'}>{job.orderNumber || t('jobs.noOrder')}</p>
          {names.ready && (
            <p className={`break-words text-base font-semibold leading-snug ${job.customerId ? '' : 'text-muted'}`} data-testid="quick-customer">
              {names.customer(job.customerId) || t('jobs.noCustomer')}
            </p>
          )}
          <p className="truncate text-sm text-muted">{model}</p>
          {pages.length > 1 && (
            <p aria-hidden className="mt-1 flex justify-center gap-1">
              {pages.map((j) => <span key={j.id} className={`h-1.5 rounded-full ${j.id === job.id ? 'w-4 bg-accent' : 'w-1.5 bg-border-strong'}`} />)}
            </p>
          )}
        </Link>
        <Button variant="ghost" icon={NextChevronIcon} className="min-h-14 px-2" disabled={pages.length < 2} onClick={() => go(1)} aria-label={t('quick.nextJob')} />
      </div>

      <AddOrder key={`order-${job.id}`} job={job} className="self-center" />

      {finished ? (
        <div className="space-y-5 pt-4 text-center" data-testid="quick-finished">
          <div className="space-y-3">
            <p className="text-3xl font-bold tracking-tight">{t(`status.${job.status}`)}</p>
            <p><span className="chip chip-warn">{t('jobShare.unsent')}</span></p>
          </div>
          <SendToLeadButton key={job.id} big jobs={[job]} onSent={(how, file) => setSaved(how === 'downloaded' ? file : '')} />
          <p className="text-sm text-muted">{t('quick.sentLeaves')}</p>
        </div>
      ) : (<>
      {/* Stage, state and timer. */}
      <div className="text-center">
        <p className="eyebrow">{a.whole ? t('quick.wholeJob') : allDone ? t('quick.allDone') : t('quick.stageOf', { n: stageIdx + 1, total: a.stages.length })}</p>
        {a.stage && <p className="mt-1 text-3xl font-bold tracking-tight" data-testid="quick-stage">{names.stage(a.stage.stageTemplateId)}</p>}
        <p className={`mt-2 inline-flex items-center gap-2 text-sm font-semibold ${waiting ? 'text-warn' : a.working ? 'text-ok' : 'text-muted'}`} role="status">
          <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${waiting ? 'bg-accent' : a.working ? 'bg-ok motion-safe:animate-pulse' : 'border-2 border-steel'}`} />
          {waiting ? t('punch.waiting', { reason: names.reason(waiting.pauseReasonId) })
            : a.working && data.mine ? t('quick.workingSince', { time: isForgotten(data.mine, now, schedule) ? f.dateTime(data.mine.startAt) : f.time(data.mine.startAt) })
            : t('quick.stopped')}
        </p>
        <p className={`readout mt-3 whitespace-nowrap text-[min(3.75rem,16vw)] leading-none font-bold tabular-nums tracking-tight ${a.working ? '' : 'text-muted'}`} data-testid="quick-timer"
          aria-label={a.working ? t('quick.sessionTime', { time: clock(sessionMs) }) : undefined}>
          {clock(a.working ? sessionMs : today)}
        </p>
        <p className="mt-1 text-sm text-muted">{t('quick.todayOnJob', { hours: formatHours(today, f.locale) })}</p>
        {busyElsewhere && <p className="mt-2 text-sm text-warn">{t('quick.busyElsewhere', { job: busyElsewhere.orderNumber || names.jobTitle(busyElsewhere) })}</p>}
      </div>

      {/* Stage track: one segment per stage. */}
      {!a.whole && (
        <ol aria-label={t('punch.stagesOf', { job: names.jobTitle(job) })} className="flex gap-1">
          {a.stages.map((s) => {
            const cls = s.id === a.stage?.id ? (a.working ? 'bg-ok' : 'bg-accent')
              : s.status === 'done' && s.byOther ? 'bg-steel/50 bg-[repeating-linear-gradient(45deg,transparent_0_3px,rgb(0_0_0/0.25)_3px_6px)]'
              : isComplete(s) ? 'bg-steel' : 'bg-border'
            const label = `${names.stage(s.stageTemplateId)}: ${s.status === 'done' && s.byOther ? t('quick.byOtherDone', { name: s.byOther.name || t('quick.someone') }) : t(`stageStatus.${s.status}`)}`
            return <li key={s.id} title={label} aria-label={label} className={`h-2.5 flex-1 rounded-full ${cls}`} />
          })}
        </ol>
      )}

      {/* Main buttons, like a player: Someone else did it · In/Out · Finish. */}
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center justify-items-center gap-3">
        <RoundButton label={t('quick.other')} icon={UsersIcon} disabled={a.whole || !a.stage} onClick={a.other} />
        <button type="button" onClick={a.toggle} disabled={allDone}
          aria-label={a.working ? `${t('punch.out')}: ${owner.name}` : `${t('punch.in')}: ${owner.name}`}
          className={`flex h-32 w-32 flex-col items-center justify-center gap-1 rounded-full text-lg font-bold shadow-lg transition active:scale-95 disabled:opacity-40 motion-reduce:transform-none ${a.working ? 'bg-accent text-on-accent' : 'bg-ok text-on-ok'}`}>
          {a.working ? <PauseIcon size={40} aria-hidden /> : <PlayIcon size={40} aria-hidden />}
          <span>{a.working ? t('punch.out') : t('punch.in')}</span>
        </button>
        <RoundButton label={a.whole ? t('timer.finishJob') : t('punch.finishShort')} icon={CheckIcon} disabled={allDone} onClick={a.finish} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Button big variant="primary" icon={CameraIcon} onClick={a.photo}>{t('punch.photo')}</Button>
        <Button big mutates icon={waiting ? PlayIcon : HourglassIcon} onClick={a.wait}>{waiting ? t('quick.endWait') : t('quick.wait')}</Button>
        <Button big mutates icon={UndoIcon} disabled={!undo} onClick={() => void repos.punch.undo()}>{t('timer.undo')}</Button>
      </div>
      </>)}
      {pages.length > 1 && <p className="text-center text-xs text-muted">{t('quick.swipeHint')}</p>}
      {!finished && allDone && <p className="notice">{t('quick.allDoneHelp')} <Link to={`/admin/jobs/${job.id}`} className="underline">{t('quick.openJob')}</Link></p>}
      {a.dialogs}
    </section>
  )
}

function RoundButton({ label, icon: Icon, onClick, disabled }: { label: string; icon: typeof CheckIcon; onClick: () => void; disabled?: boolean }) {
  const readOnly = useSettings((s) => s.settings.presentationMode)
  return (
    <button type="button" onClick={onClick} disabled={disabled || readOnly}
      className="flex w-full max-w-[6.5rem] flex-col items-center gap-1.5 text-center text-sm font-medium disabled:opacity-40">
      <span className="grid h-16 w-16 place-items-center rounded-full border border-border bg-surface-2 shadow-panel"><Icon size={26} aria-hidden /></span>
      <span className="leading-tight">{label}</span>
    </button>
  )
}

/**
 * The mini control at the bottom of every screen of a technician's phone: the job and stage
 * they're on, the timer, and Photo, In/Out and Finish. Tapping it opens the full control.
 */
export function MiniControl() {
  const { owner } = useDevice()
  const data = useControlData(owner?.id)
  const [job] = useSelectedJob(data)
  if (!owner || !data || !job) return null
  return <Mini owner={owner} data={data} job={data.jobs.find((j) => j.id === data.mine?.jobId) ?? job} />
}

function Mini({ owner, data, job }: { owner: Person; data: ControlData; job: Job }) {
  const { t } = useTranslation()
  const names = useNames()
  const nav = useNavigate()
  const now = useNow(1000)
  const a = useActions(owner, data, job)
  const today = useTodayOnJob(data, job.id, now)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const total = a.stages.length
  const done = a.stages.filter(isComplete).length
  const allDone = !a.whole && !a.stage
  const where = [job.orderNumber || names.jobTitle(job), a.stage ? names.stage(a.stage.stageTemplateId) : a.whole ? t('quick.wholeJob') : t('quick.allDone')].join(' · ')
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface-2/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgb(0_0_0/0.25)] backdrop-blur" data-testid="mini-control">
      {total > 0 && <div aria-hidden className="h-0.5 bg-border"><div className="h-full bg-accent" style={{ width: `${(done / total) * 100}%` }} /></div>}
      <div className="mx-auto flex max-w-5xl items-center gap-1 px-2 py-1.5">
        <button type="button" onClick={() => nav('/work/control')} className="flex min-h-12 min-w-0 flex-1 flex-col items-start rounded-lg px-2 text-left hover:bg-surface-3"
          aria-label={`${t('quick.open')}: ${where}`}>
          <span className="w-full truncate text-sm font-semibold">{where}</span>
          <span className={`readout text-xs tabular-nums ${a.working ? 'text-ok' : 'text-muted'}`}>
            {a.working && data.mine ? clock(timerMs(data.mine, now, schedule)) : `${t('quick.stopped')} · ${clock(today)}`}
          </span>
        </button>
        <Button variant="ghost" icon={CameraIcon} className="min-h-12 px-3" onClick={a.photo} aria-label={`${t('punch.photo')} · ${t('quick.title')}`} />
        <button type="button" onClick={a.toggle} disabled={allDone} aria-label={`${a.working ? t('punch.out') : t('punch.in')} · ${t('quick.title')}`}
          className={`grid h-12 w-12 place-items-center rounded-full disabled:opacity-40 ${a.working ? 'bg-accent text-on-accent' : 'bg-ok text-on-ok'}`}>
          {a.working ? <PauseIcon size={22} aria-hidden /> : <PlayIcon size={22} aria-hidden />}
        </button>
        <Button mutates variant="ghost" icon={CheckIcon} className="min-h-12 px-3" disabled={allDone} onClick={a.finish}
          aria-label={`${a.whole ? t('timer.finishJob') : t('punch.finishShort')} · ${t('quick.title')}`} />
      </div>
      {a.dialogs}
    </div>
  )
}
