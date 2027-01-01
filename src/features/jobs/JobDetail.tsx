import { useState, type ReactNode } from 'react'
import { ChecklistIcon, ClockIcon, QrIcon, CameraIcon, CheckCircleIcon, CheckIcon, CircleIcon, CogIcon, HourglassIcon, NextIcon, PencilIcon, PlayIcon, PlusIcon, CopyIcon, BackIcon, TrashIcon, ReopenIcon, UndoIcon, UsersIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { Job, TimeEntry } from '../../domain/types'
import { dayKey, formatHours } from '../../domain/time'
import { effectiveMs, elapsedEffective, sumWork, waitingMs } from '../../domain/worktime'
import { calendarDaysBetween, workingDaysBetween } from '../../domain/schedule'
import { estimate } from '../../domain/stats'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useSettings } from '../../stores/settingsStore'
import { BackLink } from '../../ui/BackLink'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { StatusBadge } from '../../ui/StatusBadge'
import { SessionDialog } from './SessionDialog'
import { AuditTrail } from './AuditTrail'
import { Collapsible, SectionList } from '../../ui/Collapsible'
import { isComplete } from '../../data/punchService'
import { JobExtras } from './JobExtras'
import { MeasuresPanel } from '../measures/MeasuresPanel'
import { ArrivalPanel } from '../torque/ArrivalPanel'
import { PunchDialog } from '../punch/PunchDialog'
import { punch as guard } from '../punch/guard'
import { StageActions, stageButton } from '../punch/StageActions'
import { PauseDialog } from '../timer/PauseDialog'
import { PinCheckDialog } from '../lock/PinCheckDialog'
import { PhotoGallery } from '../photos/PhotoGallery'
import { FinishJobDialog } from './FinishJobDialog'
import { JobActions } from './JobActions'
import { isFinished } from '../../data/sendState'
import { PartsPanel } from '../parts/PartsPanel'
import { PassJobDialog } from '../handoff/HandoffDialogs'
import { ActionMenu, MenuItem } from '../../ui/ActionMenu'
import { AddOrder } from './OrderNumber'
import { SplitOrder } from './SplitOrder'
import { SameWork } from './SameWork'
import { SideTabs, useSides } from './OrderSides'
import { useDevice } from '../../ui/useDevice'
import { DeletedQuestion } from '../sync/DeletedByTech'
import { WorkingNow } from '../sync/WorkingNow'
import { HelpTeamDialog, useOtherTeams } from '../sync/HelpTeam'
import { HelpChip } from '../../ui/HelpChip'
import { entryHelp, jobHelp } from '../../domain/help'

export function JobDetail() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const nav = useNavigate()
  /**
   * "Save and back to jobs" (1.31, list since 1.32): everything on this page saves as it changes; fields that save when
   * you leave them (test conditions, notes…) are saved by taking the focus away first. Then the jobs list.
   */
  const saveAndHome = () => {
    const el = document.activeElement
    if (el instanceof HTMLElement) el.blur()
    // The blur handlers start their writes now; they finish on their own after the page changes.
    setTimeout(() => nav('/admin/jobs'), 0)
  }
  const f = useFormat()
  const sides = useSides(useLiveQuery(() => db.jobs.get(id), [id]))
  const now = useNow(30_000)
  const names = useNames()
  const { tech, owner } = useDevice()
  const lead = useSettings((s) => s.settings.deviceRole === 'lead')
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [sessionOpen, setSessionOpen] = useState(false)
  const [punchOpen, setPunchOpen] = useState(false)
  const [photoStage, setPhotoStage] = useState<string | null>(null)
  const [editEntry, setEditEntry] = useState<TimeEntry | undefined>()
  const [delJob, setDelJob] = useState(false)
  const [delEntry, setDelEntry] = useState<TimeEntry | null>(null)
  const [pass, setPass] = useState<Job[] | null>(null)
  const [waitOpen, setWaitOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const teams = useOtherTeams()
  const [finishOpen, setFinishOpen] = useState(false)

  const data = useLiveQuery(async () => {
    const job = await db.jobs.get(id)
    if (!job) return null
    return {
      job,
      stages: await repos.jobs.stages(id),
      entries: await repos.jobs.entries(id),
      items: await repos.jobs.items(id),
      people: await db.people.toArray(),
      photos: (await db.photos.where('jobId').equals(id).toArray()).filter((p) => !p.deletedAt),
      open: (await repos.punch.openEntries()).filter((e) => e.jobId === id),
      undo: await repos.punch.lastUndoable(),
      all: { jobs: await db.jobs.toArray(), stages: [], entries: await db.timeEntries.toArray(), people: await db.people.toArray() },
    }
  }, [id])

  if (data === undefined) return null
  if (data === null || data.job.deletedAt) return <p>{t('jobs.notFound')}</p>
  const { job, stages, entries, items, people, open } = data
  const crew = open.filter((e) => e.kind === 'work')
  const waiting = open.find((e) => e.kind === 'pause')
  const cur = stages.find((s) => s.status === 'active') ?? stages.find((s) => s.status === 'pending')
  const closed = job.status === 'done' || job.status === 'shipped'
  /** Technicians who finished their part of a job that is still open here (1.42). */
  const partsDone = closed ? [] : [...new Set(Object.values(job.sources ?? {}).filter((s) => s.who && (s.fields.status === 'done' || s.fields.status === 'shipped')).map((s) => s.who!))]
  const customer = names.customer(job.customerId)
  const title = names.jobTitle(job)
  const person = (pid?: string) => people.find((p) => p.id === pid)?.name ?? '—'
  const isWork = (e: TimeEntry) => e.kind === 'work'
  const work = sumWork(entries, now, schedule, isWork)
  const manHours = work.ordinary + work.extra
  const wait = entries.filter((e) => e.kind === 'pause' && !e.deletedAt).reduce((a, e) => a + waitingMs(e, now, schedule), 0)
  const crewSize = new Set(entries.filter((e) => isWork(e) && !e.deletedAt).map((e) => e.personId ?? '·')).size
  const first = entries[0]?.startAt
  const last = entries.length ? Math.max(...entries.map((e) => e.endAt ?? now)) : undefined
  const est = estimate({ ...data.all, schedule, jobs: data.all.jobs.filter((j) => j.id !== job.id) }, job.jobTypeId, job.modelId, job.quantity, now)
  const h = (ms: number) => formatHours(ms, f.locale)

  const byDay = new Map<string, TimeEntry[]>()
  for (const e of entries) (byDay.get(dayKey(e.startAt)) ?? byDay.set(dayKey(e.startAt), []).get(dayKey(e.startAt))!).push(e)

  const tile = (label: string, value: ReactNode) => (
    <div className="rounded-lg border border-border bg-surface p-3">
      <p className="eyebrow">{label}</p>
      <p className="readout mt-1 max-sm:text-base sm:text-lg">{value}</p>
    </div>
  )

  return (
    <div className="space-y-4">
      <div>
        <div className="-mt-2 flex items-center justify-between gap-2">
          <BackLink to="/admin/jobs" onClick={(e) => { e.preventDefault(); saveAndHome() }}>{t('nav.jobs')}</BackLink>
          {/* 1.50: what is seldom used. The page keeps one big button and three small ones (JobActions). */}
          <ActionMenu title={[customer, job.orderNumber].filter(Boolean).join(' · ') || title}>
            <MenuItem icon={PencilIcon} to={`/admin/jobs/${job.id}/edit`}>{t('common.edit')}</MenuItem>
            {!closed && <>
              {lead && <MenuItem icon={PlayIcon} onClick={() => setPunchOpen(true)}>{t('punch.punchIn')}</MenuItem>}
              {!waiting && <MenuItem icon={HourglassIcon} onClick={() => setWaitOpen(true)}>{t('punch.setWaiting')}</MenuItem>}
              <MenuItem icon={CheckCircleIcon} onClick={() => setFinishOpen(true)}>{t('timer.finishJob')}</MenuItem>
            </>}
            {data.undo && <MenuItem icon={UndoIcon} onClick={() => void repos.punch.undo()}>{t('timer.undo')}</MenuItem>}
            {closed && <MenuItem icon={ReopenIcon} onClick={() => void repos.jobs.update(job.id, { status: 'in_progress', closedAt: undefined, shippedAt: undefined })}>{t('jobs.reopen')}</MenuItem>}
            {tech && owner && !closed && <MenuItem icon={QrIcon} onClick={() => setPass((sides ?? [job]).filter((j) => !isFinished(j)))}>{t('handoff.pass')}</MenuItem>}
            {(teams.length > 0 || job.help) && <MenuItem icon={UsersIcon} onClick={() => setHelpOpen(true)}>{t(job.help ? 'help.change' : 'help.title')}</MenuItem>}
            <MenuItem icon={CopyIcon} to={`/admin/jobs/new?from=${job.id}`}>{t('jobs.duplicate')}</MenuItem>
            <MenuItem icon={TrashIcon} danger onClick={() => setDelJob(true)}>{t('common.delete')}</MenuItem>
          </ActionMenu>
        </div>
        {/* The customer and the order tell one job from another; many share the same pieces. */}
          <h1 className={`break-words text-2xl font-bold tracking-tight ${customer ? '' : 'text-muted'}`}>{customer || t('jobs.noCustomer')}</h1>
        <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className={job.orderNumber ? 'font-mono text-lg font-semibold' : 'text-muted'}>{job.orderNumber || t('jobs.noOrder')}</p>
          <StatusBadge job={job} />
        </div>
        <p className="break-words text-muted" data-testid="job-pieces">{title}</p>
        <div className="mt-2 flex flex-wrap gap-2 empty:hidden"><AddOrder job={job} />{sides && <SplitOrder sides={sides} />}</div>
        <div className="mt-2 flex flex-wrap gap-2 empty:hidden">{jobHelp(job).map((h) => <HelpChip key={`${h.from}|${h.to}`} help={h} />)}</div>
        {crew.length > 0 && !owner && (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm"><UsersIcon size={16} className="text-muted" />{crew.map((e) => <span key={e.id} className="chip chip-ok">{person(e.personId)}</span>)}</p>
        )}
        {lead && <WorkingNow jobs={[job]} />}
        {partsDone.length > 0 && <p className="mt-1 text-sm" data-testid="parts-done">{t('jobs.partsDone', { names: new Intl.ListFormat(f.locale).format(partsDone) })}</p>}
      </div>
      {lead && <DeletedQuestion job={job} crew={[...new Set(entries.filter((e) => isWork(e) && !e.deletedAt).map((e) => person(e.personId)))]} />}
      <HelpTeamDialog open={helpOpen} value={job.help} submit={t('common.save')} onClose={() => setHelpOpen(false)} onPick={(help) => void repos.jobs.update(job.id, { help })} />
      {sides && sides.length > 1 && <SideTabs sides={sides} value={job.id} now={now} onPick={(x) => nav(`/admin/jobs/${x}`, { replace: true })} />}

      <JobActions key={job.id} job={job} stages={stages} crew={crew} person={person} waiting={waiting} sides={sides} onFinish={() => setFinishOpen(true)} />

      <SameWork job={job} />

      <SectionList>
      {stages.length > 0 && (
        <Collapsible id="job.stages" icon={ChecklistIcon} title={t('admin.stages')}
          summary={[t('checklists.progress', { done: stages.filter(isComplete).length, total: stages.length }), cur && (cur.status === 'active' ? names.stage(cur.stageTemplateId) : t('jobs.nextStage', { stage: names.stage(cur.stageTemplateId) }))].filter(Boolean).join(' · ')}>
          <ol className="divide-y divide-border">
            {stages.map((s, i) => {
              const list = entries.filter((e) => isWork(e) && !e.deletedAt && e.jobStageId === s.id)
              const mh = list.reduce((a, e) => a + effectiveMs(e, now, schedule), 0)
              const perPerson = new Map<string, number>()
              for (const e of list) perPerson.set(e.personId ?? '', (perPerson.get(e.personId ?? '') ?? 0) + effectiveMs(e, now, schedule))
              const nPhotos = data.photos.filter((p) => p.jobStageId === s.id).length
              return (
                <li key={s.id} className="py-2">
                  <div className="flex items-center gap-3">
                    <span className="w-6 shrink-0 font-mono text-sm text-muted">{String(i + 1).padStart(2, '0')}</span>
                    <span className="min-w-0 flex-1 break-words font-medium">{names.stage(s.stageTemplateId)}</span>
                    <span className={`chip shrink-0 ${s.status === 'done' ? 'chip-ok' : s.status === 'active' ? 'chip-warn' : 'chip-neutral'}`}>{s.status === 'done' ? <CheckIcon size={13} /> : s.status === 'active' ? <CogIcon size={13} /> : s.status === 'skipped' ? <NextIcon size={13} /> : <CircleIcon size={13} />}{t(`stageStatus.${s.status}`)}</span>
                  </div>
                  <div className="ml-9 flex items-center justify-between gap-3">
                    <span className="font-mono text-sm tabular-nums" title={t('jobs.stageHoursHelp')}>
                      {h(elapsedEffective(list, now, schedule))}<span className="text-muted"> · {h(mh)} HH</span>
                    </span>
                    <label className="flex min-h-11 shrink-0 items-center gap-2 text-sm">
                      <input type="checkbox" checked={s.excludeFromStats} onChange={(e) => void repos.jobs.updateStage(s.id, { excludeFromStats: e.target.checked })} />
                      {t('jobs.excludeStage')}
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:ml-9">
                    <p className="flex min-w-0 flex-1 items-start gap-2 text-sm text-muted max-sm:ml-9 max-sm:basis-[calc(100%-2.25rem)]">
                      <UsersIcon size={15} className="mt-0.5" />
                      <span className="min-w-0 break-words">{perPerson.size ? [...perPerson].map(([pid, ms]) => `${person(pid)} ${h(ms)}`).join(' · ')
                        : s.status === 'done' && s.byOther ? `${t('quick.byOtherDone', { name: s.byOther.name || t('quick.someone') })} · ${t('quick.noTime')}` : t('punch.nobody')}</span>
                    </p>
                    {/* One line of buttons, all of the same size. */}
                    <div className="flex items-center gap-1 max-sm:w-full">
                      <Button icon={CameraIcon} aria-expanded={photoStage === s.id} onClick={() => setPhotoStage(photoStage === s.id ? null : s.id)}
                        className={`${stageButton} ${photoStage === s.id ? 'border-accent' : ''}`}>
                        {t('jobs.stagePhotosButton', { count: nPhotos })}
                      </Button>
                      <StageActions jobId={job.id} stage={s} stages={stages} people={people} here={crew.filter((e) => e.jobStageId === s.id)}
                        suggestIn={!closed && s.id === cur?.id && !crew.length} />
                    </div>
                  </div>
                  {photoStage === s.id && (
                    <div className="ml-9 mt-2 rounded-lg border border-border bg-surface p-3">
                      <PhotoGallery links={{ jobId: job.id, jobStageId: s.id }} title={t('jobs.stagePhotosTitle', { stage: names.stage(s.stageTemplateId) })} />
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </Collapsible>
      )}

      <ArrivalPanel job={job} />
      <MeasuresPanel key={`m${job.id}`} job={job} />

      <JobExtras job={job} stages={stages} />

      {/* Hours and the sessions they come from (one section since 1.50): three numbers in sight, the rest folded. */}
      <Collapsible id="job.hours" icon={ClockIcon} title={t('jobs.hoursTitle')} summary={h(manHours)}>
        <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 max-sm:[&>:last-child]:col-span-2">
          {tile(t('jobs.manHours'), h(manHours))}
          {tile(t('jobs.waitHours'), h(wait))}
          {tile(t('jobs.workingDays'), first && last ? `${workingDaysBetween(first, last, schedule)} / ${calendarDaysBetween(first, last)}` : 0)}
        </div>
        <details>
          <summary className="more text-sm text-muted">{t('jobs.moreHours')}</summary>
          <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3 max-md:[&>:nth-last-child(-n+2)]:col-span-2">
            {tile(t('jobs.perPiece'), h(manHours / job.quantity))}
            {tile(t('jobs.extraHours'), h(work.extra))}
            {tile(t('jobs.crew'), crewSize)}
            {!job.receivedUnknown && tile(t('jobs.receivedAt'), f.date(job.receivedAt))}
            {tile(t('jobs.firstSession'), first ? f.dateTime(first) : '—')}
            {tile(t('jobs.lastSession'), last ? f.dateTime(last) : '—')}
          </div>
          <p className="mt-2 text-sm text-muted">{t('jobs.hoursHelp')}</p>
          {est.source !== 'none' && (
            <p className="text-sm text-muted">{t('stats.estimateLine', { estimate: h(est.estimate), low: h(est.low), high: h(est.high), n: est.basedOn })}</p>
          )}
          <div className="mt-2 flex flex-wrap gap-x-4">
            {(['isRework', 'excludeFromStats'] as const).map((k) => (
              <label key={k} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="h-5 w-5" checked={job[k]} onChange={(e) => void repos.jobs.update(job.id, { [k]: e.target.checked })} />
                {t(`jobs.${k}`)}
              </label>
            ))}
          </div>
        </details>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">{t('sessions.title')}</h3>
            {/* Work sessions and waits are counted apart, as the list shows them. */}
            {entries.length > 0 && <p className="text-sm text-muted" data-testid="session-count">{[
              t('sessions.count', { count: entries.filter((e) => e.kind === 'work').length }),
              entries.some((e) => e.kind === 'pause') && t('sessions.waitCount', { count: entries.filter((e) => e.kind === 'pause').length }),
            ].filter(Boolean).join(' · ')}</p>}
          </div>
          <Button icon={PlusIcon} onClick={() => { setEditEntry(undefined); setSessionOpen(true) }}>{t('sessions.add')}</Button>
        </div>
        {!entries.length && <p className="text-muted">{t('sessions.none')}</p>}
        {[...byDay.entries()].map(([day, list]) => (
          <div key={day} className="mt-3">
            <p className="text-sm font-semibold">{f.weekday(list[0]!.startAt)} · {t('sessions.dayTotal', { hours: formatHours(list.filter(isWork).reduce((a, e) => a + effectiveMs(e, now, schedule), 0), f.locale) })}</p>
            <ul className="mt-1 divide-y divide-border rounded-lg border border-border">
              {list.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                  <span className={`chip ${e.kind === 'work' ? 'chip-ok' : 'chip-warn'}`}>
                    {e.kind === 'work' ? <><CogIcon size={13} />{person(e.personId)}</> : <><HourglassIcon size={13} />{names.reason(e.pauseReasonId)}</>}
                  </span>
                  <span className="font-mono tabular-nums">{f.time(e.startAt)} – {e.endAt ? f.time(e.endAt) : t('sessions.running')}</span>
                  {e.endAt && dayKey(e.endAt) !== day && <span className="text-xs text-muted">({f.date(e.endAt)})</span>}
                  <span className="tabular-nums text-muted">{h(e.kind === 'work' ? effectiveMs(e, now, schedule) : waitingMs(e, now, schedule))}</span>
                  <HelpChip help={entryHelp(e, job)} />
                  {e.overtime && <span className="chip chip-warn">{t('punch.overtimeTag')}</span>}
                  {e.jobStageId && <span className="text-muted">{names.stage(stages.find((s) => s.id === e.jobStageId)?.stageTemplateId)}</span>}
                  {e.source === 'manual' && <span className="inline-flex items-center gap-1 text-xs text-muted"><PencilIcon size={12} />{t('sessions.manual')}</span>}
                  {e.note && <span className="w-full text-muted">“{e.note}”</span>}
                  <span className="ml-auto flex gap-1">
                    <Button variant="ghost" onClick={() => { setEditEntry(e); setSessionOpen(true) }}>{t('common.edit')}</Button>
                    <Button variant="ghost" className="!text-alert" onClick={() => setDelEntry(e)}>{t('common.delete')}</Button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        </div>
      </Collapsible>

      <PartsPanel jobId={job.id} />
      <AuditTrail jobId={job.id} />
      </SectionList>

      {items.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">{t('jobs.items')}</h2>
          <ul className="space-y-1">
            {items.map((it, i) => (
              <li key={it.id} className="flex flex-wrap items-center gap-3">
                <span className="text-muted">{i + 1}.</span>
                <span className="font-medium">{it.serialNumber || '—'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {job.notes && (
        <section className="card">
          <h2 className="mb-2 font-semibold">{t('jobs.notes')}</h2>
          <p className="whitespace-pre-wrap">{job.notes}</p>
        </section>
      )}

      <div className="flex justify-end">
        <Button className="max-sm:w-full" icon={BackIcon} onClick={saveAndHome}>{t('jobs.saveAndHome')}</Button>
      </div>

      <SessionDialog open={sessionOpen} jobId={job.id} entry={editEntry} onClose={() => setSessionOpen(false)} />
      <PunchDialog open={punchOpen} jobId={job.id} onClose={() => setPunchOpen(false)} />
      <PassJobDialog jobs={pass} from={owner?.name ?? ''} onClose={() => setPass(null)} />
      <PauseDialog open={waitOpen} onClose={() => setWaitOpen(false)} onPause={(rid, note) => { void guard.wait(job.id, rid, note); setWaitOpen(false) }} />
      <FinishJobDialog jobId={finishOpen ? job.id : null} onClose={() => setFinishOpen(false)} />
      <PinCheckDialog open={delJob} requirePin title={t('jobs.deleteTitle')} message={t('jobs.deleteMessage')}
        onCancel={() => setDelJob(false)} onOk={async () => { setDelJob(false); await repos.jobs.remove(job.id); nav('/admin/jobs') }} />
      <ConfirmDialog open={!!delEntry} danger title={t('sessions.deleteTitle')} message={t('sessions.deleteMessage')} confirmLabel={t('common.delete')}
        onCancel={() => setDelEntry(null)} onConfirm={async () => { if (delEntry) await repos.entries.remove(delEntry.id); setDelEntry(null) }} />
    </div>
  )
}
