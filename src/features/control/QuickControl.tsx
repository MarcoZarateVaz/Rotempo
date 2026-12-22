import { AddOrder } from '../jobs/OrderNumber'
import { SplitOrder } from '../jobs/SplitOrder'
import { SideTabs, useJobHours, useSideName } from '../jobs/OrderSides'
import { orderCards } from '../../domain/orderCards'
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { repos } from '../../data/repositories'
import { isComplete } from '../../data/punchService'
import { isFinished, useToSend } from '../../data/sendState'
import type { Job, JobStage, Person } from '../../domain/types'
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
  BackIcon, CameraIcon, CheckIcon, ClockIcon, HourglassIcon, NextChevronIcon, PauseIcon, PlayIcon, PlusIcon, PrevIcon, UndoIcon, UsersIcon,
} from '../../ui/icons'
import { PauseDialog } from '../timer/PauseDialog'
import { punch } from '../punch/guard'
import { LateEntryDialog } from './LateEntryDialog'
import { SendToLeadButton } from '../jobs/ShareJob'
import { PhotoPicker } from '../photos/PhotoPicker'
import { byStages, currentStage, nextStage, useControlData, useSelectedJob, type ControlData } from './useControl'

/** 01:24:36 */
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

const buzz = () => { try { navigator.vibrate?.(15) } catch { /* no vibration on this phone */ } }

type Ask = { kind: 'finish' | 'other' | 'photo' | 'wait' | 'late' } | null

/**
 * Everything the control's buttons do, shared by the full screen and the mini bar.
 * The same actions as the board's stage buttons; they only ask one confirmation.
 */
function useActions(owner: Person, data: ControlData, job: Job | undefined) {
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
      <Modal open={ask?.kind === 'photo'} title={stage ? `${t('punch.photo')}: ${stageName}` : t('punch.jobPhoto')} onClose={() => setAsk(null)}
        footer={<Button big onClick={() => setAsk(null)}>{t('common.close')}</Button>}>
        {ask?.kind === 'photo' && job && <PhotoPicker big links={{ jobId: job.id, jobStageId: stage?.id }} onAdded={() => setAsk(null)} />}
      </Modal>
      {ask?.kind === 'late' && job && (
        <LateEntryDialog ownerId={owner.id} job={job} stageId={stage?.id} mine={working ? data.mine : undefined} today={data.today} jobs={data.jobs}
          where={[job.orderNumber || names.jobTitle(job), stageName].filter(Boolean).join(' · ')} onClose={() => setAsk(null)} />
      )}
      <PauseDialog open={ask?.kind === 'wait'} onClose={() => setAsk(null)}
        onPause={(id, note) => { if (job) void punch.wait(job.id, id, note); setAsk(null) }} />
    </>
  )
  return {
    stages, stage, next, working, whole, dialogs, toggle, away, current, currentName, currentNo, show,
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
function useTodayOnJob(data: ControlData, jobId: string | undefined, now: number) {
  const schedule = useSettings((s) => s.settings.workSchedule)
  const from = shiftDayStart(now, schedule)
  return data.today.filter((e) => e.jobId === jobId).reduce((a, e) => a + effectiveMs({ ...e, startAt: Math.max(e.startAt, from) }, now, schedule), 0)
}

/**
 * Quick control for technicians (1.40): a full screen like a media player for the open jobs.
 * Swipe or ◀ ▶ to change job, like pages (2/3, 1.42): the open ones and then one page with the finished ones not sent to the lead yet; one big button punches in and out; Finish, "Someone else did it",
 * One page per work order (1.43): with several kinds of piece, each is a side of the card with its own stages and timer.
 * photo, waiting and undo at hand. ◀ ▶ beside the stage (1.46) look at the others without moving any time. It replaces nothing: the board and the job page still do it all.
 */
export function QuickControlPage() {
  const { t } = useTranslation()
  const { owner } = useDevice()
  const data = useControlData(owner?.id)
  const toSend = useToSend(true)
  // Open ones first; a job just finished can be in both lists for a moment.
  const all = data ? [...data.jobs, ...toSend.filter((j) => !data.jobs.some((o) => o.id === j.id))] : []
  const [job, pick] = useSelectedJob(data && { jobs: all, mine: data.mine })
  useWakeLock(useSettings((s) => s.settings.wakeLock))
  if (owner === undefined || data === undefined) return null
  if (!owner || !data) {
    return (
      <section className="mx-auto w-full max-w-md p-4">
        <p className="card">{t('quick.notTech')} <Link to="/work" className="underline">{t('nav.myTime')}</Link></p>
      </section>
    )
  }
  // Everything finished and not sent goes on one last page, as a list (1.44, Joker): not a page for each.
  const cards = orderCards(all)
  const pending = cards.filter((c) => c.every(isFinished))
  const pages = [...cards.filter((c) => !pending.includes(c)), ...(pending.length ? [pending.flat()] : [])]
  return <Control owner={owner} data={data} pages={pages} pending={pending} job={job} pick={pick} />
}

function Control({ owner, data, pages, pending, job, pick }: { owner: Person; data: ControlData; pages: Job[][]; pending: Job[][]; job?: Job; pick: (id: string) => void }) {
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
  const i = job ? pages.findIndex((p) => p.some((j) => j.id === job.id)) : -1
  /** On the last page: the list of what the lead does not have yet. */
  const sending = pending.length > 0 && i === pages.length - 1
  const sides = sending ? NO_JOBS : pages[i] ?? NO_JOBS
  const sideName = useSideName(sides)
  /** Which way the card turns: towards the side touched. Unset = it was not turned, so nothing moves. */
  const [flip, setFlip] = useState<{ id: string; from: string } | null>(null)
  const turn = (id: string) => {
    const at = (x?: string) => sides.findIndex((j) => j.id === x)
    setSaved('')
    a.show()
    setFlip({ id, from: at(id) > at(job?.id) ? '90deg' : '-90deg' })
    pick(id)
  }
  /** Name of the file saved when there was no share sheet: its page is gone, so it is said here. */
  const [saved, setSaved] = useState('')
  const go = (d: number) => {
    const page = pages[(i + d + pages.length) % pages.length]
    // The side they are working on, or the first one left to do.
    const n = page?.find((j) => j.id === data.mine?.jobId) ?? page?.find((j) => !isFinished(j)) ?? page?.[0]
    if (n) { a.show(); setSaved(''); setFlip(null); pick(n.id) }
  }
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
  const several = sides.length > 1
  /** Sides with something left to do, this one aside. */
  const left = sides.filter((j) => j.id !== job.id && !isFinished(j))
  const toDo = left.filter((j) => { const s = data.stages.get(j.id) ?? []; return !byStages(j, s) || s.some((x) => !isComplete(x)) })
  const finishOrder = async () => { for (const j of sides) if (!isFinished(j)) await punch.finishJob(j.id) }
  /** Their time runs on this job, on the stage shown or on another one. */
  const running = a.working || a.away
  const complete = !!a.stage && isComplete(a.stage)
  const sessionMs = running && data.mine ? timerMs(data.mine, now, schedule) : 0
  const model = names.jobTitle(job)
  const stageName = a.stage ? names.stage(a.stage.stageTemplateId) : ''
  const stageState = (s: JobStage) => (s.status === 'done' && s.byOther ? t('quick.byOtherDone', { name: s.byOther.name || t('quick.someone') }) : t(`stageStatus.${s.status}`))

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
        <div className="min-w-0 flex-1 text-center" aria-live="polite">
          {sending ? (
            <>
              <p className="text-xl font-bold leading-snug tracking-tight">{t('quick.toSendTitle')}</p>
              <p className="text-sm text-muted">{t('quick.toSendCount', { count: pending.length })}</p>
            </>
          ) : (
            <Link to={`/admin/jobs/${job.id}`} className="block">
              <p className={job.orderNumber ? 'font-mono text-xl font-bold tracking-tight' : 'text-base text-muted'}>{job.orderNumber || t('jobs.noOrder')}</p>
              {names.ready && (
                <p className={`break-words text-base font-semibold leading-snug ${job.customerId ? '' : 'text-muted'}`} data-testid="quick-customer">
                  {names.customer(job.customerId) || t('jobs.noCustomer')}
                </p>
              )}
              <p className="truncate text-sm text-muted">{model}</p>
            </Link>
          )}
          {pages.length > 1 && (
            <p aria-hidden className="mt-1 flex justify-center gap-1">
              {pages.map((p, n) => <span key={p[0]!.id} className={`h-1.5 rounded-full ${n === i ? 'w-4 bg-accent' : 'w-1.5 bg-border-strong'}`} />)}
            </p>
          )}
        </div>
        <Button variant="ghost" icon={NextChevronIcon} className="min-h-14 px-2" disabled={pages.length < 2} onClick={() => go(1)} aria-label={t('quick.nextJob')} />
      </div>

      {several && <SideTabs sides={sides} value={job.id} onPick={turn} now={now} />}
      {!sending && (several || !job.orderNumber) && (
        <div className="flex flex-wrap justify-center gap-2">
          <AddOrder key={`order-${job.id}`} job={job} />
          <SplitOrder sides={sides} />
        </div>
      )}

      <div key={flip?.id === job.id ? `flip-${job.id}` : 'still'} data-testid="side" style={flip?.id === job.id ? { '--flip-from': flip.from } as CSSProperties : undefined}
        className={`flex flex-col gap-4 ${flip?.id === job.id ? 'card-flip' : ''}`}>
      {sending ? (
        <ToSendList cards={pending} now={now} onSent={(file, rest) => { setSaved(file); if (rest) pick(rest.id) }} />
      ) : finished && several ? (
        <div className="space-y-4 pt-4 text-center" data-testid="quick-side-done">
          <p className="text-3xl font-bold tracking-tight">{t(`status.${job.status}`)}</p>
          <p>{t('sides.missing', { sides: left.map(sideName).join(', ') })}</p>
          {left.map((j) => <Button key={j.id} big variant="primary" className="w-full" onClick={() => turn(j.id)}>{t('sides.goTo', { side: sideName(j) })}</Button>)}
          <p className="text-sm text-muted">{t('sides.waitAll')}</p>
        </div>
      ) : (<>
      {/* Stage, state and timer. */}
      <div className="text-center">
        {/* ◀ ▶ look at the other stages; at the top, so they stay under the thumb when a name takes two lines. */}
        <div className="flex items-start gap-2">
        {a.stage && <StageArrow icon={PrevIcon} label={t('quick.prevStage')} onClick={a.prev && (() => a.show(a.prev))} />}
        <div className="min-w-0 flex-1" aria-live="polite">
        <p className="eyebrow">{a.whole ? t('quick.wholeJob') : allDone ? t('quick.allDone') : t('quick.stageOf', { n: stageIdx + 1, total: a.stages.length })}</p>
        {a.stage && <p className={`mt-1 font-bold tracking-tight break-words hyphens-auto ${stageName.length > 14 ? 'text-xl' : 'text-3xl max-[359px]:text-2xl'}`} data-testid="quick-stage">{stageName}</p>}
        {complete && <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-muted" data-testid="quick-stage-done"><CheckIcon size={16} aria-hidden />{stageState(a.stage!)}</p>}
        </div>
        {a.stage && <StageArrow icon={NextChevronIcon} label={t('quick.nextStage')} onClick={a.following && (() => a.show(a.following))} />}
        </div>
        <p className={`mt-2 inline-flex items-center gap-2 text-sm font-semibold ${waiting ? 'text-warn' : running ? 'text-ok' : 'text-muted'}`} role="status">
          <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${waiting ? 'bg-accent' : running ? 'bg-ok motion-safe:animate-pulse' : 'border-2 border-steel'}`} />
          {waiting ? t('punch.waiting', { reason: names.reason(waiting.pauseReasonId) })
            : a.away ? t('quick.runningOn', { n: a.currentNo, stage: a.currentName })
            : a.working && data.mine ? t('quick.workingSince', { time: isForgotten(data.mine, now, schedule) ? f.dateTime(data.mine.startAt) : f.time(data.mine.startAt) })
            : t('quick.stopped')}
        </p>
        <p className={`readout mt-3 whitespace-nowrap text-[min(3.75rem,16vw)] leading-none font-bold tabular-nums tracking-tight ${running ? '' : 'text-muted'}`} data-testid="quick-timer"
          aria-label={running ? t('quick.sessionTime', { time: clock(sessionMs) }) : undefined}>
          {clock(running ? sessionMs : today)}
        </p>
        <p className="mt-1 text-sm text-muted">{t('quick.todayOnJob', { hours: formatHours(today, f.locale) })}</p>
        {busyElsewhere && <p className="mt-2 text-sm text-warn">{t('quick.busyElsewhere', { job: (!sides.includes(busyElsewhere) && busyElsewhere.orderNumber) || names.jobTitle(busyElsewhere) })}</p>}
        {complete && <p className="mt-2 text-sm text-warn">{t('quick.reopens')}</p>}
        {a.away && (
          <>
            {!complete && <p className="mt-2 text-sm text-warn">{t('quick.movesHere')}</p>}
            <Button className="mt-2" onClick={() => a.show()}>{t('quick.backTo', { stage: a.currentName })}</Button>
          </>
        )}
      </div>

      {/* Stage track: one segment per stage. */}
      {!a.whole && (
        <ol aria-label={t('punch.stagesOf', { job: names.jobTitle(job) })} className="flex gap-1">
          {a.stages.map((s) => {
            const cls = running && s.id === a.current?.id ? 'bg-ok' : s.id === a.stage?.id ? 'bg-accent'
              : s.status === 'done' && s.byOther ? 'bg-steel/50 bg-[repeating-linear-gradient(45deg,transparent_0_3px,rgb(0_0_0/0.25)_3px_6px)]'
              : isComplete(s) ? 'bg-steel' : 'bg-border'
            const label = `${names.stage(s.stageTemplateId)}: ${stageState(s)}`
            return <li key={s.id} aria-current={s.id === a.stage?.id ? 'step' : undefined} title={label} aria-label={label} className={`h-2.5 flex-1 rounded-full ${cls}`} />
          })}
        </ol>
      )}

      {/* Main buttons, like a player: Someone else did it · In/Out · Finish. */}
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center justify-items-center gap-3">
        <RoundButton label={t('quick.other')} icon={UsersIcon} disabled={a.whole || !a.stage || complete} onClick={a.other} />
        <button type="button" onClick={a.toggle} disabled={allDone}
          aria-label={a.working ? `${t('punch.out')}: ${owner.name}` : `${t('punch.in')}: ${owner.name}`}
          className={`flex h-32 w-32 flex-col items-center justify-center gap-1 rounded-full text-lg font-bold shadow-lg transition active:scale-95 disabled:opacity-40 motion-reduce:transform-none ${a.working ? 'bg-accent text-on-accent' : 'bg-ok text-on-ok'}`}>
          {a.working ? <PauseIcon size={40} aria-hidden /> : <PlayIcon size={40} aria-hidden />}
          <span>{a.working ? t('punch.out') : t('punch.in')}</span>
        </button>
        <RoundButton label={a.whole ? t('timer.finishJob') : t('punch.finishShort')} icon={CheckIcon} disabled={allDone || complete} onClick={a.finish} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Button big variant="primary" icon={CameraIcon} onClick={a.photo}>{t('punch.photo')}</Button>
        <Button big mutates icon={waiting ? PlayIcon : HourglassIcon} onClick={a.wait}>{waiting ? t('quick.endWait') : t('quick.wait')}</Button>
        <Button big mutates icon={UndoIcon} disabled={!undo} onClick={() => { a.show(); void repos.punch.undo() }}>{t('timer.undo')}</Button>
      </div>
      {/* Seldom needed, so small and last (Joker, 1.45): a punch in they forgot. Left open since another day, the morning question sees to it. */}
      {!allDone && !(running && data.mine && isForgotten(data.mine, now, schedule)) && (
        <Button mutates variant="ghost" icon={ClockIcon} className="self-center font-normal text-muted" onClick={a.late}>{t(a.working ? 'lateIn.fixTitle' : 'lateIn.open')}</Button>
      )}
      </>)}
      </div>
      {pages.length > 1 && <p className="text-center text-xs text-muted">{t('quick.swipeHint')}</p>}
      {several && !finished && allDone && (
        <div className="notice flex-col" data-testid="quick-side-ready">
          <p>{toDo.length ? t('sides.missing', { sides: toDo.map(sideName).join(', ') }) : t('sides.ready')}</p>
          {toDo.length ? toDo.map((j) => <Button key={j.id} big variant="primary" className="w-full" onClick={() => turn(j.id)}>{t('sides.goTo', { side: sideName(j) })}</Button>)
            : <Button big mutates variant="go" icon={CheckIcon} className="w-full" onClick={() => void finishOrder()}>{t('sides.finish')}</Button>}
        </div>
      )}
      {!several && !finished && allDone && <p className="notice">{t('quick.allDoneHelp')} <Link to={`/admin/jobs/${job.id}`} className="underline">{t('quick.openJob')}</Link></p>}
      {a.dialogs}
    </section>
  )
}

const NO_JOBS: Job[] = []
/** Another list or order is another file: one already prepared must not go out without the latest. */
const fileKey = (jobs: Job[]) => jobs.map((j) => `${j.id}${j.orderNumber}`).join()

/** Every finished job or order the lead does not have yet, one row each: sent all together in one file, or one by one. */
function ToSendList({ cards, now, onSent }: { cards: Job[][]; now: number; /** `rest`: a job still on the list, to stay on it after sending one alone. */ onSent: (file: string, rest?: Job) => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const jobs = cards.flat()
  const hours = useJobHours(jobs, now)
  const sent = (how: 'shared' | 'downloaded', file: string, rest?: Job) => onSent(how === 'downloaded' ? file : '', rest)
  return (
    <div className="flex flex-col gap-4" data-testid="quick-to-send">
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface-2 shadow-panel">
        {cards.map((c) => {
          const job = c[0]!
          return (
            <li key={job.id} className="space-y-2 px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={job.orderNumber ? 'font-mono text-lg font-bold tracking-tight' : 'text-muted'}>{job.orderNumber || t('jobs.noOrder')}</p>
                  {names.ready && <p className={`break-words font-semibold leading-snug ${job.customerId ? '' : 'text-muted'}`}>{names.customer(job.customerId) || t('jobs.noCustomer')}</p>}
                </div>
                <p className="readout shrink-0 pt-0.5 font-semibold tabular-nums">{formatHours(c.reduce((a, j) => a + (hours.get(j.id) ?? 0), 0), f.locale)}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <ul className="min-w-0">
                  {c.map((j) => <li key={j.id}><Link to={`/admin/jobs/${j.id}`} className="inline-flex min-h-9 items-center break-words text-sm text-muted underline underline-offset-4">{names.jobTitle(j)}</Link></li>)}
                </ul>
                {cards.length > 1 && <SendToLeadButton key={fileKey(c)} small jobs={c} label={t('quick.sendOne')} onSent={(how, file) => sent(how, file, cards.find((x) => x !== c)?.[0])} />}
                <AddOrder job={job} />
              </div>
            </li>
          )
        })}
      </ul>
      <SendToLeadButton key={fileKey(jobs)} big jobs={jobs}
        label={cards.length > 1 ? t('quick.sendAll', { count: cards.length }) : undefined} onSent={sent} />
      <p className="text-center text-sm text-muted">{t('quick.sentLeaves', { count: cards.length })}</p>
    </div>
  )
}

/** ◀ or ▶ beside the stage; off at the first and the last one. */
function StageArrow({ label, icon: Icon, onClick }: { label: string; icon: typeof CheckIcon; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} aria-label={label}
      className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-border bg-surface-2 shadow-panel active:scale-95 disabled:opacity-30 motion-reduce:transform-none">
      <Icon size={26} aria-hidden />
    </button>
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
  // With several kinds of piece on the order, the number alone does not say which one this is.
  const several = orderCards(data.jobs).some((c) => c.length > 1 && c.some((j) => j.id === job.id))
  const where = [job.orderNumber || names.jobTitle(job), several && job.orderNumber ? names.jobType(job.jobTypeId) : '', a.stage ? names.stage(a.stage.stageTemplateId) : a.whole ? t('quick.wholeJob') : t('quick.allDone')].filter(Boolean).join(' · ')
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
