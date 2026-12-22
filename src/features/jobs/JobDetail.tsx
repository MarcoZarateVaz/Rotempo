import { useState, type ReactNode } from 'react'
import { CameraIcon, CheckCircleIcon, CheckIcon, CircleIcon, CogIcon, HourglassIcon, NextIcon, PencilIcon, PlayIcon, PlusIcon, PunchInIcon, PunchOutIcon, PackageCheckIcon, CopyIcon, BackIcon, MoreIcon, TrashIcon, ReopenIcon, UndoIcon, UsersIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { TimeEntry } from '../../domain/types'
import { dayKey, formatHours } from '../../domain/time'
import { effectiveMs, elapsedEffective, sumWork, waitingMs } from '../../domain/worktime'
import { calendarDaysBetween, workingDaysBetween } from '../../domain/schedule'
import { estimate } from '../../domain/stats'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { StatusBadge } from '../../ui/StatusBadge'
import { SessionDialog } from './SessionDialog'
import { AuditTrail } from './AuditTrail'
import { Collapsible } from '../../ui/Collapsible'
import { isComplete } from '../../data/punchService'
import { JobExtras } from './JobExtras'
import { ArrivalPanel } from '../torque/ArrivalPanel'
import { PunchDialog } from '../punch/PunchDialog'
import { PunchOutDialog } from '../punch/PunchOutDialog'
import { punch as guard } from '../punch/guard'
import { StageActions } from '../punch/StageActions'
import { PauseDialog } from '../timer/PauseDialog'
import { PinCheckDialog } from '../lock/PinCheckDialog'
import { PhotoGallery } from '../photos/PhotoGallery'
import { JobPdfButtons } from '../reports/JobPdfButtons'
import { FinishJobDialog } from './FinishJobDialog'
import { ShareJobButton } from './ShareJob'
import { AddOrder } from './OrderNumber'
import { SplitOrder } from './SplitOrder'
import { SameWork } from './SameWork'
import { SideTabs, useSides } from './OrderSides'
import { OrderPdfButtons } from '../reports/OrderPdfButtons'
import { useDevice } from '../../ui/useDevice'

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
  const { tech } = useDevice()
  const { workSchedule: schedule, dataMode } = useSettings((s) => s.settings)
  const [sessionOpen, setSessionOpen] = useState(false)
  const [punchOpen, setPunchOpen] = useState(false)
  const [photoStage, setPhotoStage] = useState<string | null>(null)
  const [editEntry, setEditEntry] = useState<TimeEntry | undefined>()
  const [delJob, setDelJob] = useState(false)
  const [delEntry, setDelEntry] = useState<TimeEntry | null>(null)
  const [outOpen, setOutOpen] = useState(false)
  const [waitOpen, setWaitOpen] = useState(false)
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
      <p className="text-xs uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
    </div>
  )

  return (
    <div className="space-y-4">
      {sides && sides.length > 1 && <SideTabs sides={sides} value={job.id} now={now} onPick={(x) => nav(`/admin/jobs/${x}`, { replace: true })} />}
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">{names.jobTitle(job)}</h1>
          <p className="text-muted">
            {[job.orderNumber || t('jobs.noOrder'), names.customer(job.customerId), job.receivedUnknown ? '' : t('jobs.receivedOn', { date: f.date(job.receivedAt) })].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2"><StatusBadge job={job} now={now} /><AddOrder job={job} />{sides && <SplitOrder sides={sides} />}</div>
          {partsDone.length > 0 && <p className="mt-1 text-sm" data-testid="parts-done">{t('jobs.partsDone', { names: new Intl.ListFormat(f.locale).format(partsDone) })}</p>}
        </div>
        {/* 1.40 (S3): three actions in sight; sharing the file, duplicating and deleting live in the ⋯ menu. */}
        <div className="flex flex-wrap gap-2">
          <Button mutates variant="go" icon={PunchInIcon} onClick={() => setPunchOpen(true)}>{t('punch.punchIn')}</Button>
          <Link to={`/admin/jobs/${job.id}/edit`} className="min-h-11 inline-flex items-center rounded-lg border border-border bg-surface-2 px-4 text-sm">{t('common.edit')}</Link>
          <JobPdfButtons jobId={job.id} title={names.jobTitle(job)} />
          {tech && <ShareJobButton job={job} title={names.jobTitle(job)} />}
          <details className="group relative">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-border bg-surface-2 px-4 text-sm [&::-webkit-details-marker]:hidden">
              <MoreIcon size={18} aria-hidden />{t('jobs.more')}
            </summary>
            <div className="absolute right-0 z-20 mt-2 flex w-64 flex-col gap-2 rounded-lg border border-border bg-surface p-2 shadow-lg max-sm:left-0 max-sm:right-auto">
              {!tech && <ShareJobButton job={job} title={names.jobTitle(job)} />}
              <Link to={`/admin/jobs/new?from=${job.id}`} className="min-h-11 inline-flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-4 text-sm"><CopyIcon size={18} aria-hidden />{t('jobs.duplicate')}</Link>
              <Button mutates className="!text-alert" icon={TrashIcon} onClick={() => setDelJob(true)}>{t('common.delete')}</Button>
            </div>
          </details>
          <OrderPdfButtons job={job} />
          <Link to={`/admin/jobs/${job.id}/report`} className="inline-flex min-h-11 basis-full items-center text-sm text-muted underline underline-offset-4 hover:text-text">{t('jobs.pdfMore')}</Link>
        </div>
      </div>

      <SameWork job={job} />

      {/* Same punch actions as the work board. */}
      <section className="card space-y-3" aria-label={t('work.title')}>
        {waiting && (
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-warn">
            <HourglassIcon size={16} className="shrink-0" />
            {t('punch.waiting', { reason: names.reason(waiting.pauseReasonId) })}
            <span className="font-normal text-muted">· {t('punch.since', { time: f.dateTime(waiting.startAt) })}</span>
          </p>
        )}
        <p className="flex flex-wrap items-center gap-1.5 text-sm">
          <UsersIcon size={15} className="text-muted" />
          {crew.length ? crew.map((e) => <span key={e.id} className="chip chip-ok">{person(e.personId)}</span>) : <span className="text-muted">{t('punch.nobody')}</span>}
        </p>
        <div className="flex flex-wrap gap-2">
          {crew.length > 0 && <Button mutates icon={PunchOutIcon} className="text-alert" onClick={() => setOutOpen(true)}>{t('punch.out')}</Button>}
          {!closed && (waiting
            ? <Button mutates icon={PlayIcon} onClick={() => void repos.punch.endWaiting(job.id)}>{t('punch.endWaiting')}</Button>
            : <Button mutates icon={HourglassIcon} onClick={() => setWaitOpen(true)}>{t('punch.setWaiting')}</Button>)}
          {!closed && <Button mutates icon={CheckCircleIcon} onClick={() => setFinishOpen(true)}>{t('timer.finishJob')}</Button>}
          {data.undo && <Button mutates icon={UndoIcon} onClick={() => void repos.punch.undo()}>{t('timer.undo')}</Button>}
          {/* The status follows the punch actions; only shipping and reopening are set by hand. */}
          {job.status === 'done' && (
            <Button mutates icon={PackageCheckIcon} onClick={() => void (async () => {
              // The order goes to the warehouse together, once all of it is finished.
              const all = sides?.every((j) => j.status === 'done' || j.status === 'shipped') ? sides.filter((j) => j.status === 'done') : [job]
              for (const j of all) await repos.jobs.update(j.id, { status: 'shipped', shippedAt: Date.now() })
            })()}>{t('jobs.markShipped')}</Button>
          )}
          {closed && (
            <Button mutates icon={ReopenIcon} onClick={() => void repos.jobs.update(job.id, { status: 'in_progress', closedAt: undefined, shippedAt: undefined })}>{t('jobs.reopen')}</Button>
          )}
        </div>
      </section>

      <ArrivalPanel job={job} />

      {stages.length > 0 && (
        <Collapsible id="job.stages" title={t('admin.stages')}
          summary={[t('punch.stagesDone', { n: stages.filter(isComplete).length, total: stages.length }), cur && names.stage(cur.stageTemplateId)].filter(Boolean).join(' · ')}>
          <ol className="divide-y divide-border">
            {stages.map((s, i) => {
              const list = entries.filter((e) => isWork(e) && !e.deletedAt && e.jobStageId === s.id)
              const mh = list.reduce((a, e) => a + effectiveMs(e, now, schedule), 0)
              const perPerson = new Map<string, number>()
              for (const e of list) perPerson.set(e.personId ?? '', (perPerson.get(e.personId ?? '') ?? 0) + effectiveMs(e, now, schedule))
              const nPhotos = data.photos.filter((p) => p.jobStageId === s.id).length
              return (
                <li key={s.id} className="py-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="w-6 font-mono text-sm text-muted">{String(i + 1).padStart(2, '0')}</span>
                    <span className="flex-1 font-medium">{names.stage(s.stageTemplateId)}</span>
                    <span className={`chip ${s.status === 'done' ? 'chip-ok' : s.status === 'active' ? 'chip-warn' : 'chip-neutral'}`}>{s.status === 'done' ? <CheckIcon size={13} /> : s.status === 'active' ? <CogIcon size={13} /> : s.status === 'skipped' ? <NextIcon size={13} /> : <CircleIcon size={13} />}{t(`stageStatus.${s.status}`)}</span>
                    <span className="w-44 text-right font-mono text-sm tabular-nums" title={t('jobs.stageHoursHelp')}>
                      {h(elapsedEffective(list, now, schedule))}<span className="text-muted"> · {h(mh)} HH</span>
                    </span>
                    <label className="flex items-center gap-1 text-sm">
                      <input type="checkbox" checked={s.excludeFromStats} onChange={(e) => void repos.jobs.updateStage(s.id, { excludeFromStats: e.target.checked })} />
                      {t('jobs.excludeStage')}
                    </label>
                  </div>
                  <div className="ml-9 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="flex flex-1 flex-wrap items-center gap-x-2 text-sm text-muted">
                      <UsersIcon size={15} />
                      {perPerson.size ? [...perPerson].map(([pid, ms]) => `${person(pid)} ${h(ms)}`).join(' · ')
                        : s.status === 'done' && s.byOther ? `${t('quick.byOtherDone', { name: s.byOther.name || t('quick.someone') })} · ${t('quick.noTime')}` : t('punch.nobody')}
                    </p>
                    <div className="flex flex-wrap items-center gap-1 max-sm:w-full">
                      <StageActions jobId={job.id} stage={s} stages={stages} people={people} here={crew.filter((e) => e.jobStageId === s.id)}
                        suggestIn={!closed && s.id === cur?.id && !crew.length} />
                    </div>
                    <Button icon={CameraIcon} aria-expanded={photoStage === s.id} onClick={() => setPhotoStage(photoStage === s.id ? null : s.id)}
                      className={photoStage === s.id ? 'border-accent' : ''}>
                      {t('jobs.stagePhotosButton', { count: nPhotos })}
                    </Button>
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

      <JobExtras job={job} stages={stages} />

      {/* 1.40 (S4, S5): hours come after what gets filled in; three numbers in sight, the rest folded. */}
      <section className="card space-y-3" aria-label={t('jobs.hoursTitle')}>
        <h2 className="font-semibold">{t('jobs.hoursTitle')}</h2>
        <div className="grid grid-cols-3 gap-3">
          {tile(t('jobs.manHours'), h(manHours))}
          {tile(t('jobs.waitHours'), h(wait))}
          {tile(t('jobs.workingDays'), first && last ? `${workingDaysBetween(first, last, schedule)} / ${calendarDaysBetween(first, last)}` : 0)}
        </div>
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-sm text-muted">{t('jobs.moreHours')}</summary>
          <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-5">
            {tile(t('jobs.perPiece'), h(manHours / job.quantity))}
            {tile(t('jobs.extraHours'), h(work.extra))}
            {tile(t('jobs.crew'), crewSize)}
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
      </section>

      <Collapsible id="job.sessions" title={t('sessions.title')}
        summary={entries.length ? [
          // Work sessions and waits are counted apart, as the list shows them.
          t('sessions.count', { count: entries.filter((e) => e.kind === 'work').length }),
          entries.some((e) => e.kind === 'pause') && t('sessions.waitCount', { count: entries.filter((e) => e.kind === 'pause').length }),
        ].filter(Boolean).join(' · ') : t('sessions.none')}
        actions={<Button mutates icon={PlusIcon} onClick={() => { setEditEntry(undefined); setSessionOpen(true) }}>{t('sessions.add')}</Button>}>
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
                  {e.overtime && <span className="chip chip-warn">{t('punch.overtimeTag')}</span>}
                  {e.jobStageId && <span className="text-muted">· {names.stage(stages.find((s) => s.id === e.jobStageId)?.stageTemplateId)}</span>}
                  {e.source === 'manual' && <span className="inline-flex items-center gap-1 text-xs text-muted"><PencilIcon size={12} />{t('sessions.manual')}</span>}
                  {e.note && <span className="w-full text-muted">“{e.note}”</span>}
                  <span className="ml-auto flex gap-1">
                    <Button mutates variant="ghost" onClick={() => { setEditEntry(e); setSessionOpen(true) }}>{t('common.edit')}</Button>
                    <Button mutates variant="ghost" className="!text-alert" onClick={() => setDelEntry(e)}>{t('common.delete')}</Button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Collapsible>

      {dataMode === 'company' && items.length > 0 && (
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

      <AuditTrail jobId={job.id} />

      <div className="flex justify-end">
        <Button variant="primary" className="max-sm:w-full" icon={BackIcon} onClick={saveAndHome}>{t('jobs.saveAndHome')}</Button>
      </div>

      <SessionDialog open={sessionOpen} jobId={job.id} entry={editEntry} onClose={() => setSessionOpen(false)} />
      <PunchDialog open={punchOpen} jobId={job.id} onClose={() => setPunchOpen(false)} />
      <PunchOutDialog people={outOpen ? crew.filter((e) => e.personId).map((e) => ({ id: e.personId!, name: person(e.personId), since: e.startAt })) : null} onClose={() => setOutOpen(false)} />
      <PauseDialog open={waitOpen} onClose={() => setWaitOpen(false)} onPause={(rid, note) => { void guard.wait(job.id, rid, note); setWaitOpen(false) }} />
      <FinishJobDialog jobId={finishOpen ? job.id : null} onClose={() => setFinishOpen(false)} />
      <PinCheckDialog open={delJob} requirePin title={t('jobs.deleteTitle')} message={t('jobs.deleteMessage')}
        onCancel={() => setDelJob(false)} onOk={async () => { setDelJob(false); await repos.jobs.remove(job.id); nav('/admin/jobs') }} />
      <ConfirmDialog open={!!delEntry} danger title={t('sessions.deleteTitle')} message={t('sessions.deleteMessage')} confirmLabel={t('common.delete')}
        onCancel={() => setDelEntry(null)} onConfirm={async () => { if (delEntry) await repos.entries.remove(delEntry.id); setDelEntry(null) }} />
    </div>
  )
}
