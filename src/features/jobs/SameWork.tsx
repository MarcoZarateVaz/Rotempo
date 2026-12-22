import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { joinJobs, sameWork } from '../../data/jobSet'
import type { Job } from '../../domain/types'
import { formatHours } from '../../domain/time'
import { sumWork } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { useFormat } from '../../ui/hooks'
import { useDevice } from '../../ui/useDevice'
import { useNames } from '../../ui/useNames'

/**
 * On the lead's phone (1.43): a job sent before its order was known and another one of the same order and model are
 * usually one job. Once the order is there this says so, and joins them. Never by itself: they can be two real jobs.
 */
export function SameWork({ job }: { job: Job }) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const { tech } = useDevice()
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [ask, setAsk] = useState<string | null>(null)
  const [said, setSaid] = useState<'done' | 'failed' | null>(null)
  const others = useLiveQuery(async () => Promise.all((await sameWork(db, job)).map(async (j) => {
    const entries = (await db.timeEntries.where('jobId').equals(j.id).toArray()).filter((e) => !e.deletedAt && e.kind === 'work')
    const people = await db.people.bulkGet([...new Set(entries.map((e) => e.personId ?? ''))])
    const w = sumWork(entries, Date.now(), schedule, () => true)
    return { job: j, ms: w.ordinary + w.extra, who: people.flatMap((p) => p?.name ?? []) }
  })), [job.id, job.orderNumber, job.jobTypeId, job.modelId, schedule])
  const join = async () => {
    const id = ask!
    setAsk(null)
    try { await joinJobs(db, id, job.id); setSaid('done') } catch (e) { console.error(e); setSaid('failed') }
  }
  if (tech || (!others?.length && !said)) return null
  return (
    <section className="space-y-2" aria-label={t('jobs.sameWorkTitle')} data-testid="same-work">
      {said && <p role="status" className={`notice ${said === 'done' ? 'notice-ok' : 'notice-alert'}`}>{t(said === 'done' ? 'jobs.sameWorkDone' : 'jobs.sameWorkFailed')}</p>}
      {!!others?.length && (
        <div className="notice notice-warn flex-col">
          <div>
            <h2 className="font-semibold">{t('jobs.sameWorkTitle')}</h2>
            <p className="text-sm text-muted">{t('jobs.sameWorkHelp')}</p>
          </div>
          {others.map((o) => (
            <div key={o.job.id} className="flex w-full flex-wrap items-center justify-between gap-2">
              <p className="text-sm">{[names.jobTitle(o.job), names.customer(o.job.customerId), o.who.join(', '), formatHours(o.ms, f.locale)].filter(Boolean).join(' · ')}</p>
              <Button mutates onClick={() => setAsk(o.job.id)}>{t('jobs.sameWorkJoin')}</Button>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog open={!!ask} title={t('jobs.sameWorkAsk')} message={t('jobs.sameWorkHelp')} confirmLabel={t('jobShare.join')} onConfirm={() => void join()} onCancel={() => setAsk(null)} />
    </section>
  )
}
