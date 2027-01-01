import { useState } from 'react'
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
import { effectiveMs } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow, useWakeLock } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useDevice } from '../../ui/useDevice'
import { Button, buttonBase, buttonSize, buttonVariants } from '../../ui/Button'
import { GuideLink } from '../../ui/GuideLink'
import { HourglassIcon, NextChevronIcon, PlayIcon, PlusIcon, UndoIcon, UsersIcon } from '../../ui/icons'
import { HelpTeamDialog, useOtherTeams } from '../sync/HelpTeam'
import { WhoAmI } from '../sync/WhoAmI'
import { HelpChip } from '../../ui/HelpChip'
import { jobHelp } from '../../domain/help'
import { SyncNotice } from '../sync/SyncNotice'
import { TechName } from '../device/DeviceSetup'
import { useSideName } from '../jobs/OrderSides'
import { SendToLeadButton } from '../jobs/ShareJob'
import { BackupNotice } from '../settings/BackupNotice'
import { punch } from '../punch/guard'
import { byStages, currentStage, selectControlJob, useControlData, useSelectedJob, type ControlData } from './useControl'

/**
 * "My time" on a technician's phone: the list of open jobs (1.52, Joker), the one they are on first. Touching a job opens
 * it in Quick control, where the work is done; the green button starts on it without leaving the list. In/Out, Finish and
 * Photo of the job they are on are in the mini control at the bottom.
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
  const nav = useNavigate()
  const teams = useOtherTeams()
  const [helping, setHelping] = useState(false)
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
  const list = current ? [current, ...cards.filter((c) => c !== current)] : cards
  const doUndo = () => void repos.punch.undo()

  return (
    <>
      <WhoAmI />
      {!list.length && (
        <div className="card space-y-2">
          <p className="text-lg font-semibold">{t('device.hello', { name: owner.name })}</p>
          <p className="text-muted">{t('myTime.empty')}</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3 text-sm text-muted">{t('guide.firstTime')} <GuideLink /></p>
        </div>
      )}
      {saved && <p role="status" className="notice text-sm" data-testid="share-downloaded">{t('jobShare.downloaded', { name: saved })}</p>}
      {received && <p role="status" className="notice text-sm">{t('handoff.added', { order: received })}</p>}

      <SyncNotice />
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

      <section aria-labelledby="open-h" className="space-y-2">
        <div className="flex items-center gap-2">
          <h2 id="open-h" className="mr-auto text-lg font-semibold">{t('timer.openJobs')}</h2>
          <Link to="/work/new" aria-label={t('jobs.new')} className={`${buttonBase} ${buttonSize()} ${buttonVariants.secondary}`}><PlusIcon size={18} />{t('myTime.new')}</Link>
        </div>
        {list.length > 0 && (
          <ul className="cascade divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface-2 shadow-panel" data-testid="open-jobs">
            {list.map((c) => <OpenJob key={cardKey(c[0]!)} owner={owner} data={data} sides={c} />)}
          </ul>
        )}
        {teams.length > 0 && <Button variant="ghost" icon={UsersIcon} className="mx-auto !flex w-fit" onClick={() => setHelping(true)}>{t('help.title')}</Button>}
      </section>
      <HelpTeamDialog open={helping} submit={t('help.start')} onClose={() => setHelping(false)} onPick={(team) => nav(`/work/new?help=${encodeURIComponent(team!)}`)} />

      {undo && <Button variant="ghost" icon={UndoIcon} className="self-center" onClick={doUndo}>{t('timer.undo')}</Button>}
      {names.ready && <BackupNotice line hasData={data.jobs.length > 0} />}
    </>
  )
}

/** Customer first, then the order, then the pieces: the same models show up in many jobs, those two tell them apart. */
function JobName({ sides }: { sides: Job[] }) {
  const { t } = useTranslation()
  const names = useNames()
  const side = useSideName(sides)
  const job = sides[0]!
  if (!names.ready) return null
  return (
    <>
      <span className={`block break-words font-bold leading-snug ${job.customerId ? '' : 'text-muted'}`}>{names.customer(job.customerId) || t('jobs.noCustomer')}</span>
      <span className={`block text-sm ${job.orderNumber ? 'font-mono' : 'text-muted'}`}>{job.orderNumber || t('jobs.noOrder')}</span>
      <span className="block break-words text-sm text-muted">{sides.length > 1 ? sides.map(side).join(' · ') : names.jobTitle(job)}</span>
    </>
  )
}

/** An open job: touch it to open it in Quick control, or the green button to start on it. */
function OpenJob({ owner, data, sides }: { owner: Person; data: ControlData; sides: Job[] }) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const now = useNow(1000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const stagesOf = (j: Job) => data.stages.get(j.id) ?? []
  const open = sides.filter((j) => !isFinished(j))
  const ready = open.filter((j) => !byStages(j, stagesOf(j)) || stagesOf(j).some((s) => !isComplete(s)))
  const mine = sides.find((j) => j.id === data.mine?.jobId)
  // The kind of piece they are on, or the one already started; the others are one touch away in Quick control.
  const job = mine ?? ready.find((j) => data.last.has(j.id)) ?? ready[0]
  const stage = job && currentStage(job, stagesOf(job), data.mine, data.last.get(job.id))
  const from = shiftDayStart(now, schedule)
  /** The owner's time today on the whole order. */
  const today = data.today.filter((e) => sides.some((j) => j.id === e.jobId)).reduce((sum, e) => sum + effectiveMs({ ...e, startAt: Math.max(e.startAt, from) }, now, schedule), 0)
  const started = !!mine || sides.some((j) => data.last.has(j.id) || data.today.some((e) => e.jobId === j.id))
  const target = (job ?? open[0] ?? sides[0]!).id
  const waiting = sides.map((j) => data.waiting.get(j.id)).find(Boolean)
  const what = [names.customer(sides[0]!.customerId), sides[0]!.orderNumber].filter(Boolean).join(' ') || names.jobTitle(sides[0]!)
  return (
    <li className={`flex items-center gap-3 pr-4 transition-colors duration-300 ${mine ? 'bg-ok/10' : ''}`} data-current={mine ? '' : undefined}>
      <Link to="/work/control" onClick={() => selectControlJob(target)} className="min-w-0 flex-1 py-3 pl-4">
        <JobName sides={sides} />
        {jobHelp({ help: sides.find((j) => j.help)?.help }).map((h) => <span key={h.to} className="mt-1 block"><HelpChip help={h} /></span>)}
        {started && (
          <span className={`mt-1 flex items-start gap-2 text-sm font-semibold ${mine ? 'text-ok' : 'text-muted'}`}>
            <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${mine ? 'bg-ok motion-safe:animate-pulse' : 'border-2 border-steel'}`} />
            <span className="min-w-0 break-words">
              {[t(mine ? 'myTime.working' : 'quick.stopped'), stage && names.stage(stage.stageTemplateId)].filter(Boolean).join(' · ')}
              {(mine || today > 0) && <> · <span className="whitespace-nowrap tabular-nums">{t('myTime.hoursToday', { hours: formatHours(today, f.locale) })}</span></>}
              {mine && data.mine?.overtime && <span className="chip chip-warn ml-2">{t('punch.overtimeTag')}</span>}
            </span>
          </span>
        )}
        {waiting && <span className="mt-1 flex items-center gap-1.5 text-sm font-medium text-warn"><HourglassIcon size={16} className="shrink-0" />{t('punch.waiting', { reason: names.reason(waiting.pauseReasonId) })}</span>}
        {!job && <span className="mt-1 block text-sm font-medium text-warn">{t('quick.allDone')}</span>}
      </Link>
      {job && !mine ? (
        <button type="button" onClick={() => void punch.in([owner.id], job.id, stage ? { stageId: stage.id } : {})}
          aria-label={`${t('punch.in')}: ${what}`} title={t('punch.in')}
          className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-ok text-on-ok transition active:scale-90 disabled:opacity-40 motion-reduce:transform-none">
          <PlayIcon size={24} />
        </button>
      ) : <NextChevronIcon className="shrink-0 text-muted" />}
    </li>
  )
}
