import { PunchRing } from '../../ui/Moving'
import { StageDial } from './StageDial'
import { SyncButton } from '../sync/SyncButton'
import { AddOrder } from '../jobs/OrderNumber'
import { SplitOrder } from '../jobs/SplitOrder'
import { SideTabs, useJobHours, useSideName } from '../jobs/OrderSides'
import { orderCards } from '../../domain/orderCards'
import { useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import { isComplete } from '../../data/punchService'
import { isFinished, useToSend } from '../../data/sendState'
import type { Job, JobStage, Person } from '../../domain/types'
import { formatHours } from '../../domain/time'
import { isForgotten } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow, useWakeLock } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useDevice } from '../../ui/useDevice'
import { ActionMenu, MenuItem } from '../../ui/ActionMenu'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import {
  BackIcon, CameraIcon, CheckCircleIcon, CheckIcon, ClockIcon, HourglassIcon, ImageIcon, JobsIcon, NextChevronIcon, PauseIcon, PencilIcon, PlayIcon, PlusIcon, PrevIcon, QrIcon, SearchIcon, UndoIcon,
  UsersIcon,
} from '../../ui/icons'
import { punch } from '../punch/guard'
import { PhotoGallery } from '../photos/PhotoGallery'
import { PassJobDialog } from '../handoff/HandoffDialogs'
import { FinishJobDialog } from '../jobs/FinishJobDialog'
import { SessionDialog } from '../jobs/SessionDialog'
import { SendToLeadButton } from '../jobs/ShareJob'
import { JobSearch } from './JobSearch'
import { LunchToday } from './LunchToday'
import { useActions, useTodayOnJob } from './useActions'
import { byStages, selectControlJob, useControlData, useSelectedJob, type ControlData } from './useControl'

/**
 * Quick control for technicians (1.40): a full screen like a media player for the open jobs.
 * Swipe or ◀ ▶ to change job, like pages (2/3, 1.42): the open ones and then one page with the finished ones not sent to the lead yet; one big button punches in and out; Finish, "Someone else did it",
 * One page per work order (1.43): with several kinds of piece, each is a side of the card with its own stages and timer.
 * photo, waiting and undo at hand. ◀ ▶ beside the stage (1.46) look at the others without moving any time. Since 1.52 it is where a job touched in
 * "My time" opens; what is seldom used is in ⋯.
 */
export function QuickControlPage() {
  const { t } = useTranslation()
  const { owner } = useDevice()
  const data = useControlData(owner?.id)
  const toSend = useToSend(true)
  // Open ones first; a job just finished can be in both lists for a moment.
  const all = data ? [...data.jobs, ...toSend.filter((j) => !data.jobs.some((o) => o.id === j.id))] : []
  const [job, pick] = useSelectedJob(data && { jobs: all, mine: data.mine }, true)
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
    setSlide(null)
    setFlip({ id, from: at(id) > at(job?.id) ? '90deg' : '-90deg' })
    pick(id)
  }
  /** ◀ ▶ or a swipe: the next job comes in from the side it was called from. */
  const [slide, setSlide] = useState<{ id: string; to: 'next' | 'prev' } | null>(null)
  /** Name of the file saved when there was no share sheet: its page is gone, so it is said here. */
  const [saved, setSaved] = useState('')
  const [finishId, setFinishId] = useState<string | null>(null)
  const [pass, setPass] = useState<Job[] | null>(null)
  const [manual, setManual] = useState(false)
  const [searching, setSearching] = useState(false)
  const go = (d: number) => {
    const page = pages[(i + d + pages.length) % pages.length]
    const n = page && sideOf(page)
    if (n) { a.show(); setSaved(''); setFlip(null); setSlide({ id: n.id, to: d > 0 ? 'next' : 'prev' }); pick(n.id) }
  }
  /** The side they are working on, or the first one left to do. */
  const sideOf = (page: Job[]) => page.find((j) => j.id === data.mine?.jobId) ?? page.find((j) => !isFinished(j)) ?? page[0]
  const found = (card: Job[], side = sideOf(card)) => {
    setSearching(false)
    if (side) { a.show(); setSaved(''); setFlip(null); setSlide(null); pick(side.id) }
  }
  const savedNote = saved && <p role="status" className="notice text-sm" data-testid="share-downloaded">{t('jobShare.downloaded', { name: saved })}</p>
  const cards = [...pages.slice(0, pending.length ? -1 : undefined), ...pending]
  const waiting = job ? data.waiting.get(job.id) : undefined
  const busyElsewhere = data.mine && data.mine.jobId !== job?.id ? data.jobs.find((j) => j.id === data.mine!.jobId) : undefined

  const finished = !!job && isFinished(job)
  const allDone = !!job && !a.whole && !a.stage

  const header = (
    <div className="flex items-center gap-1 min-[360px]:gap-2">
      <Button variant="ghost" icon={BackIcon} className="px-2" onClick={() => nav('/work')} aria-label={t('common.back')} />
      <p className="mr-auto min-w-0 text-sm font-semibold leading-tight text-muted">
        <span className="block truncate">{owner.name}</span>{' '}
        <span className="block truncate max-[389px]:hidden">{t('quick.title')}</span>
      </p>
      {cards.length > 1 && <Button variant="ghost" icon={SearchIcon} className="px-2" onClick={() => setSearching(true)} aria-label={t('quick.search')} />}
      {job && (
        <p role="img" data-testid="quick-count" aria-label={t('quick.jobOf', { n: i + 1, total: pages.length })}
          className="rounded-full border border-border bg-surface-2 px-4 py-1.5 max-[359px]:px-2.5 font-mono text-xl font-bold shadow-panel">{i + 1}/{pages.length}</p>
      )}
      {job && !sending && (
        <ActionMenu title={[names.customer(job.customerId), job.orderNumber].filter(Boolean).join(' · ') || names.jobTitle(job)}>
          <MenuItem icon={PencilIcon} onClick={() => setManual(true)}>{t('punch.manual')}</MenuItem>
          {!finished && <MenuItem icon={QrIcon} onClick={() => setPass(sides.filter((j) => !isFinished(j)))}>{t('handoff.pass')}</MenuItem>}
          <MenuItem icon={JobsIcon} onClick={() => nav(`/admin/jobs/${job.id}`)}>{t('quick.openJob')}</MenuItem>
          {!finished && !a.whole && <MenuItem icon={CheckCircleIcon} onClick={() => setFinishId(job.id)}>{t('timer.finishJob')}</MenuItem>}
        </ActionMenu>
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
        <LunchToday ownerId={owner.id} now={now} />
        <SyncButton />
      </section>
    )
  }
  const slid = slide?.id === job.id ? `slide-${slide.to}` : ''
  const stageIdx = a.stage ? a.stages.indexOf(a.stage) : -1
  const several = sides.length > 1
  /** Sides with something left to do, this one aside. */
  const left = sides.filter((j) => j.id !== job.id && !isFinished(j))
  const toDo = left.filter((j) => { const s = data.stages.get(j.id) ?? []; return !byStages(j, s) || s.some((x) => !isComplete(x)) })
  const finishOrder = async () => { for (const j of sides) if (!isFinished(j)) await punch.finishJob(j.id) }
  /** Their time runs on this job, on the stage shown or on another one. */
  const running = a.working || a.away
  const complete = !!a.stage && isComplete(a.stage)
  const model = names.jobTitle(job)
  const stageName = a.stage ? names.stage(a.stage.stageTemplateId) : ''
  const stageState = (s: JobStage) => (s.status === 'done' && s.byOther ? t('quick.byOtherDone', { name: s.byOther.name || t('quick.someone') }) : t(`stageStatus.${s.status}`))

  return (
    <section aria-label={t('quick.title')} className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-md flex-col gap-4 p-4 pb-8"
      onTouchStart={(e) => { const p = e.touches[0]; touch.current = p && e.touches.length === 1 && !(e.target as Element).closest('dialog') ? { x: p.clientX, y: p.clientY } : null }}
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
      {(sending || (finished && several)) && <SyncButton />}

      {/* Which job: ◀ ▶ (or swipe) through them. */}
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-surface-2 p-2 shadow-panel">
        <Button variant="ghost" icon={PrevIcon} className="min-h-14 px-2" disabled={pages.length < 2} onClick={() => go(-1)} aria-label={t('quick.prevJob')} />
        <div className="min-w-0 flex-1 text-center" aria-live="polite">
          <div key={slid ? job.id : 'still'} className={slid}>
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
          </div>
          {pages.length > 1 && (
            <p aria-hidden className="mt-1 flex justify-center gap-1">
              {pages.map((p, n) => <span key={p[0]!.id} className={`h-1.5 rounded-full transition-all duration-300 ${n === i ? 'w-4 bg-accent' : 'w-1.5 bg-border-strong'}`} />)}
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

      <div key={flip?.id === job.id ? `flip-${job.id}` : slid ? `slide-${job.id}` : 'still'} data-testid="side" style={flip?.id === job.id ? { '--flip-from': flip.from } as CSSProperties : undefined}
        className={`flex flex-col gap-4 ${flip?.id === job.id ? 'card-flip' : slid}`}>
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
        {a.stage && <p key={a.stage.id} className={`swap-in mt-1 font-bold tracking-tight break-words hyphens-auto ${stageName.length > 14 ? 'text-xl' : 'text-3xl max-[359px]:text-2xl'}`} data-testid="quick-stage">{stageName}</p>}
        {complete && <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-muted" data-testid="quick-stage-done"><CheckIcon size={16} aria-hidden />{stageState(a.stage!)}</p>}
        </div>
        {a.stage && <StageArrow icon={NextChevronIcon} label={t('quick.nextStage')} onClick={a.following && (() => a.show(a.following))} />}
        </div>
        <p className={`mt-2 inline-flex items-center gap-2 text-sm font-semibold ${waiting ? 'text-warn' : running ? 'text-ok' : 'text-muted'}`} role="status">
          <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${waiting ? 'bg-accent' : running ? 'bg-ok motion-safe:animate-pulse' : 'border-2 border-steel'}`} />
          {waiting ? t('punch.waiting', { reason: names.reason(waiting.pauseReasonId) })
            : a.away ? t('quick.runningOn', { n: a.currentNo, stage: a.currentName })
            : a.working && data.mine ? t('quick.workingSince', { time: isForgotten(data.mine, now, schedule) ? f.dateTime(data.mine.startAt) : f.time(data.mine.startAt) })
            : a.started ? t('quick.stopped') : t('sides.notStarted')}
          {running && data.mine?.overtime && <span className="chip chip-warn">{t('punch.overtimeTag')}</span>}
        </p>
        <div className="relative mt-2 [--dial:min(16.5rem,max(12rem,31dvh))]">
          <StageDial on={running} seconds={running && data.mine ? Math.floor((now - data.mine.startAt) / 1000) : 0} label={t('punch.stagesOf', { job: names.jobTitle(job) })} stages={a.whole ? [] : a.stages.map((s) => ({
            key: s.id, label: `${names.stage(s.stageTemplateId)}: ${stageState(s)}`,
            state: s.id === a.stage?.id ? (a.away ? 'seen' : 'now') : running && s.id === a.current?.id ? 'now' : isComplete(s) ? (s.byOther ? 'other' : 'done') : 'next',
          }))}>
            <p className={`dial-time ${running ? '' : 'text-muted'}`} data-testid="quick-timer">{formatHours(today, f.locale)}</p>
            <p className="max-w-[9.5rem] text-balance text-sm leading-tight text-muted">{t('quick.todayOnJob')}</p>
          </StageDial>
          <SyncButton inDial />
        </div>
        {busyElsewhere && <p className="mt-2 text-sm text-warn">{t('quick.busyElsewhere', { job: (!sides.includes(busyElsewhere) && busyElsewhere.orderNumber) || names.jobTitle(busyElsewhere) })}</p>}
        {complete && <p className="mt-2 text-sm text-warn">{t('quick.reopens')}</p>}
        {a.away && (
          <>
            {!complete && <p className="mt-2 text-sm text-warn">{t('quick.movesHere')}</p>}
            <Button className="mt-2" onClick={() => a.show()}>{t('quick.backTo', { stage: a.currentName })}</Button>
          </>
        )}
      </div>

      {/* Main buttons, up in the opening of the dial so In/Out stays in sight on small phones, unless there is a note under it. Like a player: Someone else did it · In/Out · Finish. */}
      <div className={`${busyElsewhere || complete || a.away ? 'mt-2' : '-mt-6'} grid grid-cols-[1fr_auto_1fr] items-center justify-items-center gap-3`}>
        <RoundButton label={t('quick.other')} icon={UsersIcon} disabled={a.whole || !a.stage || complete} onClick={a.other} />
        <button type="button" onClick={a.toggle} disabled={allDone}
          aria-label={a.working ? `${t('punch.out')}: ${owner.name}` : `${t('punch.in')}: ${owner.name}`}
          className={`relative flex h-32 w-32 flex-col items-center justify-center gap-1 rounded-full text-lg font-bold shadow-lg transition duration-200 active:scale-90 disabled:opacity-40 motion-reduce:transform-none ${a.working ? 'bg-accent text-on-accent' : 'bg-ok text-on-ok'}`}>
          <PunchRing on={a.working} />
          {a.working ? <PauseIcon size={40} aria-hidden className="pop" /> : <PlayIcon size={40} aria-hidden className="pop" />}
          <span>{a.working ? t('punch.out') : t('punch.in')}</span>
        </button>
        <RoundButton label={a.whole ? t('timer.finishJob') : t('punch.finishShort')} icon={CheckIcon} disabled={allDone || complete} onClick={a.finish} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Button big icon={CameraIcon} onClick={a.photo}>{t('punch.photo')}</Button>
        <Button big icon={waiting ? PlayIcon : HourglassIcon} onClick={a.wait}>{waiting ? t('quick.endWait') : t('quick.wait')}</Button>
        <Button big icon={UndoIcon} disabled={!undo} onClick={() => { a.show(); void repos.punch.undo() }}>{t('timer.undo')}</Button>
      </div>
      <JobPhotos key={job.id} jobId={job.id} />
      {/* Seldom needed, so small and last (Joker, 1.45): a punch in they forgot. Left open since another day, the morning question sees to it. */}
      {!allDone && !(running && data.mine && isForgotten(data.mine, now, schedule)) && (
        <Button variant="ghost" icon={ClockIcon} className="self-center font-normal text-muted" onClick={a.late}>{t(a.working ? 'lateIn.fixTitle' : 'lateIn.open')}</Button>
      )}
      </>)}
      </div>
      <LunchToday ownerId={owner.id} now={now} />
      {pages.length > 1 && <p className="text-center text-xs text-muted">{t('quick.swipeHint')}</p>}
      {several && !finished && allDone && (
        <div className="notice flex-col" data-testid="quick-side-ready">
          <p>{toDo.length ? t('sides.missing', { sides: toDo.map(sideName).join(', ') }) : t('sides.ready')}</p>
          {toDo.length ? toDo.map((j) => <Button key={j.id} big variant="primary" className="w-full" onClick={() => turn(j.id)}>{t('sides.goTo', { side: sideName(j) })}</Button>)
            : <Button big variant="go" icon={CheckIcon} className="w-full" onClick={() => void finishOrder()}>{t('sides.finish')}</Button>}
        </div>
      )}
      {!several && !finished && allDone && (
        <div className="notice flex-col">
          <p>{t('quick.allDoneHelp')}</p>
          <Button big variant="go" icon={CheckCircleIcon} className="w-full" onClick={() => setFinishId(job.id)}>{t('timer.finishJob')}</Button>
        </div>
      )}
      {a.dialogs}
      {searching && <JobSearch cards={cards} workingOn={data.mine?.jobId} onPick={found} onClose={() => setSearching(false)} />}
      <FinishJobDialog jobId={finishId} onClose={() => setFinishId(null)} />
      <PassJobDialog jobs={pass} from={owner.name} onClose={() => setPass(null)} />
      <SessionDialog open={manual} jobId={job.id} onClose={() => setManual(false)} />
    </section>
  )
}

const NO_JOBS: Job[] = []
/** The photos already taken of this job, to see them, mark them up or crop them later. Nothing while there are none. */
function JobPhotos({ jobId }: { jobId: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const n = useLiveQuery(async () => (await db.photos.where('jobId').equals(jobId).toArray()).filter((p) => !p.deletedAt && !p.measureId).length, [jobId])
  if (!n && !open) return null
  return (
    <>
      <Button variant="ghost" icon={ImageIcon} className="self-center font-normal text-muted" onClick={() => setOpen(true)}>{t('photos.viewAll', { n })}</Button>
      <Modal open={open} wide title={t('photos.title')} onClose={() => setOpen(false)} footer={<Button variant="primary" onClick={() => setOpen(false)}>{t('common.close')}</Button>}>
        <PhotoGallery bare links={{ jobId }} title={t('photos.jobGallery')} />
      </Modal>
    </>
  )
}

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
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="flex w-full max-w-[6.5rem] flex-col items-center gap-1.5 text-center text-sm font-medium transition-transform active:scale-90 disabled:opacity-40 motion-reduce:transform-none">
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
  const f = useFormat()
  const now = useNow(1000)
  const a = useActions(owner, data, job)
  const today = useTodayOnJob(data, job.id, now)
  const total = a.stages.length
  const done = a.stages.filter(isComplete).length
  const allDone = !a.whole && !a.stage
  // With several kinds of piece on the order, the number alone does not say which one this is.
  const several = orderCards(data.jobs).some((c) => c.length > 1 && c.some((j) => j.id === job.id))
  const which = [job.orderNumber || names.customer(job.customerId) || names.jobTitle(job), several && job.orderNumber ? names.jobType(job.jobTypeId) : ''].filter(Boolean).join(' · ')
  const stage = a.stage ? names.stage(a.stage.stageTemplateId) : a.whole ? t('quick.wholeJob') : t('quick.allDone')
  const where = `${which} · ${stage}`
  return (
    <div className="mini-in fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface-2/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgb(0_0_0/0.25)] backdrop-blur" data-testid="mini-control">
      {total > 0 && <div aria-hidden className="h-0.5 bg-border"><div className="h-full bg-accent transition-[width] duration-500" style={{ width: `${(done / total) * 100}%` }} /></div>}
      <div className="mx-auto flex max-w-5xl items-center gap-1 px-2 py-1.5">
        <button type="button" onClick={() => { selectControlJob(job.id); nav('/work/control') }} className="flex min-h-12 min-w-0 flex-1 flex-col items-start rounded-lg px-2 text-left hover:bg-surface-3"
          aria-label={`${t('quick.open')}: ${where}`}>
          <span className="w-full truncate text-sm font-semibold">{which}</span>
          <span className={`w-full truncate text-xs font-semibold tabular-nums ${a.working ? 'text-ok' : 'text-muted'}`}>
            {a.working || a.started ? [!a.working && t('quick.stopped'), t('myTime.hoursToday', { hours: formatHours(today, f.locale) })].filter(Boolean).join(' · ') : t('sides.notStarted')}
            <span className="font-normal text-muted"> · {stage}</span>
          </span>
        </button>
        <Button variant="ghost" icon={CameraIcon} className="min-h-12 px-3" onClick={a.photo} aria-label={`${t('punch.photo')} · ${t('quick.title')}`} />
        <button type="button" onClick={a.toggle} disabled={allDone} aria-label={`${a.working ? t('punch.out') : t('punch.in')} · ${t('quick.title')}`}
          className={`relative grid h-12 w-12 place-items-center rounded-full transition duration-200 active:scale-90 motion-reduce:transform-none disabled:opacity-40 ${a.working ? 'bg-accent text-on-accent' : 'bg-ok text-on-ok'}`}>
          <PunchRing on={a.working} />
          {a.working ? <PauseIcon size={22} aria-hidden className="pop" /> : <PlayIcon size={22} aria-hidden className="pop" />}
        </button>
        <Button variant="ghost" icon={CheckIcon} className="min-h-12 px-3" disabled={allDone} onClick={a.finish}
          aria-label={`${a.whole ? t('timer.finishJob') : t('punch.finishShort')} · ${t('quick.title')}`} />
      </div>
      {a.dialogs}
    </div>
  )
}
