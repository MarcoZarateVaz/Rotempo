import { useMemo, useState } from 'react'
import { buttonBase, buttonSize, buttonVariants } from '../../ui/Button'
import { PlusIcon, TrashIcon, UsersIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import type { Job, JobStatus } from '../../domain/types'
import { formatHours } from '../../domain/time'
import { effectiveMs } from '../../domain/worktime'
import { useNames } from '../../ui/useNames'
import { useFormat } from '../../ui/hooks'
import { STATUSES } from './JobForm'
import { StatusBadge } from '../../ui/StatusBadge'
import { useSettings } from '../../stores/settingsStore'
import { WeekdayHint } from '../../ui/WeekdayHint'
import { ImportJobButton } from './ShareJob'
import { isFinished, useUnsent } from '../../data/sendState'
import { useDevice } from '../../ui/useDevice'

/** History with search and filters (type, model, status, customer, order, serial, dates). */
export function JobsList() {
  const { t } = useTranslation()
  const names = useNames()
  const f = useFormat()
  const company = useSettings((s) => s.settings.dataMode === 'company')
  const schedule = useSettings((s) => s.settings.workSchedule)
  const { tech } = useDevice()
  const unsent = useUnsent()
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
    people: await db.people.toArray(),
  }), [])

  const rows = useMemo(() => {
    if (!data) return []
    // A technician's finished job stays with the open ones until it is sent to the lead (1.42, Joker).
    const toSend = (j: Job) => tech && isFinished(j) && unsent.has(j.id)
    const needle = q.trim().toLowerCase()
    const workBy = new Map<string, number>()
    const now = Date.now()
    // Who worked on each job (1.40, Joker): a small detail on the card, in the order they first punched in.
    const personName = new Map(data.people.map((p) => [p.id, p.name]))
    const crewBy = new Map<string, Set<string>>()
    for (const e of [...data.entries].sort((a, b) => a.startAt - b.startAt)) {
      if (e.deletedAt || e.kind !== 'work') continue
      workBy.set(e.jobId, (workBy.get(e.jobId) ?? 0) + effectiveMs(e, now, schedule))
      const name = e.personId && personName.get(e.personId)
      if (name) crewBy.set(e.jobId, (crewBy.get(e.jobId) ?? new Set()).add(name))
    }
    return data.jobs
      .filter((j) => !status || (status === 'open' ? !isFinished(j) || toSend(j) : j.status === status))
      .filter((j) => !typeId || j.jobTypeId === typeId)
      .filter((j) => !from || j.receivedAt >= new Date(from).getTime())
      .filter((j) => !to || j.receivedAt <= new Date(to).getTime() + 86_399_999)
      .filter((j) => {
        if (!needle) return true
        const serials = data.items.filter((i) => i.jobId === j.id).map((i) => `${i.serialNumber ?? ''} ${i.position ?? ''}`).join(' ')
        return [names.jobTitle(j), j.orderNumber, names.customer(j.customerId), j.notes, serials].join(' ').toLowerCase().includes(needle)
      })
      .sort((a, b) => Number(toSend(b)) - Number(toSend(a)) || b.receivedAt - a.receivedAt)
      .map((j) => ({ job: j, work: workBy.get(j.id) ?? 0, crew: [...(crewBy.get(j.id) ?? [])] }))
  }, [data, q, status, typeId, from, to, names, schedule, tech, unsent])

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
        {rows.map(({ job, work, crew }) => (
          <li key={job.id}>
            {/* Customer and work order come first: the same models show up in many jobs, so those two tell
                them apart. Nothing is cut off; long names wrap onto the next line on a phone. */}
            <Link to={`/admin/jobs/${job.id}`} className="card block hover:border-steel" data-testid="job-card">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <p className={`min-w-0 break-words text-lg font-bold leading-snug ${job.customerId ? '' : 'text-muted'}`} data-testid="job-card-customer">
                  {names.customer(job.customerId) || t('jobs.noCustomer')}
                </p>
                <span className="flex flex-wrap items-center gap-1">
                  {tech && isFinished(job) && unsent.has(job.id) && <span className="chip chip-warn text-xs">{t('jobShare.unsent')}</span>}
                  <StatusBadge job={job} />
                </span>
              </div>
              <p className="mt-0.5 break-words font-semibold" data-testid="job-card-order">
                {job.orderNumber ? t('jobs.orderTag', { order: job.orderNumber }) : <span className="font-normal text-muted">{t('jobs.noOrder')}</span>}
              </p>
              <p className="mt-1 break-words"><span data-testid="job-card-title">{names.jobTitle(job)}</span>{job.isRework ? ` · ${t('jobs.reworkTag')}` : ''}</p>
              {crew.length > 0 && (
                <p className="mt-0.5 flex items-start gap-1 break-words text-xs text-muted" data-testid="job-card-crew">
                  <UsersIcon size={14} className="mt-px shrink-0" aria-hidden /><span><span className="sr-only">{t('jobs.crew')}: </span>{crew.join(', ')}</span>
                </p>
              )}
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-muted">
                <span>{Number.isFinite(job.receivedAt) && !job.receivedUnknown ? f.date(job.receivedAt) : ''}</span>
                <span className="text-base font-semibold tabular-nums text-text">{formatHours(work, f.locale)}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
