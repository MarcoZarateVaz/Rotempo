import { useMemo, useState } from 'react'
import { buttonBase, buttonSize, buttonVariants } from '../../ui/Button'
import { PlusIcon, TrashIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import type { JobStatus } from '../../domain/types'
import { formatHours } from '../../domain/time'
import { effectiveMs } from '../../domain/worktime'
import { useNames } from '../../ui/useNames'
import { useFormat } from '../../ui/hooks'
import { STATUSES } from './JobForm'
import { StatusBadge } from '../../ui/StatusBadge'
import { useSettings } from '../../stores/settingsStore'
import { WeekdayHint } from '../../ui/WeekdayHint'
import { ImportJobButton } from './ShareJob'

/** History with search and filters (type, model, status, customer, order, serial, dates). */
export function JobsList() {
  const { t } = useTranslation()
  const names = useNames()
  const f = useFormat()
  const company = useSettings((s) => s.settings.dataMode === 'company')
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'' | 'open' | JobStatus>('open')
  const [typeId, setTypeId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const data = useLiveQuery(async () => ({
    jobs: (await db.jobs.toArray()).filter((j) => !j.deletedAt),
    trashed: (await db.jobs.toArray()).filter((j) => j.deletedAt).length,
    entries: await db.timeEntries.toArray(),
    items: await db.jobItems.toArray(),
  }), [])

  const rows = useMemo(() => {
    if (!data) return []
    const needle = q.trim().toLowerCase()
    const workBy = new Map<string, number>()
    const now = Date.now()
    for (const e of data.entries) if (!e.deletedAt && e.kind === 'work') workBy.set(e.jobId, (workBy.get(e.jobId) ?? 0) + effectiveMs(e, now, schedule))
    return data.jobs
      .filter((j) => !status || (status === 'open' ? j.status !== 'done' && j.status !== 'shipped' : j.status === status))
      .filter((j) => !typeId || j.jobTypeId === typeId)
      .filter((j) => !from || j.receivedAt >= new Date(from).getTime())
      .filter((j) => !to || j.receivedAt <= new Date(to).getTime() + 86_399_999)
      .filter((j) => {
        if (!needle) return true
        const serials = data.items.filter((i) => i.jobId === j.id).map((i) => `${i.serialNumber ?? ''} ${i.position ?? ''}`).join(' ')
        return [names.jobTitle(j), j.orderNumber, names.customer(j.customerId), j.notes, serials].join(' ').toLowerCase().includes(needle)
      })
      .sort((a, b) => b.receivedAt - a.receivedAt)
      .map((j) => ({ job: j, work: workBy.get(j.id) ?? 0 }))
  }, [data, q, status, typeId, from, to, names, schedule])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold tracking-tight">{t('nav.jobs')}</h1>
        <Link to="/admin/jobs/trash" className={`${buttonBase} ${buttonSize()} ${buttonVariants.secondary}`}><TrashIcon size={18} aria-hidden />{t('trash.link', { count: data?.trashed ?? 0 })}</Link>
        <ImportJobButton />
        <Link to="/admin/jobs/new" className={`${buttonBase} ${buttonSize()} ${buttonVariants.primary}`}><PlusIcon size={18} />{t('jobs.new')}</Link>
      </div>
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="label lg:col-span-2">{t('common.search')}
          <input type="search" className="input mt-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder={company ? t('jobs.searchHintCompany') : t('jobs.searchHint')} />
        </label>
        <label className="label">{t('jobs.status')}
          <select className="input mt-1" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="">{t('common.all')}</option>
            <option value="open">{t('jobs.openOnly')}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
        </label>
        <label className="label">{t('jobs.type')}
          <select className="input mt-1" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            <option value="">{t('common.all')}</option>
            {names.data?.jobTypes.filter((x) => !x.deletedAt).map((x) => <option key={x.id} value={x.id}>{names.jobType(x.id)}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="label">{t('common.from')}<input type="date" className="input mt-1" value={from} onChange={(e) => setFrom(e.target.value)} />
            <WeekdayHint value={from} /></label>
          <label className="label">{t('common.to')}<input type="date" className="input mt-1" value={to} onChange={(e) => setTo(e.target.value)} />
            <WeekdayHint value={to} /></label>
        </div>
      </div>
      <p className="text-sm text-muted" aria-live="polite">{t('jobs.count', { count: rows.length })}</p>
      <ul className="space-y-2">
        {rows.map(({ job, work }) => (
          <li key={job.id}>
            <Link to={`/admin/jobs/${job.id}`} className="card flex flex-wrap items-center gap-3 hover:border-steel">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{names.jobTitle(job)}</p>
                <p className="truncate text-sm text-muted">
                  {[f.date(job.receivedAt), job.orderNumber, names.customer(job.customerId), job.isRework ? t('jobs.reworkTag') : ''].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className="tabular-nums">{formatHours(work, f.locale)}</span>
              <StatusBadge job={job} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
