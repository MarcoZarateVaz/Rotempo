import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { Job } from '../../domain/types'
import { formatHours } from '../../domain/time'
import { effectiveMs } from '../../domain/worktime'
import { useNames } from '../../ui/useNames'
import { useFormat } from '../../ui/hooks'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { ReopenIcon, TrashIcon } from '../../ui/icons'
import { PinCheckDialog } from '../lock/PinCheckDialog'

/** Deleted jobs: restore them (with their sessions) or erase them for good (PIN). */
export function TrashPage() {
  const { t } = useTranslation()
  const names = useNames()
  const f = useFormat()
  const nav = useNavigate()
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [purge, setPurge] = useState<Job | 'all' | null>(null)
  const data = useLiveQuery(async () => {
    const jobs = await repos.jobs.deleted()
    const work = new Map<string, number>()
    const now = Date.now()
    for (const e of await db.timeEntries.where('jobId').anyOf(jobs.map((j) => j.id)).toArray()) {
      const job = jobs.find((j) => j.id === e.jobId)
      // Only the time deleted with the job comes back with it.
      if (e.kind === 'work' && e.deletedAt === job?.deletedAt) work.set(e.jobId, (work.get(e.jobId) ?? 0) + effectiveMs(e, now, schedule))
    }
    return { jobs, work }
  }, [schedule])
  if (!data) return null

  const erase = async () => {
    const target = purge
    setPurge(null)
    if (target === 'all') for (const j of data.jobs) await repos.jobs.purge(j.id)
    else if (target) await repos.jobs.purge(target.id)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto flex items-center gap-2 text-2xl font-bold tracking-tight"><TrashIcon aria-hidden /> {t('trash.title')}</h1>
        <Link to="/admin/jobs" className="text-sm text-muted underline underline-offset-4 hover:text-text">{t('trash.backToJobs')}</Link>
        {data.jobs.length > 0 && <Button mutates className="!text-alert" onClick={() => setPurge('all')}>{t('trash.empty')}</Button>}
      </div>
      <p className="text-sm text-muted">{t('trash.help')}</p>
      {data.jobs.length === 0 && <p className="card text-muted">{t('trash.none')}</p>}
      <ul className="space-y-2">
        {data.jobs.map((job) => (
          <li key={job.id} className="card flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{names.jobTitle(job)}</p>
              <p className="truncate text-sm text-muted">
                {[t('trash.deletedOn', { date: f.dateTime(job.deletedAt!) }), job.orderNumber, names.customer(job.customerId)].filter(Boolean).join(' · ')}
              </p>
            </div>
            <span className="tabular-nums">{formatHours(data.work.get(job.id) ?? 0, f.locale)}</span>
            <Button mutates variant="primary" icon={ReopenIcon} aria-label={`${t('trash.restore')}: ${names.jobTitle(job)}`}
              onClick={async () => { await repos.jobs.restore(job.id); nav(`/admin/jobs/${job.id}`) }}>{t('trash.restore')}</Button>
            <Button mutates className="!text-alert" aria-label={`${t('trash.purge')}: ${names.jobTitle(job)}`} onClick={() => setPurge(job)}>{t('trash.purge')}</Button>
          </li>
        ))}
      </ul>
      <PinCheckDialog open={purge !== null} requirePin
        title={purge === 'all' ? t('trash.empty') : t('trash.purge')}
        message={purge === 'all' ? t('trash.emptyMessage', { count: data.jobs.length }) : t('trash.purgeMessage')}
        onCancel={() => setPurge(null)} onOk={() => void erase()} />
    </div>
  )
}
