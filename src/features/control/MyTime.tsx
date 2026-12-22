import { useState, type ComponentType, type ReactNode, type SVGProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { repos } from '../../data/repositories'
import { isComplete } from '../../data/punchService'
import { isFinished, useToSend } from '../../data/sendState'
import type { Job, Person } from '../../domain/types'
import { cardKey, orderCards } from '../../domain/orderCards'
import { formatHours } from '../../domain/time'
import { shiftDayStart } from '../../domain/schedule'
import { effectiveMs, isForgotten, timerMs } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow, useWakeLock } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useDevice } from '../../ui/useDevice'
import { Button, buttonBase, buttonSize, buttonVariants } from '../../ui/Button'
import { GuideLink } from '../../ui/GuideLink'
import { Modal } from '../../ui/Modal'
import {
  CameraIcon, CheckCircleIcon, CheckIcon, ClockIcon, HourglassIcon, JobsIcon, MoreIcon, NextChevronIcon, PauseIcon, PencilIcon, PlayIcon, PlusIcon, QrIcon,
  TimerIcon, UndoIcon, UsersIcon,
} from '../../ui/icons'
import { TechName } from '../device/DeviceSetup'
import { PassJobDialog } from '../handoff/HandoffDialogs'
import { FinishJobDialog } from '../jobs/FinishJobDialog'
import { AddOrder } from '../jobs/OrderNumber'
import { SideTabs, useSideName } from '../jobs/OrderSides'
import { SessionDialog } from '../jobs/SessionDialog'
import { SendToLeadButton } from '../jobs/ShareJob'
import { BackupNotice } from '../settings/BackupNotice'
import { punch } from '../punch/guard'
import { clock, useActions } from './useActions'
import { byStages, currentStage, selectControlJob, useControlData, useSelectedJob, type ControlData } from './useControl'

/**
 * "My time" on a technician's phone, on one screen (1.50, Joker): the job they are on, big, with In/Out, Finish and
 * Photo; under it the other open jobs, each one tap from punching in. What is seldom used is in ⋯, and every stage is
 * on the job's page.
 */
export function MyTime() {
  const { t } = useTranslation()
  const { owner } = useDevice()
  const data = useControlData(owner?.id)
  const toSend = useToSend(true)
  useWakeLock(useSettings((s) => s.settings.wakeLock))
  const [picked] = useSelectedJob(data)
  if (owner === undefined || data === undefined) return null
  return (
    <section aria-label={t('nav.myTime')} className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4">
      <h1 className="sr-only">{t('nav.myTime')}</h1>
      {!owner || !data ? (
        <div className="card space-y-3">
          <p className="font-semibold">{t('device.whoAreYou')}</p>
          <p className="text-sm text-muted">{t('device.pickYourself')}</p>
          <TechName onSaved={() => undefined} />
        </div>
      ) : <Screen owner={owner} data={data} toSend={toSend} picked={picked} />}
    </section>
  )
}

function Screen({ owner, data, toSend, picked }: { owner: Person; data: ControlData; toSend: Job[]; picked?: Job }) {
  const { t } = useTranslation()
  const names = useNames()
  /** Name of the file saved when there was no share sheet: its card is gone, so it is said here. */
  const [saved, setSaved] = useState('')
  const [manual, setManual] = useState(false)
  /** An order just received by QR while working on another job. */
  const received = (useLocation().state as { received?: string } | null)?.received
  const undo = useLiveQuery(() => repos.punch.lastUndoable(), [data])

  // One card per order (1.43): a finished side waits on its card until the rest of the order is done.
  const openKeys = new Set(data.jobs.map(cardKey))
  const closed = toSend.filter((j) => !data.jobs.some((o) => o.id === j.id))
  const cards = orderCards([...data.jobs, ...closed.filter((j) => openKeys.has(cardKey(j)))])
  const sendCards = orderCards(closed.filter((j) => !openKeys.has(cardKey(j))))
  const base = data.jobs.find((j) => j.id === data.mine?.jobId) ?? picked
  const current = base && cards.find((c) => c.some((j) => j.id === base.id))
  const others = cards.filter((c) => c !== current)
  const doUndo = () => void repos.punch.undo()

  return (
    <>
      {base && current ? (
        <Current key={cardKey(base)} owner={owner} data={data} sides={current} base={base} onManual={() => setManual(true)} onUndo={undo ? doUndo : undefined} />
      ) : (
        <div className="card space-y-2">
          <p className="text-lg font-semibold">{t('device.hello', { name: owner.name })}</p>
          <p className="text-muted">{t('myTime.empty')}</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3 text-sm text-muted">{t('guide.firstTime')} <GuideLink /></p>
        </div>
      )}
      {saved && <p role="status" className="notice text-sm" data-testid="share-downloaded">{t('jobShare.downloaded', { name: saved })}</p>}
      {received && <p role="status" className="notice text-sm">{t('handoff.added', { order: received })}</p>}

      {sendCards.length > 0 && (
        <section aria-labelledby="send-h" className="space-y-2">
          <h2 id="send-h" className="text-lg font-semibold">{t('quick.toSendTitle')}</h2>
          <ul className="divide-y divide-border rounded-xl border border-accent/70 bg-surface-2 shadow-panel">
            {sendCards.map((c) => (
              <li key={c[0]!.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" data-testid="to-send">
                <Link to={`/admin/jobs/${c[0]!.id}`} className="min-w-0 flex-1"><JobName sides={c} /></Link>
                <SendToLeadButton jobs={c} small={sendCards.length > 1} onSent={(how, file) => setSaved(how === 'downloaded' ? file : '')} />
              </li>
            ))}
          </ul>
          {sendCards.length > 1 && <SendToLeadButton big jobs={sendCards.flat()} label={t('jobShare.sendAll', { count: sendCards.length })} onSent={(how, file) => setSaved(how === 'downloaded' ? file : '')} />}
        </section>
      )}

      <section aria-labelledby="others-h" className="space-y-2">
        <div className="flex items-center gap-2">
          <h2 id="others-h" className="mr-auto text-lg font-semibold">{current ? t('myTime.others') : t('timer.openJobs')}</h2>
          <Link to="/work/new" aria-label={t('jobs.new')} className={`${buttonBase} ${buttonSize()} ${buttonVariants.secondary}`}><PlusIcon size={18} />{t('myTime.new')}</Link>
        </div>
        {others.length > 0 ? (
          <ul className="divide-y divide-border rounded-xl border border-border bg-surface-2 shadow-panel" data-testid="other-jobs">
            {others.map((c) => <OtherJob key={cardKey(c[0]!)} owner={owner} data={data} sides={c} />)}
          </ul>
        ) : <p className="text-sm text-muted">{current ? t('myTime.noOthers') : t('timer.noOpenJobs')}</p>}
      </section>

      {!current && undo && <Button mutates variant="ghost" icon={UndoIcon} className="self-center" onClick={doUndo}>{t('timer.undo')}</Button>}
      {names.ready && <BackupNotice line hasData={data.jobs.length > 0} />}
      <SessionDialog open={manual} onClose={() => setManual(false)} />
    </>
  )
}

/** Customer first, then the order, then the pieces: the same models show up in many jobs, those two tell them apart. */
function JobName({ sides, big }: { sides: Job[]; big?: boolean }) {
  const { t } = useTranslation()
  const names = useNames()
  const side = useSideName(sides)
  const job = sides[0]!
  if (!names.ready) return null
  return (
    <>
      <span className={`block break-words font-bold leading-snug ${big ? 'text-2xl tracking-tight' : ''} ${job.customerId ? '' : 'text-muted'}`} data-testid={big ? 'my-customer' : undefined}>{names.customer(job.customerId) || t('jobs.noCustomer')}</span>
      <span className={`block ${job.orderNumber ? `font-mono ${big ? 'text-lg font-semibold' : 'text-sm'}` : 'text-sm text-muted'}`}>{job.orderNumber || t('jobs.noOrder')}</span>
      <span className="block break-words text-sm text-muted">{sides.length > 1 ? sides.map(side).join(' · ') : names.jobTitle(job)}</span>
    </>
  )
}

/** An open job that is not the one on screen: touch it to open it, or the green button to start on it. */
function OtherJob({ owner, data, sides }: { owner: Person; data: ControlData; sides: Job[] }) {
  const { t } = useTranslation()
  const names = useNames()
  const stagesOf = (j: Job) => data.stages.get(j.id) ?? []
  const open = sides.filter((j) => !isFinished(j))
  const ready = open.filter((j) => !byStages(j, stagesOf(j)) || stagesOf(j).some((s) => !isComplete(s)))
  // The kind of piece already started goes on; the others are one touch away on the card.
  const job = ready.find((j) => data.last.has(j.id)) ?? ready[0]
  const stage = job && currentStage(job, stagesOf(job), undefined, data.last.get(job.id))
  const waiting = sides.map((j) => data.waiting.get(j.id)).find(Boolean)
  const what = [names.customer(sides[0]!.customerId), sides[0]!.orderNumber].filter(Boolean).join(' ') || names.jobTitle(sides[0]!)
  const readOnly = useSettings((s) => s.settings.presentationMode)
  return (
    <li className="flex items-center gap-3 pr-4">
      <Link to={`/admin/jobs/${(job ?? open[0] ?? sides[0]!).id}`} className="min-w-0 flex-1 py-3 pl-4">
        <JobName sides={sides} />
        {waiting && <span className="mt-1 flex items-center gap-1.5 text-sm font-medium text-warn"><HourglassIcon size={16} className="shrink-0" />{t('punch.waiting', { reason: names.reason(waiting.pauseReasonId) })}</span>}
        {!job && <span className="mt-1 block text-sm font-medium text-warn">{t('quick.allDone')}</span>}
      </Link>
      {job ? (
        <button type="button" disabled={readOnly} onClick={() => void punch.in([owner.id], job.id, stage ? { stageId: stage.id } : {})}
          aria-label={`${t('punch.in')}: ${what}`} title={t('punch.in')}
          className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-ok text-on-ok transition active:scale-95 disabled:opacity-40 motion-reduce:transform-none">
          <PlayIcon size={24} />
        </button>
      ) : <NextChevronIcon className="shrink-0 text-muted" />}
    </li>
  )
}

/** The job they are on, or the last one they were on when they are out. */
function Current({ owner, data, sides, base, onManual, onUndo }: { owner: Person; data: ControlData; sides: Job[]; base: Job; onManual: () => void; onUndo?: () => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const nav = useNavigate()
  const now = useNow(1000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const mineJob = data.mine?.jobId ?? ''
  /** Another kind of piece of the order, looked at until the next punch. */
  const [side, setSide] = useState<{ id: string; mine: string } | null>(null)
  const job = (side?.mine === mineJob && sides.find((j) => j.id === side.id)) || base
  const a = useActions(owner, data, job)
  const [menu, setMenu] = useState(false)
  const [finish, setFinish] = useState(false)
  const [pass, setPass] = useState<Job[] | null>(null)
  const sideName = useSideName(sides)

  const from = shiftDayStart(now, schedule)
  const ms = (jobId?: string) => data.today.filter((e) => !jobId || e.jobId === jobId).reduce((sum, e) => sum + effectiveMs({ ...e, startAt: Math.max(e.startAt, from) }, now, schedule), 0)
  const waiting = data.waiting.get(job.id)
  const elsewhere = data.mine && data.mine.jobId !== job.id ? data.jobs.find((j) => j.id === data.mine!.jobId) : undefined
  const finished = isFinished(job)
  const allDone = !a.whole && !a.stage
  const started = data.today.some((e) => e.jobId === job.id) || data.last.has(job.id) || job.status !== 'received'
  const n = a.stage ? a.stages.indexOf(a.stage) + 1 : a.stages.length
  const left = sides.filter((j) => j.id !== job.id && !isFinished(j))
  const pick = (id: string) => { selectControlJob(id); setSide({ id, mine: mineJob }) }
  const toControl = () => { selectControlJob(job.id); nav('/work/control') }

  return (
    <article data-testid="my-job" className={`flex flex-col gap-4 rounded-xl border bg-surface-2 p-4 shadow-panel ${waiting ? 'border-accent/70' : a.working ? 'border-ok/60' : 'border-border'}`}>
      <div>
        <div className="-mt-1 flex items-center gap-2">
          <p role="status" className={`flex min-w-0 flex-1 flex-wrap items-center gap-2 font-semibold ${waiting ? 'text-warn' : a.working ? 'text-ok' : 'text-muted'}`}>
            <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${waiting ? 'bg-accent' : a.working ? 'bg-ok motion-safe:animate-pulse' : 'border-2 border-steel'}`} />
            {waiting ? t('punch.waiting', { reason: names.reason(waiting.pauseReasonId) })
              : a.working && data.mine ? t('quick.workingSince', { time: isForgotten(data.mine, now, schedule) ? f.dateTime(data.mine.startAt) : f.time(data.mine.startAt) })
              : finished ? t(`status.${job.status}`) : started ? t('quick.stopped') : t('sides.notStarted')}
            {a.working && data.mine?.overtime && <span className="chip chip-warn">{t('punch.overtimeTag')}</span>}
          </p>
          <Button variant="ghost" icon={MoreIcon} className="-mr-2 px-3" onClick={() => setMenu(true)} aria-label={t('myTime.more')} title={t('myTime.more')} />
        </div>
        <Link to="/work/control" onClick={() => selectControlJob(job.id)} className="block" title={t('quick.open')}>
          <JobName sides={[job]} big />
        </Link>
        {!job.orderNumber && <AddOrder key={job.id} job={job} className="mt-2" />}
      </div>

      {sides.length > 1 && <SideTabs sides={sides} value={job.id} onPick={pick} now={now} />}

      {finished ? (
        <div className="space-y-2">
          <p>{t('sides.missing', { sides: left.map(sideName).join(', ') })}</p>
          {left.map((j) => <Button key={j.id} big variant="primary" className="w-full" onClick={() => pick(j.id)}>{t('sides.goTo', { side: sideName(j) })}</Button>)}
          <p className="text-sm text-muted">{t('sides.waitAll')}</p>
        </div>
      ) : (<>
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 break-words text-xl font-bold" data-testid="my-stage">{a.whole ? t('quick.wholeJob') : a.stage ? names.stage(a.stage.stageTemplateId) : t('quick.allDone')}</p>
            {a.stage && <p className="shrink-0 text-sm text-muted">{t('quick.stageOf', { n, total: a.stages.length })}</p>}
          </div>
          {!a.whole && <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-ok" style={{ width: `${(n / Math.max(1, a.stages.length)) * 100}%` }} /></div>}
        </div>
        <div className="text-center">
          <p className={`readout whitespace-nowrap text-[min(3.75rem,15vw)] leading-none font-bold ${a.working ? '' : 'text-muted'}`} data-testid="my-timer">
            {clock(a.working && data.mine ? timerMs(data.mine, now, schedule) : ms(job.id))}
          </p>
          <p className="mt-1.5 text-sm text-muted">{t('myTime.today', { hours: formatHours(ms(), f.locale) })}</p>
          {elsewhere && <p className="mt-1 text-sm text-warn">{t('quick.busyElsewhere', { job: names.jobTitle(elsewhere) })}</p>}
        </div>
        {allDone ? (
          <Button big mutates variant="go" icon={CheckCircleIcon} className="w-full" onClick={() => setFinish(true)}>{t('timer.finishJob')}</Button>
        ) : (
          <div className="grid grid-cols-[2fr_1fr_1fr] gap-2">
            <button type="button" onClick={a.toggle} aria-label={`${a.working ? t('punch.out') : t('punch.in')}: ${owner.name}`}
              className={`flex min-h-16 items-center justify-center gap-2 rounded-xl text-xl font-bold transition active:scale-[0.985] motion-reduce:transform-none ${a.working ? 'bg-accent text-on-accent' : 'bg-ok text-on-ok'}`}>
              {a.working ? <PauseIcon size={24} /> : <PlayIcon size={24} />}{a.working ? t('punch.out') : t('punch.in')}
            </button>
            <Tile icon={CheckIcon} mutates onClick={a.finish}>{t('punch.finishShort')}</Tile>
            <Tile icon={CameraIcon} mutates onClick={a.photo}>{t('punch.photo')}</Tile>
          </div>
        )}
        {waiting && <Button mutates icon={PlayIcon} className="w-full" onClick={a.wait}>{t('quick.endWait')}</Button>}
      </>)}

      {a.dialogs}
      <Modal sheet open={menu} title={[names.customer(job.customerId), job.orderNumber].filter(Boolean).join(' · ') || names.jobTitle(job)} onClose={() => setMenu(false)}
        footer={<Button big className="w-full" onClick={() => setMenu(false)}>{t('common.close')}</Button>}>
        <ul className="-mx-2" onClick={() => setMenu(false)}>
          <Item icon={UndoIcon} disabled={!onUndo} mutates onClick={onUndo}>{t('timer.undo')}</Item>
          {!finished && !waiting && <Item icon={HourglassIcon} mutates onClick={a.wait}>{t('quick.wait')}</Item>}
          {!finished && !allDone && !a.whole && <Item icon={UsersIcon} mutates onClick={a.other}>{t('quick.other')}</Item>}
          {!finished && !allDone && !(a.working && data.mine && isForgotten(data.mine, now, schedule)) && <Item icon={ClockIcon} mutates onClick={a.late}>{t(a.working ? 'lateIn.fixTitle' : 'lateIn.open')}</Item>}
          <Item icon={PencilIcon} mutates onClick={onManual}>{t('punch.manual')}</Item>
          {!finished && <Item icon={QrIcon} onClick={() => setPass(sides.filter((j) => !isFinished(j)))}>{t('handoff.pass')}</Item>}
          <Item icon={JobsIcon} onClick={() => nav(`/admin/jobs/${job.id}`)}>{t('quick.openJob')}</Item>
          <Item icon={TimerIcon} onClick={toControl}>{t('quick.title')}</Item>
          {!finished && !allDone && !a.whole && <Item icon={CheckCircleIcon} mutates onClick={() => setFinish(true)}>{t('timer.finishJob')}</Item>}
        </ul>
      </Modal>
      <FinishJobDialog jobId={finish ? job.id : null} onClose={() => setFinish(false)} />
      <PassJobDialog jobs={pass} from={owner.name} onClose={() => setPass(null)} />
    </article>
  )
}

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>

/** Secondary button beside the big one: icon over its name. */
function Tile({ icon: Icon, onClick, mutates, children }: { icon: Icon; onClick: () => void; mutates?: boolean; children: ReactNode }) {
  return (
    <Button mutates={mutates} className="min-h-16 min-w-0 flex-col !gap-1 rounded-xl !px-1 leading-tight" onClick={onClick}>
      <Icon size={22} className="shrink-0" />{children}
    </Button>
  )
}

function Item({ icon, onClick, mutates, disabled, children }: { icon: Icon; onClick?: () => void; mutates?: boolean; disabled?: boolean; children: ReactNode }) {
  return <li><Button variant="ghost" icon={icon} mutates={mutates} disabled={disabled} className="min-h-12 w-full !justify-start !px-3 !text-base" onClick={onClick}>{children}</Button></li>
}
