import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { Job, JobStage, Person, TimeEntry } from '../../domain/types'
import { startOfDay, formatHours } from '../../domain/time'
import { effectiveMs } from '../../domain/worktime'
import { passedShiftEnd } from '../../domain/schedule'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useSettings } from '../../stores/settingsStore'
import { Button, buttonBase, buttonSize, buttonVariants } from '../../ui/Button'
import {
  AlertIcon, ArrowIcon, CameraIcon, CheckCircleIcon, CheckIcon, HourglassIcon, NextIcon, PencilIcon, PlayIcon, PlusIcon,
  PunchInIcon, PunchOutIcon, SwitchIcon, UndoIcon, UsersIcon,
} from '../../ui/icons'
import { Modal } from '../../ui/Modal'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { PauseDialog } from '../../features/timer/PauseDialog'
import { PunchDialog } from '../../features/punch/PunchDialog'
import { PunchOutDialog } from '../../features/punch/PunchOutDialog'
import { SessionDialog } from '../../features/jobs/SessionDialog'
import { PhotoPicker } from '../../features/photos/PhotoPicker'
import { QuickAddPerson } from '../../features/people/QuickAddPerson'
import { JobPdfButtons } from '../../features/reports/JobPdfButtons'

interface Board {
  people: Person[]
  jobs: Job[]
  stages: Map<string, JobStage[]>
  open: TimeEntry[]
  today: TimeEntry[]
}
type OutList = Array<{ id: string; name: string; since: number }>

const PERSON_KEY = 'rotempo.punchPerson'

/**
 * Punch board for the area lead: pick a person from the list to punch them in, move
 * them or punch them out (now or at a forgotten time), and run each open job stage by
 * stage: jump the crew to any stage, finish a stage, take photos, put the job on hold.
 */
export function WorkView() {
  const { t } = useTranslation()
  const now = useNow(60_000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [punch, setPunch] = useState<{ personIds?: string[]; jobId?: string; stageId?: string } | null>(null)
  const [out, setOut] = useState<OutList | null>(null)
  const [manual, setManual] = useState(false)
  const [waitFor, setWaitFor] = useState<string | null>(null)
  const [finish, setFinish] = useState<Job | null>(null)
  const [photo, setPhoto] = useState<{ jobId: string; stageId?: string } | null>(null)
  const [personId, setPersonId] = useState(() => localStorage.getItem(PERSON_KEY) ?? '')

  const data = useLiveQuery(async (): Promise<Board> => {
    const jobs = (await db.jobs.toArray()).filter((j) => !j.deletedAt && j.status !== 'done' && j.status !== 'shipped').sort((a, b) => b.updatedAt - a.updatedAt)
    const stages = new Map<string, JobStage[]>()
    for (const j of jobs) stages.set(j.id, (await db.jobStages.where('jobId').equals(j.id).sortBy('order')).filter((s) => !s.deletedAt))
    const from = startOfDay(Date.now())
    return {
      people: (await repos.people.list()).filter((p) => p.active),
      jobs,
      stages,
      open: await repos.punch.openEntries(),
      today: (await db.timeEntries.where('startAt').above(from - 7 * 86_400_000).toArray()).filter((e) => !e.deletedAt && e.kind === 'work' && (e.endAt ?? Date.now()) > from),
    }
  }, [])
  const undo = useLiveQuery(() => repos.punch.lastUndoable(), [data])
  if (!data) return null

  const from = startOfDay(now)
  const todayMs = (pid: string) => data.today.filter((e) => e.personId === pid)
    .reduce((a, e) => a + effectiveMs({ ...e, startAt: Math.max(e.startAt, from) }, now, schedule), 0)
  const openWork = (pid: string) => data.open.find((e) => e.kind === 'work' && e.personId === pid)
  const late = data.people.map((p) => ({ p, e: openWork(p.id) })).filter(({ e }) => e && !e.overtime && passedShiftEnd(e.startAt, now, schedule))
  const outList = (entries: TimeEntry[]): OutList => entries.filter((e) => e.personId).map((e) => ({ id: e.personId!, name: data.people.find((p) => p.id === e.personId)?.name ?? '—', since: e.startAt }))
  const selected = data.people.find((p) => p.id === personId) ?? data.people[0]
  const pick = (id: string) => { setPersonId(id); localStorage.setItem(PERSON_KEY, id) }

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 sm:py-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold tracking-tight">{t('work.title')}</h1>
          <p className="text-sm text-muted">{t('punch.subtitle')}</p>
        </div>
        <Button mutates icon={PencilIcon} onClick={() => setManual(true)}>{t('punch.manual')}</Button>
        {undo && <Button mutates icon={UndoIcon} onClick={() => void repos.punch.undo()}>{t('timer.undo')}</Button>}
      </div>

      {late.map(({ p, e }) => {
        const cut = passedShiftEnd(e!.startAt, now, schedule)!
        return <LateNotice key={p.id} name={p.name} cut={cut} onCut={() => void repos.punch.punchOut([p.id], cut)} />
      })}

      {/* One person at a time, picked from a list: their status and punch buttons. */}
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
          </div>
        ) : (
          <PersonPanel people={data.people} person={selected} onPick={pick} openWork={openWork} jobs={data.jobs} stages={data.stages}
            todayMs={todayMs(selected.id)} onIn={() => setPunch({ personIds: [selected.id] })}
            onOut={(e) => setOut(outList([e]))} />
        )}
      </section>

      {/* Open jobs: several can be open at once, each run stage by stage. */}
      <section aria-labelledby="jobs-h" className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 id="jobs-h" className="eyebrow mr-auto">{t('timer.openJobs')}</h2>
          <Link to="/admin/jobs/new" className={`${buttonBase} ${buttonSize(false)} ${buttonVariants.secondary}`}><PlusIcon size={18} />{t('jobs.new')}</Link>
        </div>
        {!data.jobs.length && <p className="card text-muted">{t('timer.noOpenJobs')}</p>}
        <ul className="grid gap-4 lg:grid-cols-2">
          {data.jobs.map((j) => {
            const open = data.open.filter((e) => e.jobId === j.id)
            return (
              <JobCard key={j.id} job={j} stages={data.stages.get(j.id) ?? []} open={open} people={data.people}
                onIn={(stageId) => setPunch({ jobId: j.id, stageId })} onOut={() => setOut(outList(open.filter((e) => e.kind === 'work')))}
                onWait={() => setWaitFor(j.id)} onFinish={() => setFinish(j)} onPhoto={(stageId) => setPhoto({ jobId: j.id, stageId })} />
            )
          })}
        </ul>
      </section>

      <PunchDialog open={!!punch} personIds={punch?.personIds} jobId={punch?.jobId} stageId={punch?.stageId} onClose={() => setPunch(null)} />
      <PunchOutDialog people={out} onClose={() => setOut(null)} />
      <SessionDialog open={manual} onClose={() => setManual(false)} />
      <PauseDialog open={!!waitFor} onClose={() => setWaitFor(null)}
        onPause={(id, note) => { if (waitFor) void repos.punch.setWaiting(waitFor, id, note); setWaitFor(null) }} />
      <ConfirmDialog open={!!finish} title={t('timer.finishJob')} message={t('timer.finishConfirm')} confirmLabel={t('timer.finishJob')}
        onCancel={() => setFinish(null)} onConfirm={() => { if (finish) void repos.punch.finish(finish.id); setFinish(null) }} />
      <Modal open={!!photo} title={t('photos.addToStage')} onClose={() => setPhoto(null)} footer={<Button onClick={() => setPhoto(null)}>{t('common.close')}</Button>}>
        {photo && <PhotoPicker big links={{ jobId: photo.jobId, jobStageId: photo.stageId }} onAdded={() => setPhoto(null)} />}
      </Modal>
    </section>
  )
}

function LateNotice({ name, cut, onCut }: { name: string; cut: number; onCut: () => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  return (
    <div role="alert" className="notice notice-warn flex-wrap items-center gap-3">
      <AlertIcon className="shrink-0 text-warn" />
      <p className="flex-1 font-medium">{t('punch.pastShift', { name, time: f.time(cut) })}</p>
      <Button mutates variant="primary" onClick={onCut}>{t('timer.cutAt', { time: f.time(cut) })}</Button>
    </div>
  )
}

function PersonPanel({ people, person, onPick, openWork, jobs, stages, todayMs, onIn, onOut }: {
  people: Person[]; person: Person; onPick: (id: string) => void; openWork: (pid: string) => TimeEntry | undefined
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
                <span className="text-muted"> · {t('punch.since', { time: f.time(entry.startAt) })}</span>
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

function JobCard({ job, stages, open, people, onIn, onOut, onWait, onFinish, onPhoto }: {
  job: Job; stages: JobStage[]; open: TimeEntry[]; people: Person[]
  onIn: (stageId?: string) => void; onOut: () => void; onWait: () => void; onFinish: () => void; onPhoto: (stageId?: string) => void
}) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const wait = open.find((e) => e.kind === 'pause')
  const crew = open.filter((e) => e.kind === 'work')
  const cur = stages.find((s) => s.status === 'active') ?? stages.find((s) => s.status === 'pending')
  const idx = cur ? stages.indexOf(cur) : -1
  const name = (pid?: string) => people.find((p) => p.id === pid)?.name ?? '—'
  const tone = wait ? 'border-accent/70' : crew.length ? 'border-ok/50' : 'border-border'
  const done = stages.filter((s) => s.status === 'done').length
  return (
    <li className={`flex flex-col overflow-hidden rounded-xl border bg-surface-2 shadow-panel ${tone}`}>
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
          {crew.length ? crew.map((e) => <span key={e.id} className="chip chip-ok">{name(e.personId)}</span>) : <span className="text-muted">{t('punch.nobody')}</span>}
        </p>
      </div>

      {/* Every stage, one by one: jump the crew there, finish it or take a photo of it. */}
      {job.timingMode === 'stages' && stages.length > 0 && (
        <ol aria-label={t('punch.stagesOf', { job: names.jobTitle(job) })} className="border-t border-border">
          {stages.map((s, i) => {
            const here = crew.filter((e) => e.jobStageId === s.id)
            const active = s.status === 'active'
            const isDone = s.status === 'done'
            const stageName = names.stage(s.stageTemplateId)
            return (
              <li key={s.id} className={`flex items-center gap-3 border-b border-border px-4 py-2 last:border-b-0 ${active ? 'bg-ok/[0.07]' : ''}`}>
                <span aria-hidden className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-bold ${isDone ? 'border-steel bg-steel text-surface-2' : active ? 'border-ok bg-ok text-on-ok' : 'border-border-strong text-muted'}`}>
                  {isDone ? <CheckIcon size={14} /> : active ? <PlayIcon size={12} /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-medium ${isDone ? 'text-muted' : ''}`}>{stageName}</p>
                  <p className="truncate text-xs text-muted">
                    {here.length ? `${here.map((e) => name(e.personId)).join(', ')} · ${t('punch.since', { time: f.time(Math.min(...here.map((e) => e.startAt))) })}` : t(`stageStatus.${s.status}`)}
                  </p>
                </div>
                <Button variant="ghost" icon={CameraIcon} className="min-h-14 shrink-0 px-3" onClick={() => onPhoto(s.id)} aria-label={`${t('punch.photo')}: ${stageName}`} />
                {active ? (
                  <Button mutates variant="go" icon={isLast(stages, i) ? CheckCircleIcon : NextIcon} className="min-h-14 shrink-0"
                    onClick={() => void repos.punch.nextStage(job.id)} aria-label={`${t('punch.finishStage')}: ${stageName}`}>
                    <span className="max-sm:sr-only">{t('punch.finishStage')}</span>
                  </Button>
                ) : (
                  <Button mutates variant="secondary" icon={crew.length ? SwitchIcon : PunchInIcon} className="min-h-14 shrink-0"
                    onClick={() => (crew.length ? void repos.punch.moveToStage(job.id, s.id) : onIn(s.id))}
                    aria-label={`${crew.length ? t('punch.moveHere') : t('punch.startHere')}: ${stageName}`}>
                    <span className="max-sm:sr-only">{crew.length ? t('punch.moveHere') : t('punch.startHere')}</span>
                  </Button>
                )}
              </li>
            )
          })}
        </ol>
      )}

      <div className="mt-auto grid grid-cols-2 gap-px border-t border-border bg-border">
        <Button big mutates variant="ghost" icon={PunchInIcon} className="rounded-none bg-surface-2 text-ok" onClick={() => onIn()}>{t('punch.in')}</Button>
        <Button big mutates variant="ghost" icon={PunchOutIcon} className="rounded-none bg-surface-2 text-alert" disabled={!crew.length} onClick={onOut}
          aria-label={t('punch.outAll')}>{t('punch.out')}</Button>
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

const isLast = (stages: JobStage[], i: number) => !stages.slice(i + 1).some((s) => s.status !== 'done')
