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
  AlertIcon, ArrowIcon, CameraIcon, CheckCircleIcon, HourglassIcon, NextIcon, PencilIcon, PlayIcon, PlusIcon,
  PunchInIcon, PunchOutIcon, SwitchIcon, UndoIcon, UsersIcon,
} from '../../ui/icons'
import { Modal } from '../../ui/Modal'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { PauseDialog } from '../../features/timer/PauseDialog'
import { PunchDialog } from '../../features/punch/PunchDialog'
import { SessionDialog } from '../../features/jobs/SessionDialog'
import { PhotoPicker } from '../../features/photos/PhotoPicker'
import { QuickAddPerson } from '../../features/people/QuickAddPerson'

interface Board {
  people: Person[]
  jobs: Job[]
  stages: Map<string, JobStage[]>
  open: TimeEntry[]
  today: TimeEntry[]
}

/**
 * Punch board for the area lead: who is on which job and stage, punch in/out for each
 * person, put jobs on hold, move stages and capture time by hand. No running clock.
 */
export function WorkView() {
  const { t } = useTranslation()
  const now = useNow(60_000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [punch, setPunch] = useState<{ personIds?: string[]; jobId?: string } | null>(null)
  const [manual, setManual] = useState(false)
  const [waitFor, setWaitFor] = useState<string | null>(null)
  const [finish, setFinish] = useState<Job | null>(null)
  const [photo, setPhoto] = useState<{ jobId: string; stageId?: string } | null>(null)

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

      {/* People: one card per person with their current job and stage. */}
      <section aria-labelledby="people-h" className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 id="people-h" className="eyebrow mr-auto flex items-center gap-2"><UsersIcon size={15} />{t('punch.people')}</h2>
          <Link to="/admin/people" className="text-sm text-muted underline-offset-4 hover:underline">{t('punch.managePeople')}</Link>
        </div>
        {!data.people.length ? (
          <div className="card space-y-3">
            <p>{t('punch.noPeople')}</p>
            <QuickAddPerson />
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {data.people.map((p) => {
              const e = openWork(p.id)
              const job = e && data.jobs.find((j) => j.id === e.jobId)
              const stage = e?.jobStageId ? data.stages.get(e.jobId)?.find((s) => s.id === e.jobStageId) : undefined
              return (
                <PersonCard key={p.id} person={p} entry={e} job={job} stage={stage} todayMs={todayMs(p.id)}
                  onIn={() => setPunch({ personIds: [p.id] })} onOut={() => void repos.punch.punchOut([p.id])} />
              )
            })}
          </ul>
        )}
      </section>

      {/* Open jobs: several can be open at once, each with its crew, stage and hold state. */}
      <section aria-labelledby="jobs-h" className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 id="jobs-h" className="eyebrow mr-auto">{t('timer.openJobs')}</h2>
          <Link to="/admin/jobs/new" className={`${buttonBase} ${buttonSize(false)} ${buttonVariants.secondary}`}><PlusIcon size={18} />{t('jobs.new')}</Link>
        </div>
        {!data.jobs.length && <p className="card text-muted">{t('timer.noOpenJobs')}</p>}
        <ul className="grid gap-3 lg:grid-cols-2">
          {data.jobs.map((j) => (
            <JobCard key={j.id} job={j} stages={data.stages.get(j.id) ?? []} open={data.open.filter((e) => e.jobId === j.id)} people={data.people}
              onIn={() => setPunch({ jobId: j.id })} onWait={() => setWaitFor(j.id)} onFinish={() => setFinish(j)}
              onPhoto={(stageId) => setPhoto({ jobId: j.id, stageId })} />
          ))}
        </ul>
      </section>

      <PunchDialog open={!!punch} personIds={punch?.personIds} jobId={punch?.jobId} onClose={() => setPunch(null)} />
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

function PersonCard({ person, entry, job, stage, todayMs, onIn, onOut }: {
  person: Person; entry?: TimeEntry; job?: Job; stage?: JobStage; todayMs: number; onIn: () => void; onOut: () => void
}) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const working = !!entry
  return (
    <li className={`overflow-hidden rounded-xl border bg-surface-2 shadow-panel ${working ? 'border-ok/50' : 'border-border'}`}>
      <div className="flex items-start gap-3 p-4">
        <span aria-hidden className="relative mt-1.5 flex h-3 w-3 shrink-0">
          {working && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-50 motion-reduce:hidden" />}
          <span className={`relative inline-flex h-3 w-3 rounded-full ${working ? 'bg-ok' : 'border-2 border-steel'}`} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="truncate text-lg font-bold">{person.name}</span>
            <span className="text-xs text-muted">{t(`people.roles.${person.role}`)}</span>
          </p>
          {working && job ? (
            <p className="mt-0.5 text-sm">
              <span className="font-medium text-ok">{t('punch.working')}</span>{' · '}
              <Link to={`/admin/jobs/${job.id}`} className="underline-offset-4 hover:underline">{names.jobTitle(job)}</Link>
              {stage && <> · {names.stage(stage.stageTemplateId)}</>}
              <span className="text-muted"> · {t('punch.since', { time: f.time(entry.startAt) })}</span>
              {entry.overtime && <span className="chip chip-warn ml-2">{t('punch.overtimeTag')}</span>}
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-muted">{t('punch.free')}</p>
          )}
          <p className="readout mt-1 text-xs text-muted">{t('punch.today', { hours: formatHours(todayMs, f.locale) })}</p>
        </div>
      </div>
      <div className={`grid gap-px border-t border-border bg-border ${working ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {working ? (
          <>
            <Button big mutates variant="ghost" icon={SwitchIcon} className="rounded-none bg-surface-2" onClick={onIn} aria-label={`${t('punch.change')}: ${person.name}`}>{t('punch.change')}</Button>
            <Button big mutates variant="ghost" icon={PunchOutIcon} className="rounded-none bg-surface-2 text-alert" onClick={onOut} aria-label={`${t('punch.out')}: ${person.name}`}>{t('punch.out')}</Button>
          </>
        ) : (
          <Button big mutates variant="ghost" icon={PunchInIcon} className="rounded-none bg-surface-2 text-ok" onClick={onIn} aria-label={`${t('punch.in')}: ${person.name}`}>{t('punch.in')}</Button>
        )}
      </div>
    </li>
  )
}

function JobCard({ job, stages, open, people, onIn, onWait, onFinish, onPhoto }: {
  job: Job; stages: JobStage[]; open: TimeEntry[]; people: Person[]
  onIn: () => void; onWait: () => void; onFinish: () => void; onPhoto: (stageId?: string) => void
}) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const wait = open.find((e) => e.kind === 'pause')
  const crew = open.filter((e) => e.kind === 'work')
  const cur = stages.find((s) => s.status === 'active') ?? stages.find((s) => s.status === 'pending')
  const idx = cur ? stages.indexOf(cur) : -1
  const tone = wait ? 'border-accent/70' : crew.length ? 'border-ok/50' : 'border-border'
  return (
    <li className={`flex flex-col overflow-hidden rounded-xl border bg-surface-2 shadow-panel ${tone}`}>
      {wait && (
        <p className="flex flex-wrap items-center gap-2 border-b border-accent/40 bg-accent/15 px-4 py-2 text-sm font-semibold text-warn">
          <HourglassIcon size={16} className="shrink-0" />
          {t('punch.waiting', { reason: names.reason(wait.pauseReasonId) })}
          <span className="font-normal text-muted">· {t('punch.since', { time: f.dateTime(wait.startAt) })}</span>
        </p>
      )}
      <div className="flex-1 space-y-3 p-4">
        <div>
          <Link to={`/admin/jobs/${job.id}`} className="group inline-flex max-w-full items-center gap-1.5 text-lg font-bold">
            <span className="truncate underline-offset-4 group-hover:underline">{names.jobTitle(job)}</span>
            <ArrowIcon size={18} className="shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
          <p className="text-sm text-muted">
            {job.orderNumber && <><span className="font-mono">{job.orderNumber}</span> · </>}
            {t(`status.${job.status}`)}
          </p>
        </div>
        {cur && (
          <div>
            <p className="text-sm">
              <span className="text-muted">{t('timer.stageOf', { n: idx + 1, total: stages.length })}:</span>{' '}
              <b className="font-semibold">{names.stage(cur.stageTemplateId)}</b>
            </p>
            <ol className="mt-2 flex gap-1" aria-hidden>
              {stages.map((s, i) => (
                <li key={s.id} className={`h-1.5 flex-1 rounded-full ${i === idx ? (crew.length ? 'bg-ok' : 'bg-accent') : s.status === 'done' ? 'bg-steel' : 'bg-surface-3'}`} />
              ))}
            </ol>
          </div>
        )}
        <p className="flex flex-wrap items-center gap-1.5 text-sm">
          <UsersIcon size={15} className="text-muted" />
          {crew.length ? crew.map((e) => (
            <span key={e.id} className="chip chip-ok">{people.find((p) => p.id === e.personId)?.name ?? '—'}</span>
          )) : <span className="text-muted">{t('punch.nobody')}</span>}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-px border-t border-border bg-border">
        <Button big mutates variant="ghost" icon={PunchInIcon} className="rounded-none bg-surface-2 text-ok" onClick={onIn}>{t('punch.in')}</Button>
        {wait ? (
          <Button big mutates variant="ghost" icon={PlayIcon} className="rounded-none bg-surface-2" onClick={() => void repos.punch.endWaiting(job.id)}>{t('punch.endWaiting')}</Button>
        ) : (
          <Button big mutates variant="ghost" icon={HourglassIcon} className="rounded-none bg-surface-2" onClick={onWait}>{t('punch.setWaiting')}</Button>
        )}
        {job.timingMode === 'stages' && cur ? (
          <Button big mutates variant="ghost" icon={NextIcon} className="rounded-none bg-surface-2" onClick={() => void repos.punch.nextStage(job.id)}>
            {idx >= stages.length - 1 ? t('timer.finishLastStage') : t('timer.nextStage')}
          </Button>
        ) : (
          <Button big mutates variant="ghost" icon={CheckCircleIcon} className="rounded-none bg-surface-2" onClick={onFinish}>{t('timer.finishJob')}</Button>
        )}
        <Button big mutates variant="ghost" icon={CameraIcon} className="rounded-none bg-surface-2" onClick={() => onPhoto(cur?.id)}>{t('punch.photo')}</Button>
      </div>
    </li>
  )
}
