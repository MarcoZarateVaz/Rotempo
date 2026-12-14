import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { loadSamples } from '../../data/samples'
import type { RotempoDB } from '../../data/db'
import type { Job } from '../../domain/types'
import { useFormat } from '../../ui/hooks'
import { SampleIcon, SpinnerIcon } from '../../ui/icons'
import { JobPdfButtons } from '../reports/JobPdfButtons'
import { jobTitleOf } from '../../domain/jobGroups'

interface Sample { job: Job; title: string }

/**
 * Five fictitious jobs, kept apart from the user's data, to try the PDF report's
 * Download and Share buttons on this device before there are real jobs.
 */
export function PdfSamplesPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const [state, setState] = useState<{ db: RotempoDB; samples: Sample[] } | 'error' | null>(null)

  useEffect(() => {
    let alive = true
    loadSamples()
      .then(async ({ db, jobs }) => {
        const types = await db.jobTypes.toArray()
        const models = await db.models.toArray()
        const samples = jobs.map((job) => {
          const typeName = (id?: string) => { const type = types.find((x) => x.id === id); return type?.name || (type?.builtinKey ? t(`seed.jobTypes.${type.builtinKey}`) : '') }
          const title = jobTitleOf(job, { jobType: typeName, model: (id) => models.find((m) => m.id === id)?.name ?? '' })
          return { job, title }
        })
        if (alive) setState({ db, samples })
      })
      .catch((e: unknown) => { console.error(e); if (alive) setState('error') })
    return () => { alive = false }
  }, [t])

  return (
    <div className="space-y-4">
      <div>
        <Link to="/admin/settings" className="text-sm text-muted underline-offset-4 hover:underline">← {t('settings.title')}</Link>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold"><SampleIcon />{t('samples.title')}</h1>
        <p className="mt-1 text-muted">{t('samples.help')}</p>
      </div>
      {state === null && <p className="flex items-center gap-2 text-muted"><SpinnerIcon className="animate-spin" />{t('samples.loading')}</p>}
      {state === 'error' && <p role="alert" className="text-alert">{t('pdf.error')}</p>}
      {state && state !== 'error' && (
        <ul className="grid gap-3 md:grid-cols-2">
          {state.samples.map(({ job, title }) => (
            <li key={job.id} className="card space-y-3">
              <div>
                <p className="font-semibold">{title}</p>
                <p className="text-sm text-muted">
                  <span className="font-mono">{job.orderNumber}</span> · {t(`status.${job.status}`)}
                  {job.isRework && <> · {t('jobs.isRework')}</>} · {t('jobs.receivedOn', { date: f.date(job.receivedAt) })}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <JobPdfButtons db={state.db} jobId={job.id} title={title} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted">{t('pdf.shareHelp')}</p>
    </div>
  )
}
