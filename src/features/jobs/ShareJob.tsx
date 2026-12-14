import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { db } from '../../data/db'
import { buildJobShare, importJobShare, jobShareBytes, jobShareFileName, readJobShare, InvalidJobFileError, type JobImportResult, type JobSharePayload } from '../../data/jobShare'
import { readFileBytes } from '../../ui/files'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { ShareIcon, SpinnerIcon, UploadIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'
import { usePdfShare } from '../reports/usePdfShare'
import type { Job } from '../../domain/types'
import { jobTitleOf } from '../../domain/jobGroups'

/** "Share job": a .rtjob file with this job only, to the share sheet (WhatsApp, mail…) or downloaded. */
export function ShareJobButton({ job, title }: { job: Job; title: string }) {
  const { t } = useTranslation()
  const share = usePdfShare(title)
  const build = async () => {
    const bytes = await jobShareBytes(await buildJobShare(db, job.id))
    return new File([bytes], jobShareFileName(job), { type: 'application/octet-stream' })
  }
  return (
    <>
      <Button variant={share.ready ? 'primary' : 'secondary'} disabled={share.busy} icon={share.busy ? SpinnerIcon : ShareIcon} onClick={() => share.run(build)}>
        {share.ready ? t('jobShare.shareNow') : t('jobShare.share')}
      </Button>
      {share.failed && <span role="alert" className="text-sm text-alert">{t('jobShare.error')}</span>}
    </>
  )
}

/** What the file holds, before importing: its title (with the other device's names) and how much comes with it. */
const describe = (p: JobSharePayload, typeName: (r: Record<string, unknown>) => string) => {
  const job = p.job as unknown as Job
  const find = (list: Array<{ id: string; [k: string]: unknown }>, id?: string) => list.find((x) => x.id === id)
  const title = jobTitleOf(job, {
    jobType: (id) => { const r = find(p.catalogs.jobTypes, id); return r ? typeName(r) : '' },
    model: (id) => String(find(p.catalogs.models, id)?.name ?? ''),
  })
  const n = (k: keyof JobSharePayload['tables']) => (p.tables[k] ?? []).filter((r) => !r.deletedAt).length
  return { title, order: job.orderNumber, customer: String(find(p.catalogs.customers, job.customerId)?.name ?? ''), sessions: n('timeEntries'), photos: n('photos'), torque: n('torqueMeasurements'), stages: n('jobStages') }
}

/** "Import job": reads a .rtjob, shows what it is, and adds it as a new job. */
export function ImportJobButton() {
  const { t } = useTranslation()
  const f = useFormat()
  const nav = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [payload, setPayload] = useState<JobSharePayload | null>(null)
  const [done, setDone] = useState<JobImportResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const typeName = (r: Record<string, unknown>) => String(r.name || (r.builtinKey ? t(`seed.jobTypes.${String(r.builtinKey)}`) : ''))
  const info = payload ? describe(payload, typeName) : null

  const pick = async (file?: File) => {
    if (!file) return
    setError('')
    try {
      setPayload(await readJobShare(await readFileBytes(file)))
    } catch (e) {
      if (!(e instanceof InvalidJobFileError)) console.error(e)
      setError(t('jobShare.invalid'))
    } finally {
      if (input.current) input.current.value = ''
    }
  }
  const add = async () => {
    if (!payload) return
    setBusy(true)
    try {
      setDone(await importJobShare(db, payload))
      setPayload(null)
    } catch (e) {
      console.error(e)
      setError(t('jobShare.importFailed'))
      setPayload(null)
    } finally { setBusy(false) }
  }

  return (
    <>
      <Button icon={UploadIcon} mutates onClick={() => input.current?.click()}>{t('jobShare.import')}</Button>
      {/* No accept filter: phones grey out a .rtjob they don't know. A wrong file is refused after reading. */}
      <input ref={input} type="file" hidden aria-label={t('jobShare.import')} onChange={(e) => void pick(e.target.files?.[0])} />
      {error && <p role="alert" className="basis-full text-right text-sm text-alert">{error}</p>}

      <Modal open={!!payload} title={t('jobShare.importTitle')} onClose={() => setPayload(null)}
        footer={<>
          <Button onClick={() => setPayload(null)}>{t('common.cancel')}</Button>
          <Button variant="primary" mutates disabled={busy} onClick={() => void add()}>{t('jobShare.add')}</Button>
        </>}>
        {info && payload && (
          <div className="space-y-2 text-sm">
            <p className="text-base font-semibold">{info.title}</p>
            <p className="text-muted">{[info.order, info.customer, t('jobShare.madeOn', { date: f.dateTime(payload.createdAt) })].filter(Boolean).join(' · ')}</p>
            <p>{[t('jobShare.stages', { count: info.stages }), t('jobShare.sessions', { count: info.sessions }), t('jobShare.photos', { count: info.photos }), t('jobShare.readings', { count: info.torque })].join(' · ')}</p>
            <p className="text-muted">{t('jobShare.importHelp')}</p>
          </div>
        )}
      </Modal>

      <Modal open={!!done} title={t('jobShare.doneTitle')} onClose={() => setDone(null)}
        footer={<>
          <Button onClick={() => setDone(null)}>{t('common.close')}</Button>
          <Button variant="primary" onClick={() => { const id = done!.jobId; setDone(null); nav(`/admin/jobs/${id}`) }}>{t('jobShare.open')}</Button>
        </>}>
        {done && (
          <div className="space-y-2 text-sm">
            <p>{t('jobShare.done')}</p>
            {done.newPeople.length > 0 && <p>{t('jobShare.newPeople', { count: done.newPeople.length, names: done.newPeople.join(', ') })}</p>}
            {done.closedSessions > 0 && <p className="text-muted">{t('jobShare.closed', { count: done.closedSessions })}</p>}
          </div>
        )}
      </Modal>
    </>
  )
}
