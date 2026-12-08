import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import { addDays, decimalHours, formatClock, startOfWeek, sumMs } from '../../domain/time'
import { buildTimesheet } from '../../domain/timesheet'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useSettings } from '../../stores/settingsStore'
import { backupDue } from '../../features/settings/BackupPanel'
import { StatusBadge } from '../../ui/StatusBadge'
import { AlertIcon } from '../../ui/icons'
import { dueState } from '../../domain/insights'
import { DashboardInsights } from '../../features/dashboard/DashboardInsights'

/** Control-panel overview: active timer, open jobs, week hours, alerts. */
export function Dashboard() {
  const { t } = useTranslation()
  const f = useFormat()
  const now = useNow()
  const names = useNames()
  const settings = useSettings((s) => s.settings)
  const data = useLiveQuery(async () => {
    const ws = startOfWeek(Date.now())
    return {
      active: await repos.timer.active(),
      jobs: (await db.jobs.toArray()).filter((j) => !j.deletedAt),
      entries: (await db.timeEntries.toArray()).filter((e) => !e.deletedAt),
      reasons: await db.pauseReasons.toArray(),
      weekStart: ws,
    }
  }, [])
  if (!data) return null
  const open = data.jobs.filter((j) => j.status !== 'done' && j.status !== 'shipped')
  const overdue = open.filter((j) => dueState(j, now) === 'overdue')
  const soon = open.filter((j) => dueState(j, now) === 'soon')
  const cat = new Map(data.reasons.map((r) => [r.id, r.category]))
  const week = buildTimesheet(data.entries, data.weekStart, addDays(data.weekStart, 7), now, (e) => cat.get(e.pauseReasonId ?? '') !== 'nonWorking')
  const weekWork = week.reduce((a, r) => a + r.workMs, 0)
  const weekWait = week.reduce((a, r) => a + r.waitMs, 0)
  const activeWork = data.active ? sumMs(data.entries.filter((e) => e.jobId === data.active!.job.id), now, (e) => e.kind === 'work') : 0
  const due = backupDue(settings.lastBackupAt, settings.backupReminderDays, now)

  const gauge = (label: string, value: string, tone: 'ok' | 'warn' | 'alert' | 'neutral', icon: string) => (
    <div className={`rounded-xl border-2 bg-surface-2 p-4 ${tone === 'ok' ? 'border-ok' : tone === 'warn' ? 'border-accent' : tone === 'alert' ? 'border-alert' : 'border-border'}`}>
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted"><span aria-hidden>{icon}</span>{label}</p>
      <p className="mt-2 text-3xl font-bold tabular-nums">{value}</p>
    </div>
  )

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.dashboard')}</h1>
      {due && (
        <Link to="/admin/settings" role="alert" className="flex items-center gap-2 rounded-xl border-2 border-accent bg-surface-2 p-3">
          <AlertIcon className="text-accent" /> {settings.lastBackupAt ? t('backup.reminderDue', { date: f.date(settings.lastBackupAt) }) : t('backup.reminderNever')}
        </Link>
      )}
      {soon.length > 0 && (
        <p role="status" className="flex items-center gap-2 rounded-xl border-2 border-accent bg-surface-2 p-3">
          <span aria-hidden>⏰</span> {t('dashboard.dueSoon', { count: soon.length })}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {gauge(t('dashboard.active'), data.active ? formatClock(activeWork) : '—', data.active ? (data.active.entry.kind === 'work' ? 'ok' : 'warn') : 'neutral', data.active?.entry.kind === 'work' ? '⚙' : '⏸')}
        {gauge(t('dashboard.openJobs'), String(open.length), 'neutral', '📋')}
        {gauge(t('dashboard.weekHours'), `${f.number(decimalHours(weekWork), 1)} h`, 'neutral', '🕑')}
        {gauge(t('dashboard.overdue'), String(overdue.length), overdue.length ? 'alert' : 'ok', overdue.length ? '⚠' : '✔')}
      </div>
      {data.active && (
        <Link to="/work" className="card flex flex-wrap items-center gap-2 hover:border-steel">
          <span className="font-semibold">{names.jobTitle(data.active.job)}</span>
          {data.active.stage && <span className="text-muted">· {names.stage(data.active.stage.stageTemplateId)}</span>}
          <span className="ml-auto text-sm">{data.active.entry.kind === 'work' ? t('timer.running') : t('timer.paused', { reason: names.reason(data.active.entry.pauseReasonId) })}</span>
        </Link>
      )}
      <section className="card">
        <h2 className="mb-2 font-semibold">{t('dashboard.openList')}</h2>
        {!open.length && <p className="text-muted">{t('timer.noOpenJobs')}</p>}
        <ul className="divide-y divide-border">
          {open.slice(0, 12).map((j) => (
            <li key={j.id}>
              <Link to={`/admin/jobs/${j.id}`} className="flex flex-wrap items-center gap-2 py-2">
                <span className="flex-1 truncate">{names.jobTitle(j)}{j.orderNumber ? ` · ${j.orderNumber}` : ''}</span>
                {j.dueAt && <span className="text-sm text-muted">{t('jobs.dueOn', { date: f.date(j.dueAt) })}</span>}
                <StatusBadge job={j} now={now} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-muted">{t('dashboard.weekWait', { hours: f.number(decimalHours(weekWait), 1) })}</p>
      <DashboardInsights />
    </div>
  )
}
