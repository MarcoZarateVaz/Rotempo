import { useState, type ReactNode } from 'react'
import { CheckIcon, CircleIcon, CogIcon, PauseIcon, PencilIcon, PlayIcon, PlusIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { JobStatus, TimeEntry } from '../../domain/types'
import { dayKey, formatHours, sumMs, entryMs, decimalHours } from '../../domain/time'
import { calendarDaysBetween, workingDaysBetween } from '../../domain/schedule'
import { estimate } from '../../domain/stats'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { StatusBadge } from '../../ui/StatusBadge'
import { SessionDialog } from './SessionDialog'
import { STATUSES } from './JobForm'
import { AuditTrail } from './AuditTrail'
import { JobExtras } from './JobExtras'

export function JobDetail() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const nav = useNavigate()
  const f = useFormat()
  const now = useNow(5000)
  const names = useNames()
  const { workSchedule, dataMode } = useSettings((s) => s.settings)
  const [sessionOpen, setSessionOpen] = useState(false)
  const [editEntry, setEditEntry] = useState<TimeEntry | undefined>()
  const [delJob, setDelJob] = useState(false)
  const [delEntry, setDelEntry] = useState<TimeEntry | null>(null)

  const data = useLiveQuery(async () => {
    const job = await db.jobs.get(id)
    if (!job) return null
    return {
      job,
      stages: await repos.jobs.stages(id),
      entries: await repos.jobs.entries(id),
      items: await repos.jobs.items(id),
      reasons: (await db.pauseReasons.orderBy('order').toArray()).filter((r) => !r.deletedAt),
      all: { jobs: await db.jobs.toArray(), stages: [], entries: await db.timeEntries.toArray() },
    }
  }, [id])

  if (data === undefined) return null
  if (data === null || data.job.deletedAt) return <p>{t('jobs.notFound')}</p>
  const { job, stages, entries, items, reasons } = data
  const reasonCat = new Map(reasons.map((r) => [r.id, r.category]))
  const work = sumMs(entries, now, (e) => e.kind === 'work')
  const wait = sumMs(entries, now, (e) => e.kind === 'pause' && reasonCat.get(e.pauseReasonId ?? '') !== 'nonWorking')
  const nonWorking = sumMs(entries, now, (e) => e.kind === 'pause' && reasonCat.get(e.pauseReasonId ?? '') === 'nonWorking')
  const first = entries[0]?.startAt
  const last = entries.length ? Math.max(...entries.map((e) => e.endAt ?? now)) : undefined
  const est = estimate({ ...data.all, jobs: data.all.jobs.filter((j) => j.id !== job.id) }, job.jobTypeId, job.modelId, job.quantity, now)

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
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">{names.jobTitle(job)}</h1>
          <p className="text-muted">
            {[job.orderNumber, names.customer(job.customerId), t('jobs.receivedOn', { date: f.date(job.receivedAt) }), job.dueAt ? t('jobs.dueOn', { date: f.date(job.dueAt) }) : ''].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-2"><StatusBadge job={job} now={now} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button mutates variant="go" icon={PlayIcon} onClick={() => void repos.timer.start(job.id).then(() => nav('/work'))}>{t('timer.start')}</Button>
          <Link to={`/admin/jobs/${job.id}/edit`} className="min-h-11 inline-flex items-center rounded-lg border border-border bg-surface-2 px-4 text-sm">{t('common.edit')}</Link>
          {dataMode === 'company' && <Link to={`/admin/jobs/${job.id}/report`} className="min-h-11 inline-flex items-center rounded-lg border border-border bg-surface-2 px-4 text-sm">{t('reports.pdf')}</Link>}
          <Button mutates className="!text-alert" onClick={() => setDelJob(true)}>{t('common.delete')}</Button>
        </div>
      </div>

      <div className="card flex flex-wrap items-center gap-3">
        <label className="label flex items-center gap-2">{t('jobs.status')}
          <select className="input w-auto" value={job.status} onChange={(e) => {
            const status = e.target.value as JobStatus
            void repos.jobs.update(job.id, { status, closedAt: status === 'done' ? job.closedAt ?? Date.now() : job.closedAt, shippedAt: status === 'shipped' ? Date.now() : job.shippedAt })
          }}>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
        </label>
        {(['isRework', 'excludeFromStats'] as const).map((k) => (
          <label key={k} className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="h-5 w-5" checked={job[k]} onChange={(e) => void repos.jobs.update(job.id, { [k]: e.target.checked })} />
            {t(`jobs.${k}`)}
          </label>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tile(t('jobs.workedHours'), `${formatHours(work, f.locale)}`)}
        {tile(t('jobs.perPiece'), formatHours(work / job.quantity, f.locale))}
        {tile(t('jobs.waitHours'), formatHours(wait, f.locale))}
        {tile(t('jobs.nonWorkingHours'), formatHours(nonWorking, f.locale))}
        {tile(t('jobs.firstSession'), first ? f.dateTime(first) : '—')}
        {tile(t('jobs.lastSession'), last ? f.dateTime(last) : '—')}
        {tile(t('jobs.calendarDays'), first && last ? calendarDaysBetween(first, last) : 0)}
        {tile(t('jobs.workingDays'), first && last ? workingDaysBetween(first, last, workSchedule) : 0)}
      </div>
      {est.source !== 'none' && (
        <p className="text-sm text-muted">{t('stats.estimateLine', { estimate: formatHours(est.estimate, f.locale), low: formatHours(est.low, f.locale), high: formatHours(est.high, f.locale), n: est.basedOn })}</p>
      )}

      {stages.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">{t('admin.stages')}</h2>
          <ol className="divide-y divide-border">
            {stages.map((s, i) => {
              const ms = sumMs(entries, now, (e) => e.kind === 'work' && e.jobStageId === s.id)
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="w-6 font-mono text-sm text-muted">{String(i + 1).padStart(2, '0')}</span>
                  <span className="flex-1">{names.stage(s.stageTemplateId)}</span>
                  <span className={`chip ${s.status === 'done' ? 'chip-ok' : s.status === 'active' ? 'chip-warn' : 'chip-neutral'}`}>{s.status === 'done' ? <CheckIcon size={13} /> : s.status === 'active' ? <CogIcon size={13} /> : <CircleIcon size={13} />}{t(`stageStatus.${s.status}`)}</span>
                  <span className="w-28 text-right font-mono text-sm tabular-nums">{formatHours(ms, f.locale)}</span>
                  <select aria-label={t('jobs.stageStatus')} className="input w-auto" value={s.status} onChange={(e) => void repos.jobs.updateStage(s.id, { status: e.target.value as typeof s.status })}>
                    {(['pending', 'active', 'done', 'skipped'] as const).map((st) => <option key={st} value={st}>{t(`stageStatus.${st}`)}</option>)}
                  </select>
                  <label className="flex items-center gap-1 text-sm">
                    <input type="checkbox" checked={s.excludeFromStats} onChange={(e) => void repos.jobs.updateStage(s.id, { excludeFromStats: e.target.checked })} />
                    {t('jobs.excludeStage')}
                  </label>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      <section className="card">
        <div className="mb-2 flex items-center gap-2">
          <h2 className="mr-auto font-semibold">{t('sessions.title')}</h2>
          <Button mutates icon={PlusIcon} onClick={() => { setEditEntry(undefined); setSessionOpen(true) }}>{t('sessions.add')}</Button>
        </div>
        {!entries.length && <p className="text-muted">{t('sessions.none')}</p>}
        {[...byDay.entries()].map(([day, list]) => (
          <div key={day} className="mt-3">
            <p className="text-sm font-semibold">{f.weekday(list[0]!.startAt)} · {t('sessions.dayTotal', { hours: f.number(decimalHours(sumMs(list, now, (e) => e.kind === 'work'))) })}</p>
            <ul className="mt-1 divide-y divide-border rounded-lg border border-border">
              {list.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                  <span className={`chip ${e.kind === 'work' ? 'chip-ok' : 'chip-warn'}`}>
                    {e.kind === 'work' ? <><CogIcon size={13} />{t('sessions.work')}</> : <><PauseIcon size={13} />{names.reason(e.pauseReasonId)}</>}
                  </span>
                  <span className="font-mono tabular-nums">{f.time(e.startAt)} – {e.endAt ? f.time(e.endAt) : t('sessions.running')}</span>
                  {e.endAt && dayKey(e.endAt) !== day && <span className="text-xs text-muted">({f.date(e.endAt)})</span>}
                  <span className="tabular-nums text-muted">{formatHours(entryMs(e, now), f.locale)}</span>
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
      </section>

      {dataMode === 'company' && items.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">{t('jobs.items')}</h2>
          <ul className="space-y-1">
            {items.map((it, i) => (
              <li key={it.id} className="flex flex-wrap items-center gap-3">
                <span className="text-muted">{i + 1}.</span>
                <span className="font-medium">{it.serialNumber || '—'}</span>
                {it.position && <span className="text-muted">{t('jobs.position')}: {it.position}</span>}
                <Link className="ml-auto text-sm underline" to={`/admin/items/${it.id}`}>{t('sheets.open')}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <JobExtras job={job} stages={stages} />

      {job.notes && (
        <section className="card">
          <h2 className="mb-2 font-semibold">{t('jobs.notes')}</h2>
          <p className="whitespace-pre-wrap">{job.notes}</p>
        </section>
      )}

      <AuditTrail jobId={job.id} />

      <SessionDialog open={sessionOpen} jobId={job.id} stages={stages} reasons={reasons} entry={editEntry} onClose={() => setSessionOpen(false)} />
      <ConfirmDialog open={delJob} danger title={t('jobs.deleteTitle')} message={t('jobs.deleteMessage')} confirmLabel={t('common.delete')}
        onCancel={() => setDelJob(false)} onConfirm={async () => { await repos.jobs.remove(job.id); nav('/admin/jobs') }} />
      <ConfirmDialog open={!!delEntry} danger title={t('sessions.deleteTitle')} message={t('sessions.deleteMessage')} confirmLabel={t('common.delete')}
        onCancel={() => setDelEntry(null)} onConfirm={async () => { if (delEntry) await repos.entries.remove(delEntry.id); setDelEntry(null) }} />
    </div>
  )
}
