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
import type { ComponentType, SVGProps } from 'react'
import { AlarmIcon, AlertIcon, CheckIcon, ClockIcon, CogIcon, JobsIcon, PauseIcon, ArrowIcon } from '../../ui/icons'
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

  // HMI gauge: a status LED bar on top, label with icon, big mono readout.
  type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>
  const gauge = (label: string, value: string, tone: 'ok' | 'warn' | 'alert' | 'neutral', Icon: Icon) => (
    <div className="relative overflow-hidden rounded-xl border border-border bg-surface-2 p-4 pt-5 shadow-panel">
      <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${tone === 'ok' ? 'bg-ok' : tone === 'warn' ? 'bg-accent' : tone === 'alert' ? 'bg-alert' : 'bg-surface-3'}`} />
      <p className="eyebrow flex items-center gap-2"><Icon size={15} className={tone === 'ok' ? 'text-ok' : tone === 'warn' ? 'text-warn' : tone === 'alert' ? 'text-alert' : ''} />{label}</p>
      <p className="readout mt-3 text-[2rem] leading-none sm:text-4xl">{value}</p>
    </div>
  )

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{t('nav.dashboard')}</h1>
      {due && (
        <Link to="/admin/settings" role="alert" className="notice notice-warn card-link items-center">
          <AlertIcon className="shrink-0 text-warn" /> {settings.lastBackupAt ? t('backup.reminderDue', { date: f.date(settings.lastBackupAt) }) : t('backup.reminderNever')}
        </Link>
      )}
      {soon.length > 0 && (
        <p role="status" className="notice notice-warn items-center">
          <AlarmIcon className="shrink-0 text-warn" /> {t('dashboard.dueSoon', { count: soon.length })}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {gauge(t('dashboard.active'), data.active ? formatClock(activeWork) : '—', data.active ? (data.active.entry.kind === 'work' ? 'ok' : 'warn') : 'neutral', data.active?.entry.kind === 'work' || !data.active ? CogIcon : PauseIcon)}
        {gauge(t('dashboard.openJobs'), String(open.length), 'neutral', JobsIcon)}
        {gauge(t('dashboard.weekHours'), `${f.number(decimalHours(weekWork), 1)} h`, 'neutral', ClockIcon)}
        {gauge(t('dashboard.overdue'), String(overdue.length), overdue.length ? 'alert' : 'ok', overdue.length ? AlertIcon : CheckIcon)}
      </div>
      {data.active && (
        <Link to="/work" className="card card-link flex flex-wrap items-center gap-2">
          <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${data.active.entry.kind === 'work' ? 'bg-ok' : 'bg-accent'}`} />
          <span className="font-semibold">{names.jobTitle(data.active.job)}</span>
          {data.active.stage && <span className="text-muted">· {names.stage(data.active.stage.stageTemplateId)}</span>}
          <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium">{data.active.entry.kind === 'work' ? t('timer.running') : t('timer.paused', { reason: names.reason(data.active.entry.pauseReasonId) })}<ArrowIcon size={16} className="text-muted" /></span>
        </Link>
      )}
      <section className="card">
        <h2 className="eyebrow mb-1">{t('dashboard.openList')}</h2>
        {!open.length && <p className="text-muted">{t('timer.noOpenJobs')}</p>}
        <ul className="divide-y divide-border">
          {open.slice(0, 12).map((j) => (
            <li key={j.id}>
              <Link to={`/admin/jobs/${j.id}`} className="-mx-2 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-2 transition-colors hover:bg-surface-3">
                <span className="min-w-0 flex-1 truncate font-medium">{names.jobTitle(j)}{j.orderNumber && <span className="font-mono font-normal text-muted"> · {j.orderNumber}</span>}</span>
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
