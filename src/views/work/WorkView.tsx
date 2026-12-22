import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { Job, JobStage, Person, TimeEntry } from '../../domain/types'
import { formatHours } from '../../domain/time'
import { effectiveMs } from '../../domain/worktime'
import { shiftDay, shiftDayStart } from '../../domain/schedule'
import { useFormat, useNow, useWakeLock } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useSettings } from '../../stores/settingsStore'
import { useDevice } from '../../ui/useDevice'
import { TechName } from '../../features/device/DeviceSetup'
import { GuideLink } from '../../ui/GuideLink'
import { Button, buttonBase, buttonSize, buttonVariants } from '../../ui/Button'
import {
  AlertIcon, ArrowIcon, CameraIcon, CheckCircleIcon, CheckIcon, CollapseIcon, ExpandIcon, HourglassIcon, NextIcon, PauseIcon, PencilIcon, PlayIcon, PlusIcon,
  PunchInIcon, PunchOutIcon, QrIcon, SwitchIcon, UndoIcon, UsersIcon,
} from '../../ui/icons'
import { isFinished, useToSend } from '../../data/sendState'
import { cardKey, orderCards } from '../../domain/orderCards'
import { SideTabs, useJobHours, useSideName } from '../../features/jobs/OrderSides'
import { FinishJobDialog } from '../../features/jobs/FinishJobDialog'
import { SendToLeadButton } from '../../features/jobs/ShareJob'
import { Modal } from '../../ui/Modal'
import { PassJobDialog, ReceiveJobDialog } from '../../features/handoff/HandoffDialogs'
import { selectControlJob } from '../../features/control/useControl'
import { PauseDialog } from '../../features/timer/PauseDialog'
import { PunchDialog } from '../../features/punch/PunchDialog'
import { PunchOutDialog } from '../../features/punch/PunchOutDialog'
import { punch as guard } from '../../features/punch/guard'
import { SessionDialog } from '../../features/jobs/SessionDialog'
import { PhotoPicker } from '../../features/photos/PhotoPicker'
import { QuickAddPerson } from '../../features/people/QuickAddPerson'
import { JobPdfButtons } from '../../features/reports/JobPdfButtons'
import { StageActions } from '../../features/punch/StageActions'
import { StageTimesDialog } from '../../features/punch/StageTimesDialog'
import { isComplete } from '../../data/punchService'
import { backupDue } from '../../features/settings/BackupPanel'
import { ExportBackupDialog } from '../../features/backup/BackupDialogs'
import { getStorageInfo, requestPersistence } from '../../domain/storage'

interface Board {
  people: Person[]
  jobs: Job[]
  stages: Map<string, JobStage[]>
  open: TimeEntry[]
  today: TimeEntry[]
  /** Work sessions of the open jobs, for each stage's times and hours. */
  jobWork: TimeEntry[]
}
type OutList = Array<{ id: string; name: string; since: number }>

const PERSON_KEY = 'rotempo.punchPerson'

/** Whole days someone has stayed punched in since an earlier day (0 = punched in today). */
const daysIn = (startAt: number, now: number) => {
  const s = useSettings.getState().settings.workSchedule
  return Math.max(0, Math.round((shiftDay(now, s) - shiftDay(startAt, s)) / 86_400_000))
}

/**
 * Punch board for the area lead: pick a person from the list to punch them in, move
 * them or punch them out (now or at a forgotten time). Each open job lists its stages,
 * and time is punched per stage: in and out as many times as needed (out pauses it),
 * finish the stage separately, take photos; the job itself can go on hold.
 */
export function WorkView() {
  const { t } = useTranslation()
  const now = useNow(60_000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  // Settings > "Keep the screen on on the punch board" (it was saved but never applied before 1.10.0).
  useWakeLock(useSettings((s) => s.settings.wakeLock))
  const [times, setTimes] = useState<{ jobId: string; stageId?: string; title: string } | null>(null)
  const [punch, setPunch] = useState<{ personIds?: string[]; jobId?: string; stageId?: string } | null>(null)
  const [out, setOut] = useState<OutList | null>(null)
  const [manual, setManual] = useState(false)
  const [waitFor, setWaitFor] = useState<string | null>(null)
  const [finish, setFinish] = useState<Job | null>(null)
  const [photo, setPhoto] = useState<{ jobId: string; stageId?: string } | null>(null)
  const [personId, setPersonId] = useState(() => localStorage.getItem(PERSON_KEY) ?? '')
  const { tech, owner } = useDevice()
  const finished = useToSend(tech)
  /** Name of the file saved when there was no share sheet: its card is gone, so it is said here. */
  const [saved, setSaved] = useState('')
  const nav = useNavigate()
  const [pass, setPass] = useState<Job[] | null>(null)
  const [receive, setReceive] = useState(false)
  /** The job just received, when it stays on this screen. */
  const [received, setReceived] = useState('')

  const data = useLiveQuery(async (): Promise<Board> => {
    const jobs = (await db.jobs.toArray()).filter((j) => !j.deletedAt && j.status !== 'done' && j.status !== 'shipped').sort((a, b) => b.updatedAt - a.updatedAt)
    const stages = new Map<string, JobStage[]>()
    for (const j of jobs) stages.set(j.id, (await db.jobStages.where('jobId').equals(j.id).sortBy('order')).filter((s) => !s.deletedAt))
    const from = shiftDayStart(Date.now(), schedule)
    return {
      people: (await repos.people.list()).filter((p) => p.active),
      jobs,
      stages,
      open: await repos.punch.openEntries(),
      today: (await db.timeEntries.where('startAt').above(from - 7 * 86_400_000).toArray()).filter((e) => !e.deletedAt && e.kind === 'work' && (e.endAt ?? Date.now()) > from),
      jobWork: (await db.timeEntries.where('jobId').anyOf(jobs.map((j) => j.id)).toArray()).filter((e) => !e.deletedAt && e.kind === 'work'),
    }
  }, [])
  const undo = useLiveQuery(() => repos.punch.lastUndoable(), [data])
  if (!data) return null

  // One card per order (1.43): what is finished waits on its card until the rest of the order is.
  const openKeys = new Set(data.jobs.map(cardKey))
  const toSend = finished.filter((j) => !openKeys.has(cardKey(j)) && !data.jobs.some((o) => o.id === j.id))
  const partDone = finished.filter((j) => openKeys.has(cardKey(j)) && !data.jobs.some((o) => o.id === j.id))
  const sendCards = orderCards(toSend)
  const from = shiftDayStart(now, schedule)
  const todayMs = (pid: string) => data.today.filter((e) => e.personId === pid)
    .reduce((a, e) => a + effectiveMs({ ...e, startAt: Math.max(e.startAt, from) }, now, schedule), 0)
  const openWork = (pid: string) => data.open.find((e) => e.kind === 'work' && e.personId === pid)
  const outList = (entries: TimeEntry[]): OutList => entries.filter((e) => e.personId).map((e) => ({ id: e.personId!, name: data.people.find((p) => p.id === e.personId)?.name ?? '—', since: e.startAt }))
  const selected = data.people.find((p) => p.id === personId) ?? data.people[0]
  const pick = (id: string) => { setPersonId(id); localStorage.setItem(PERSON_KEY, id) }

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 sm:py-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold tracking-tight">{tech ? t('nav.myTime') : t('work.title')}</h1>
          {!tech && <p className="text-sm text-muted">{t('punch.subtitle')}</p>}
        </div>
        {tech && owner && <Link to="/work/control" className={`${buttonBase} ${buttonSize(false)} ${buttonVariants.primary}`}><PlayIcon size={18} />{t('quick.title')}</Link>}
        <Button mutates icon={PencilIcon} onClick={() => setManual(true)}>{t('punch.manual')}</Button>
        {undo && <Button mutates icon={UndoIcon} onClick={() => void repos.punch.undo()}>{t('timer.undo')}</Button>}
      </div>


      <DataGuard hasData={data.jobs.length > 0} />

      {/* A technician's phone: only its owner, punched in one tap from each stage. */}
      {tech ? (
        <section aria-label={t('nav.myTime')} className="space-y-3">
          {owner === null ? (
            <div className="card space-y-3">
              <p className="font-semibold">{t('device.whoAreYou')}</p>
              <p className="text-sm text-muted">{t('device.pickYourself')}</p>
              <TechName onSaved={() => undefined} />
            </div>
          ) : owner && (<>
            <MyPanel person={owner} entry={openWork(owner.id)} jobs={data.jobs} stages={data.stages} now={now} todayMs={todayMs(owner.id)} />
          </>)}
        </section>
      ) : (
      /* One person at a time, picked from a list: their status and punch buttons. */
      <section aria-labelledby="people-h" className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="people-h" className="eyebrow mr-auto flex items-center gap-2"><UsersIcon size={15} />{t('punch.people')}</h2>
          <span className="text-sm text-muted">{t('punch.workingCount', { n: data.people.filter((p) => openWork(p.id)).length, total: data.people.length })}</span>
          <Link to="/admin/people" className="text-sm text-muted underline-offset-4 hover:underline">{t('punch.managePeople')}</Link>
        </div>
        {!selected ? (
          <div className="card space-y-3">
            <p>{t('punch.noPeople')}</p>
            <QuickAddPerson />
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3 text-sm text-muted">{t('guide.firstTime')} <GuideLink /></p>
          </div>
        ) : (
          <PersonPanel people={data.people} person={selected} onPick={pick} openWork={openWork} jobs={data.jobs} stages={data.stages}
            now={now} todayMs={todayMs(selected.id)} onIn={() => setPunch({ personIds: [selected.id] })}
            onOut={(e) => setOut(outList([e]))} />
        )}
      </section>
      )}

      {/* Open jobs: several can be open at once, each run stage by stage. */}
      <section aria-labelledby="jobs-h" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="jobs-h" className={`eyebrow mr-auto ${tech ? 'max-sm:w-full' : ''}`}>{t('timer.openJobs')}</h2>
          {tech && owner && <Button mutates icon={QrIcon} className="max-sm:flex-1" onClick={() => { setReceived(''); setReceive(true) }}>{t('handoff.receive')}</Button>}
          <Link to="/work/new" className={`${buttonBase} ${buttonSize(false)} ${buttonVariants.secondary} ${tech ? 'max-sm:flex-1' : ''}`}><PlusIcon size={18} />{t('jobs.new')}</Link>
        </div>
        {saved && <p role="status" className="notice text-sm" data-testid="share-downloaded">{t('jobShare.downloaded', { name: saved })}</p>}
        {received && <p role="status" className="notice text-sm">{t('handoff.added', { order: received })}</p>}
        {sendCards.length > 1 && <SendToLeadButton jobs={toSend} label={t('jobShare.sendAll', { count: sendCards.length })} onSent={(how, file) => setSaved(how === 'downloaded' ? file : '')} />}
        {!data.jobs.length && !toSend.length && <p className="card text-muted">{t('timer.noOpenJobs')}</p>}
        <ul className="grid gap-4 lg:grid-cols-2">
          {sendCards.map((c) => <ToSendCard key={c[0]!.id} jobs={c} onSaved={setSaved} />)}
          {orderCards([...data.jobs, ...partDone]).map((sides) => <OrderCard key={cardKey(sides[0]!)} sides={sides} mine={owner ? openWork(owner.id)?.jobId : undefined} now={now}>{(j) => {
            const open = data.open.filter((e) => e.jobId === j.id)
            return (
              <JobCard key={j.id} job={j} stages={data.stages.get(j.id) ?? []} open={open} people={data.people} now={now}
                work={data.jobWork.filter((e) => e.jobId === j.id)}
                me={owner?.id} onPass={owner ? () => setPass(sides.filter((x) => !isFinished(x))) : undefined}
                onIn={() => (owner ? void guard.in([owner.id], j.id) : setPunch({ jobId: j.id }))}
                onOut={() => (owner ? void guard.out([owner.id]) : setOut(outList(open.filter((e) => e.kind === 'work'))))}
                onWait={() => setWaitFor(j.id)} onFinish={() => setFinish(j)} onPhoto={(stageId) => setPhoto({ jobId: j.id, stageId })}
                onTimes={(stageId, title) => setTimes({ jobId: j.id, stageId, title })} />
            )
          }}</OrderCard>)}
        </ul>
      </section>

      <PunchDialog open={!!punch} personIds={punch?.personIds} jobId={punch?.jobId} stageId={punch?.stageId} onClose={() => setPunch(null)} />
      <PunchOutDialog people={out} onClose={() => setOut(null)} />
      <SessionDialog open={manual} onClose={() => setManual(false)} />
      <StageTimesDialog open={!!times} jobId={times?.jobId ?? ''} stageId={times?.stageId} title={times?.title ?? ''} onClose={() => setTimes(null)} />
      <PauseDialog open={!!waitFor} onClose={() => setWaitFor(null)}
        onPause={(id, note) => { if (waitFor) void guard.wait(waitFor, id, note); setWaitFor(null) }} />
      <PassJobDialog jobs={pass} from={owner?.name ?? ''} onClose={() => setPass(null)} />
      <ReceiveJobDialog open={receive} onClose={() => setReceive(false)}
        onAdded={(id) => {
          selectControlJob(id)
          // Punched in on another job, the control shows that one: stay here, where the new job is.
          if (owner && openWork(owner.id)) void db.jobs.get(id).then((j) => setReceived(j?.orderNumber || t('handoff.theJob')))
          else nav('/work/control')
        }} />
      <FinishJobDialog jobId={finish?.id ?? null} onClose={() => setFinish(null)} />
      <Modal open={!!photo} title={t('photos.addToStage')} onClose={() => setPhoto(null)} footer={<Button onClick={() => setPhoto(null)}>{t('common.close')}</Button>}>
        {photo && <PhotoPicker big links={{ jobId: photo.jobId, jobStageId: photo.stageId }} onAdded={() => setPhoto(null)} />}
      </Modal>
    </section>
  )
}

function PersonPanel({ people, person, onPick, openWork, jobs, stages, now, todayMs, onIn, onOut }: {
  people: Person[]; person: Person; now: number; onPick: (id: string) => void; openWork: (pid: string) => TimeEntry | undefined
  jobs: Job[]; stages: Map<string, JobStage[]>; todayMs: number; onIn: () => void; onOut: (e: TimeEntry) => void
}) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const entry = openWork(person.id)
  const job = entry && jobs.find((j) => j.id === entry.jobId)
  const stage = entry?.jobStageId ? stages.get(entry.jobId)?.find((s) => s.id === entry.jobStageId) : undefined
  const working = !!entry
  return (
    <div className={`overflow-hidden rounded-xl border bg-surface-2 shadow-panel ${working ? 'border-ok/50' : 'border-border'}`}>
      <div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,18rem)_1fr] sm:items-center">
        <label className="label">{t('punch.person')}
          <select className="input mt-1 min-h-14 text-lg font-semibold text-text" value={person.id} onChange={(e) => onPick(e.target.value)}>
            {/* Grouped by state so the option text stays just the name. */}
            {[[t('punch.working'), people.filter((p) => openWork(p.id))], [t('punch.free'), people.filter((p) => !openWork(p.id))]].map(([label, list]) =>
              (list as Person[]).length > 0 && (
                <optgroup key={label as string} label={label as string}>
                  {(list as Person[]).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </optgroup>
              ))}
          </select>
        </label>
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden className="relative mt-1.5 flex h-3 w-3 shrink-0">
            {working && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-50 motion-reduce:hidden" />}
            <span className={`relative inline-flex h-3 w-3 rounded-full ${working ? 'bg-ok' : 'border-2 border-steel'}`} />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-muted">{t(`people.roles.${person.role}`)}</p>
            {working && job ? (
              <p className="text-sm">
                <span className="font-medium text-ok">{t('punch.working')}</span>{' · '}
                <Link to={`/admin/jobs/${job.id}`} className="underline-offset-4 hover:underline">{names.jobTitle(job)}</Link>
                {stage && <> · {names.stage(stage.stageTemplateId)}</>}
                <span className="text-muted"> · {t('punch.since', { time: daysIn(entry.startAt, now) ? f.dateTime(entry.startAt) : f.time(entry.startAt) })}</span>
                {daysIn(entry.startAt, now) > 0 && <span className="chip chip-warn ml-2">{t('punch.daysIn', { count: daysIn(entry.startAt, now) })}</span>}
                {entry.overtime && <span className="chip chip-warn ml-2">{t('punch.overtimeTag')}</span>}
              </p>
            ) : <p className="text-sm text-muted">{t('punch.free')}</p>}
            <p className="readout mt-0.5 text-xs text-muted">{t('punch.today', { hours: formatHours(todayMs, f.locale) })}</p>
          </div>
        </div>
      </div>
      <div className={`grid gap-px border-t border-border bg-border ${working ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {working ? (
          <>
            <Button big mutates variant="ghost" icon={SwitchIcon} className="rounded-none bg-surface-2" onClick={onIn} aria-label={`${t('punch.change')}: ${person.name}`}>{t('punch.change')}</Button>
            <Button big mutates variant="ghost" icon={PunchOutIcon} className="rounded-none bg-surface-2 text-alert" onClick={() => onOut(entry)} aria-label={`${t('punch.out')}: ${person.name}`}>{t('punch.out')}</Button>
          </>
        ) : (
          <Button big mutates variant="ghost" icon={PunchInIcon} className="rounded-none bg-surface-2 text-ok" onClick={onIn} aria-label={`${t('punch.in')}: ${person.name}`}>{t('punch.in')}</Button>
        )}
      </div>
    </div>
  )
}

/** A technician's own status: where they are punched in, since when, today's hours, and Out in one tap. */
function MyPanel({ person, entry, jobs, stages, now, todayMs }: {
  person: Person; entry?: TimeEntry; jobs: Job[]; stages: Map<string, JobStage[]>; now: number; todayMs: number
}) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const job = entry && jobs.find((j) => j.id === entry.jobId)
  const stage = entry?.jobStageId ? stages.get(entry.jobId)?.find((s) => s.id === entry.jobStageId) : undefined
  const days = entry ? daysIn(entry.startAt, now) : 0
  return (
    <div className={`overflow-hidden rounded-xl border bg-surface-2 shadow-panel ${entry ? 'border-ok/50' : 'border-border'}`}>
      <div className="flex items-start gap-3 p-4">
        <span aria-hidden className="relative mt-2 flex h-3 w-3 shrink-0">
          {entry && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-50 motion-reduce:hidden" />}
          <span className={`relative inline-flex h-3 w-3 rounded-full ${entry ? 'bg-ok' : 'border-2 border-steel'}`} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold">{t('device.hello', { name: person.name })}</p>
          {entry && job ? (
            <>
              <p className="text-sm">
                <span className="font-medium text-ok">{t('punch.working')}</span>{' · '}
                <Link to={`/admin/jobs/${job.id}`} className="underline-offset-4 hover:underline">{names.jobTitle(job)}</Link>
                {stage && <> · {names.stage(stage.stageTemplateId)}</>}
              </p>
              <p className="text-sm text-muted">
                {t('device.inFor', { time: days ? f.dateTime(entry.startAt) : f.time(entry.startAt) })}
                {days > 0 && <span className="chip chip-warn ml-2">{t('punch.daysIn', { count: days })}</span>}
                {entry.overtime && <span className="chip chip-warn ml-2">{t('punch.overtimeTag')}</span>}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">{t('device.out')} · {t('device.pickStage')}</p>
          )}
          <p className="readout mt-0.5 text-xs text-muted">{t('punch.today', { hours: formatHours(todayMs, f.locale) })}</p>
        </div>
      </div>
      {entry && (
        <div className="border-t border-border">
          <Button big mutates variant="ghost" icon={PunchOutIcon} className="w-full rounded-none bg-surface-2 text-alert" onClick={() => void guard.out([person.id])}
            aria-label={`${t('punch.out')}: ${person.name}`}>{t('punch.out')}</Button>
        </div>
      )}
    </div>
  )
}

function JobCard({ me, job, stages, open, work, people, now, onIn, onOut, onWait, onFinish, onPhoto, onTimes, onPass }: {
  /** The phone's owner on a technician's phone (punches only them). */
  me?: string
  job: Job; stages: JobStage[]; open: TimeEntry[]; work: TimeEntry[]; people: Person[]; now: number
  onIn: () => void; onOut: () => void
  onWait: () => void; onFinish: () => void; onPhoto: (stageId?: string) => void
  /** Open the times of a stage (or of the whole job) to punch out, correct or delete them. */
  onTimes: (stageId: string | undefined, title: string) => void
  /** Give this job's format to another technician (technician's phone). */
  onPass?: () => void
}) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const schedule = useSettings((s) => s.settings.workSchedule)
  const wait = open.find((e) => e.kind === 'pause')
  const crew = open.filter((e) => e.kind === 'work')
  const cur = stages.find((s) => s.status === 'active') ?? stages.find((s) => s.status === 'pending')
  const idx = cur ? stages.indexOf(cur) : -1
  const name = (pid?: string) => people.find((p) => p.id === pid)?.name ?? '—'
  const tone = wait ? 'border-accent/70' : crew.length ? 'border-ok/50' : 'border-border'
  const done = stages.filter(isComplete).length
  const whole = !(job.timingMode === 'stages' && stages.length > 0)
  // Compact by default: only the stages that matter now (someone on it, paused half-way,
  // the current one and the next one). "See all" shows the rest, finished ones included.
  const [all, setAll] = useState(false)
  const [carry, setCarry] = useState<{ personIds: string[]; stageId: string } | null>(null)
  const next = cur ? stages.slice(idx + 1).find((s) => !isComplete(s)) : undefined
  const relevant = (s: JobStage) => s.id === cur?.id || s.id === next?.id ||
    crew.some((e) => e.jobStageId === s.id) || (!isComplete(s) && work.some((e) => e.jobStageId === s.id))
  const shown = all ? stages : stages.filter(relevant)
  const hidden = stages.length - stages.filter(relevant).length
  return (
    <li id={`job-${job.id}`} className={`flex scroll-mt-20 flex-col overflow-hidden rounded-xl border bg-surface-2 shadow-panel ${tone}`}>
      {wait && (
        <p className="flex flex-wrap items-center gap-2 border-b border-accent/40 bg-accent/15 px-4 py-2 text-sm font-semibold text-warn">
          <HourglassIcon size={16} className="shrink-0" />
          {t('punch.waiting', { reason: names.reason(wait.pauseReasonId) })}
          <span className="font-normal text-muted">· {t('punch.since', { time: f.dateTime(wait.startAt) })}</span>
        </p>
      )}
      <div className="space-y-3 p-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Link to={`/admin/jobs/${job.id}`} className="group inline-flex max-w-full items-center gap-1.5 text-lg font-bold">
              <span className="line-clamp-2 break-words underline-offset-4 group-hover:underline">{names.jobTitle(job)}</span>
              <ArrowIcon size={18} className="shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
            <p className="text-sm text-muted">
              {job.orderNumber && <><span className="font-mono">{job.orderNumber}</span> · </>}
              {t(`status.${job.status}`)}
            </p>
          </div>
          <div className="flex shrink-0 items-center">
            <JobPdfButtons compact jobId={job.id} title={names.jobTitle(job)} />
            <Button variant="ghost" icon={CameraIcon} className="min-h-14 px-3" onClick={() => onPhoto(undefined)} aria-label={t('punch.jobPhoto')} />
          </div>
        </div>
        {cur && (
          <p className="text-sm">
            <span className="text-muted">{t('timer.stageOf', { n: idx + 1, total: stages.length })}:</span>{' '}
            <b className="font-semibold">{names.stage(cur.stageTemplateId)}</b>
            <span className="text-muted"> · {t('punch.stagesDone', { n: done, total: stages.length })}</span>
          </p>
        )}
        <p className="flex flex-wrap items-center gap-1.5 text-sm">
          <UsersIcon size={15} className="text-muted" />
          {crew.length ? crew.map((e) => {
            // Left punched in since an earlier day: easy to spot, since it inflates the job's hours.
            const days = daysIn(e.startAt, now)
            return days
              ? <span key={e.id} className="chip chip-warn" title={t('punch.since', { time: f.dateTime(e.startAt) })}>{name(e.personId)} · {t('punch.daysIn', { count: days })}</span>
              : <span key={e.id} className="chip chip-ok">{name(e.personId)}</span>
          }) : <span className="text-muted">{t('punch.nobody')}</span>}
        </p>
        {whole && work.some((e) => !e.jobStageId) && (
          <TimesButton count={work.filter((e) => !e.jobStageId).length}
            ms={work.filter((e) => !e.jobStageId).reduce((a, e) => a + effectiveMs(e, now, schedule), 0)}
            label={names.jobTitle(job)} onClick={() => onTimes(undefined, names.jobTitle(job))} />
        )}
        {onPass && <Button icon={QrIcon} className="w-full" onClick={onPass} aria-label={`${t('handoff.pass')}: ${names.jobTitle(job)}`}>{t('handoff.pass')}</Button>}
      </div>

      {/* Every stage, one by one: punch in and out of it (as often as needed), finish it, photo. */}
      {!whole && (
        <ol aria-label={t('punch.stagesOf', { job: names.jobTitle(job) })} className="border-t border-border">
          {shown.map((s) => {
            const i = stages.indexOf(s)
            const here = crew.filter((e) => e.jobStageId === s.id)
            const isDone = isComplete(s)
            const skipped = s.status === 'skipped'
            const live = here.length > 0
            const stageName = names.stage(s.stageTemplateId)
            const sessions = work.filter((e) => e.jobStageId === s.id)
            const hours = sessions.reduce((a, e) => a + effectiveMs(e, now, schedule), 0)
            // Started, nobody on it now and not finished: paused.
            const paused = !live && !isDone && sessions.length > 0
            const status = live
              ? `${here.map((e) => name(e.personId)).join(', ')} · ${t('punch.since', { time: ((first) => (daysIn(first, now) ? f.dateTime(first) : f.time(first)))(Math.min(...here.map((e) => e.startAt))) })}`
              : paused ? t('punch.stagePaused')
              : s.status === 'done' && s.byOther ? t('quick.byOtherDone', { name: s.byOther.name || t('quick.someone') }) : t(`stageStatus.${s.status}`)
            return (
              <li key={s.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2 last:border-b-0 ${live ? 'bg-ok/[0.07]' : ''}`}>
                <div className="flex min-w-[11rem] flex-1 items-center gap-3">
                  <span aria-hidden className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-bold ${isDone ? 'border-steel bg-steel text-surface-2' : live ? 'border-ok bg-ok text-on-ok' : paused ? 'border-accent text-warn' : 'border-border-strong text-muted'}`}>
                    {skipped ? <NextIcon size={14} /> : isDone ? <CheckIcon size={14} /> : live ? <PlayIcon size={12} /> : paused ? <PauseIcon size={12} /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate font-medium ${isDone ? 'text-muted' : ''}`}>{stageName}</p>
                    <p className="truncate text-xs text-muted">{status}</p>
                    {sessions.length > 0 && <TimesButton count={sessions.length} ms={hours} label={stageName} onClick={() => onTimes(s.id, stageName)} />}
                  </div>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1 max-sm:w-full">
                  <Button variant="ghost" icon={CameraIcon} className="min-h-14 shrink-0 px-3 max-sm:px-2" onClick={() => onPhoto(s.id)} aria-label={`${t('punch.photo')}: ${stageName}`} />
                  <StageActions jobId={job.id} stage={s} stages={stages} here={here} people={people} suggestIn={s.id === cur?.id && !crew.length}
                    onFinished={(personIds, stageId) => setCarry({ personIds, stageId })} />
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <PunchDialog open={!!carry} jobId={job.id} personIds={carry?.personIds} stageId={carry?.stageId}
        hint={t('punch.continueHint')} onClose={() => setCarry(null)} />
      {!whole && hidden > 0 && (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all}
          className="flex min-h-12 items-center justify-center gap-2 border-t border-border px-4 text-sm font-medium text-muted hover:bg-surface-3 hover:text-text">
          {all ? <CollapseIcon size={16} aria-hidden /> : <ExpandIcon size={16} aria-hidden />}
          {all ? t('punch.showCurrent') : t('punch.showAll', { count: stages.length, hidden })}
        </button>
      )}

      <div className="mt-auto grid grid-cols-2 gap-px border-t border-border bg-border">
        {/* A job timed as a whole (no stages) still punches in and out here. */}
        {whole && (
          <>
            <Button big mutates variant="ghost" icon={PunchInIcon} className="rounded-none bg-surface-2 text-ok" onClick={onIn}>{t('punch.in')}</Button>
            <Button big mutates variant="ghost" icon={PunchOutIcon} className="rounded-none bg-surface-2 text-alert" disabled={me ? !crew.some((e) => e.personId === me) : !crew.length} onClick={onOut}>{t('punch.out')}</Button>
          </>
        )}
        {wait ? (
          <Button big mutates variant="ghost" icon={PlayIcon} className="rounded-none bg-surface-2" onClick={() => void repos.punch.endWaiting(job.id)}>{t('punch.endWaiting')}</Button>
        ) : (
          <Button big mutates variant="ghost" icon={HourglassIcon} className="rounded-none bg-surface-2" onClick={onWait}>{t('punch.setWaiting')}</Button>
        )}
        <Button big mutates variant="ghost" icon={CheckCircleIcon} className="rounded-none bg-surface-2" onClick={onFinish}>{t('timer.finishJob')}</Button>
      </div>
    </li>
  )
}


/** "3 times · 2 h 10 min" under a stage: tap it to see, correct or delete those times. */
function TimesButton({ count, ms, label, onClick }: { count: number; ms: number; label: string; onClick: () => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  return (
    <button type="button" onClick={onClick} aria-label={`${t('stageTimes.open')}: ${label}`}
      className="readout -mx-1 inline-flex max-w-full items-center gap-1 rounded px-1 py-0.5 text-xs text-muted underline decoration-dotted underline-offset-4 hover:bg-surface-3 hover:text-text">
      <span className="truncate">{t('punch.stageTimes', { count, hours: formatHours(ms, f.locale) })}</span>
      <PencilIcon size={12} aria-hidden className="shrink-0" />
    </button>
  )
}

/**
 * A work order with several kinds of piece (1.43): one card, its sides always in sight, and under them the usual card of
 * the side that was touched. An order with one kind of piece is just its card.
 */
function OrderCard({ sides, mine, now, children }: { sides: Job[]; /** Where the phone's owner is punched in. */ mine?: string; now: number; children: (job: Job) => ReactNode }) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const [picked, setPicked] = useState<{ id: string; from: string } | null>(null)
  const hours = useJobHours(sides.length > 1 ? sides : NO_JOBS, now)
  const name = useSideName(sides)
  // Punching in on another side turns the card to it.
  useEffect(() => { setPicked(null) }, [mine])
  const job = sides.find((j) => j.id === picked?.id) ?? sides.find((j) => j.id === mine) ?? sides.find((j) => !isFinished(j)) ?? sides[0]!
  if (sides.length < 2) return children(job)
  const left = sides.filter((j) => !isFinished(j))
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border-strong bg-surface p-2" data-testid="order-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-2 pt-1">
        <p className="min-w-0 break-words text-lg font-bold">{names.customer(job.customerId) || t('jobs.noCustomer')}</p>
        <p className="font-mono font-semibold">{job.orderNumber || <span className="font-sans font-normal text-muted">{t('jobs.noOrder')}</span>}</p>
        <p className="w-full text-sm text-muted">{t('sides.total')}: <b className="tabular-nums text-text">{formatHours([...hours.values()].reduce((a, b) => a + b, 0), f.locale)}</b></p>
      </div>
      <SideTabs sides={sides} value={job.id} now={now} onPick={(id) => setPicked({ id, from: sides.findIndex((j) => j.id === id) > sides.indexOf(job) ? '90deg' : '-90deg' })} />
      <ul key={picked?.id === job.id ? job.id : 'still'} className={picked?.id === job.id ? 'card-flip' : ''} style={picked ? { '--flip-from': picked.from } as CSSProperties : undefined}>
        {isFinished(job) ? (
          <li className="space-y-1 rounded-xl border border-border bg-surface-2 p-4">
            <Link to={`/admin/jobs/${job.id}`} className="text-lg font-bold underline-offset-4 hover:underline">{names.jobTitle(job)}</Link>
            <p className="text-sm text-muted">{t(`status.${job.status}`)} · {t('sides.missing', { sides: left.map(name).join(', ') })}</p>
            <p className="text-sm text-muted">{t('sides.waitAll')}</p>
          </li>
        ) : children(job)}
      </ul>
    </li>
  )
}
const NO_JOBS: Job[] = []

/** A finished job or order, among the open ones until it is sent to the lead (1.42, Joker). */
function ToSendCard({ jobs, onSaved }: { jobs: Job[]; onSaved: (file: string) => void }) {
  const { t } = useTranslation()
  const names = useNames()
  const job = jobs[0]!
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-accent/70 bg-surface-2 shadow-panel" data-testid="to-send">
      <div className="flex flex-1 flex-wrap items-start justify-between gap-2 p-4">
        <div className="min-w-0">
          {jobs.map((j) => <p key={j.id}><Link to={`/admin/jobs/${j.id}`} className="break-words text-lg font-bold underline-offset-4 hover:underline">{names.jobTitle(j)}</Link></p>)}
          <p className="text-sm text-muted">{job.orderNumber && <><span className="font-mono">{job.orderNumber}</span> · </>}{t(`status.${job.status}`)}</p>
        </div>
        <span className="chip chip-warn text-xs">{t('jobShare.unsent')}</span>
      </div>
      <div className="border-t border-border p-3"><SendToLeadButton big jobs={jobs} onSent={(how, file) => onSaved(how === 'downloaded' ? file : '')} /></div>
    </li>
  )
}

/**
 * Everything lives only on this device, and the board is where the area lead spends the day:
 * remind them here when a backup is due, and offer to stop the browser from clearing the data.
 */
function DataGuard({ hasData }: { hasData: boolean }) {
  const { t } = useTranslation()
  const f = useFormat()
  const settings = useSettings((s) => s.settings)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => {
    let alive = true
    void getStorageInfo().then((i) => { if (alive) setPersisted(!i.supported || i.persisted) })
    return () => { alive = false }
  }, [])
  const [backup, setBackup] = useState(false)
  // Shipped jobs count too: the lead's phone keeps everyone's work after the open ones are done.
  const anyJob = (useLiveQuery(() => db.jobs.count(), []) ?? 0) > 0
  const due = (hasData || anyJob) && backupDue(settings.lastBackupAt, settings.backupReminderDays)
  const unsafe = hasData && persisted === false
  if (!due && !unsafe) return null
  return (
    <div role="status" className="notice notice-warn flex-col gap-3 sm:flex-row sm:items-center">
      <ExportBackupDialog open={backup} onClose={() => setBackup(false)} />
      <span className="flex flex-1 items-start gap-2">
        <AlertIcon className="mt-0.5 shrink-0 text-warn" />
        <span>
          {due && (settings.lastBackupAt ? t('backup.reminderDue', { date: f.date(settings.lastBackupAt) }) : t('backup.reminderNever'))}
          {due && unsafe && ' '}
          {unsafe && t('work.notPersisted')}
        </span>
      </span>
      <span className="flex flex-wrap gap-2">
        {due && <Button variant="primary" onClick={() => setBackup(true)}>{t('work.backupNow')}</Button>}
        {unsafe && <Button onClick={() => void requestPersistence().then((ok) => setPersisted(ok))}>{t('work.protectData')}</Button>}
      </span>
    </div>
  )
}
