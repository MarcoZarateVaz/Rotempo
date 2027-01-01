import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { repos } from '../../data/repositories'
import { keepDeleted } from '../../data/sync'
import type { Job } from '../../domain/types'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { useFormat } from '../../ui/hooks'
import { NextChevronIcon, TrashIcon } from '../../ui/icons'
import { useNames } from '../../ui/useNames'

/** Who deleted this job on their phone, while the lead has not said what to do with it (1.65, Joker). */
const deletedBy = (job: Job) => Object.values(job.sources ?? {}).filter((s) => s.deleted && !s.deleted.kept)

/** On top of the lead's list: each job that a technician deleted, a tap away. */
export function DeletedNotice({ jobs }: { jobs: Job[] }) {
  const { t } = useTranslation()
  const names = useNames()
  const gone = jobs.filter((j) => deletedBy(j).length)
  if (!gone.length) return null
  return (
    <section role="status" className="notice notice-warn flex-col !gap-1" data-testid="deleted-notice">
      <h2 className="flex items-center gap-2 font-semibold"><TrashIcon size={18} aria-hidden className="text-warn" />{t('sync.deleted.title', { count: gone.length })}</h2>
      <ul className="w-full divide-y divide-border">
        {gone.map((j) => (
          <li key={j.id}>
            <Link to={`/admin/jobs/${j.id}`} className="flex min-h-12 items-center gap-3 py-2">
              <span className="min-w-0 flex-1 break-words"><b className="font-semibold">{j.orderNumber || names.customer(j.customerId) || names.jobTitle(j)}</b>
                <span className="block text-sm text-muted">{t('sync.deleted.by', { name: deletedBy(j).map((s) => s.who).join(', ') })}</span></span>
              <NextChevronIcon size={20} aria-hidden className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** On the job's page: delete it here too, or keep it. No PIN (Joker: open, choose, confirm); it goes to the trash. */
export function DeletedQuestion({ job, crew }: { job: Job; /** Everyone with time on it. */ crew: string[] }) {
  const { t } = useTranslation()
  const f = useFormat()
  const nav = useNavigate()
  const [sure, setSure] = useState(false)
  const by = deletedBy(job)
  if (!by.length) return null
  const name = by.map((s) => s.who).join(', ')
  const others = crew.filter((c) => !by.some((s) => s.who === c))
  return (
    <section className="notice notice-warn flex-col" aria-labelledby="deleted-h" data-testid="deleted-question">
      <div>
        <h2 id="deleted-h" className="font-semibold">{t('sync.deleted.question', { name })}</h2>
        <p className="text-sm text-muted">{f.dateTime(Math.max(...by.map((s) => s.deleted!.at)))}</p>
      </div>
      <div className="grid w-full grid-cols-2 gap-2">
        <Button onClick={() => void keepDeleted(job.id)}>{t('sync.deleted.keep')}</Button>
        <Button variant="danger" icon={TrashIcon} onClick={() => setSure(true)}>{t('common.delete')}</Button>
      </div>
      <ConfirmDialog open={sure} danger title={t('jobs.deleteTitle')} confirmLabel={t('common.delete')}
        message={[t('sync.deleted.confirm'), others.length > 0 && t('sync.deleted.others', { names: new Intl.ListFormat(f.locale).format(others) })].filter(Boolean).join(' ')}
        onCancel={() => setSure(false)} onConfirm={async () => { setSure(false); await repos.jobs.remove(job.id); nav('/admin/jobs') }} />
    </section>
  )
}
