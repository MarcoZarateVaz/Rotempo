import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { db } from '../../data/db'
import { useLiveQuery } from 'dexie-react-hooks'
import { buildJobShare, findMergeTarget, importJobShare, jobShareBytes, jobShareFileName, readJobShare, InvalidJobFileError, type JobImportResult, type JobSharePayload, type MergeTarget } from '../../data/jobShare'
import { readFileBytes } from '../../ui/files'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { ShareIcon, SpinnerIcon, UploadIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'
import { useDevice } from '../../ui/useDevice'
import { useNames } from '../../ui/useNames'
import { usePdfShare } from '../reports/usePdfShare'
import type { Job } from '../../domain/types'

/**
 * "Share job": a .rtjob file with this job only, to the share sheet (mail, Drive…) or downloaded.
 * On a technician's phone it is "Send to the lead" (1.40): same file, with the technician's name in it.
 */
export function ShareJobButton({ job, title }: { job: Job; title: string }) {
  const { t } = useTranslation()
  const { tech, owner } = useDevice()
  const share = usePdfShare(title)
  const build = async () => {
    const bytes = await jobShareBytes(await buildJobShare(db, job.id, tech ? owner?.name : undefined))
    return new File([bytes], jobShareFileName(job, tech ? owner?.name : undefined), { type: 'application/octet-stream' })
  }
  const [label, now] = tech ? [t('jobShare.toLead'), t('jobShare.toLeadNow')] : [t('jobShare.share'), t('jobShare.shareNow')]
  return (
    <>
      <Button variant={share.ready || tech ? 'primary' : 'secondary'} disabled={share.busy} icon={share.busy ? SpinnerIcon : ShareIcon} onClick={() => share.run(build)}>
        {share.ready ? now : label}
      </Button>
      {share.failed && <span role="alert" className="text-sm text-alert">{t('jobShare.error')}</span>}
    </>
  )
}

/** What the file holds, before importing: its title (with the other device's names) and how much comes with it. */
const describe = (p: JobSharePayload, typeName: (r: Record<string, unknown>) => string) => {
  const job = p.job as unknown as Job
  const find = (list: Array<{ id: string; [k: string]: unknown }>, id?: string) => list.find((x) => x.id === id)
  const type = find(p.catalogs.jobTypes, job.jobTypeId)
  const title = [type ? typeName(type) : '', String(find(p.catalogs.models, job.modelId)?.name ?? '')].filter(Boolean).join(' · ') + (job.quantity > 1 ? ` ×${job.quantity}` : '')
  const n = (k: keyof JobSharePayload['tables']) => (p.tables[k] ?? []).filter((r) => !r.deletedAt).length
  // The sender: named in the file, or else whoever has time in it (files from before 1.40.0-beta.14).
  const people = [...new Set((p.tables.timeEntries ?? []).filter((e) => !e.deletedAt).map((e) => String(find(p.catalogs.people, e.personId as string)?.name ?? '')).filter(Boolean))]
  return { from: p.from ?? people.join(', '), title, order: job.orderNumber, customer: String(find(p.catalogs.customers, job.customerId)?.name ?? ''), sessions: n('timeEntries'), photos: n('photos'), torque: n('torqueMeasurements'), stages: n('jobStages') }
}

/**
 * "Import job": reads a .rtjob, shows what it is and where it goes: joined to the same job when it is here
 * already (same job, or same order and model), or as a new job. The person can pick another job or "new".
 */
export function ImportJobButton() {
  const { t } = useTranslation()
  const f = useFormat()
  const nav = useNavigate()
  const names = useNames()
  const input = useRef<HTMLInputElement>(null)
  const [payload, setPayload] = useState<JobSharePayload | null>(null)
  const [found, setFound] = useState<MergeTarget | undefined>()
  /** '' = new job; otherwise the id of the job it is joined to. */
  const [into, setInto] = useState('')
  const jobs = useLiveQuery(async () => (payload ? (await db.jobs.orderBy('receivedAt').reverse().toArray()).filter((j) => !j.deletedAt) : []), [payload])
  const [done, setDone] = useState<JobImportResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const typeName = (r: Record<string, unknown>) => String(r.name || (r.builtinKey ? t(`seed.jobTypes.${String(r.builtinKey)}`) : ''))
  const info = payload ? describe(payload, typeName) : null

  const pick = async (file?: File) => {
    if (!file) return
    setError('')
    try {
      const p = await readJobShare(await readFileBytes(file))
      const target = await findMergeTarget(db, p)
      setFound(target)
      setInto(target?.job.id ?? '')
      setPayload(p)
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
      setDone(await importJobShare(db, payload, into || null))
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
          <Button variant="primary" mutates disabled={busy} onClick={() => void add()}>{into ? t('jobShare.join') : t('jobShare.add')}</Button>
        </>}>
        {info && payload && (
          <div className="space-y-2 text-sm">
            {info.from && <p className="text-base">{t('jobShare.sentBy')} <b>{info.from}</b></p>}
            <p className="text-base font-semibold">{info.title}</p>
            <p className="text-muted">{[info.order, info.customer, t('jobShare.madeOn', { date: f.dateTime(payload.createdAt) })].filter(Boolean).join(' · ')}</p>
            <p>{[t('jobShare.stages', { count: info.stages }), t('jobShare.sessions', { count: info.sessions }), t('jobShare.photos', { count: info.photos }), t('jobShare.readings', { count: info.torque })].join(' · ')}</p>
            <fieldset className="space-y-2 rounded-lg border border-border p-3">
              <legend className="px-1 font-semibold">{t('jobShare.where')}</legend>
              {found && (
                <label className="flex min-h-11 items-start gap-2">
                  <input type="radio" name="into" className="mt-1 size-5" checked={into === found.job.id} onChange={() => setInto(found.job.id)} />
                  <span>
                    <span className="font-semibold">{t('jobShare.joinFound', { title: names.jobTitle(found.job) })}</span>
                    <span className="block text-muted">{[found.job.orderNumber, names.customer(found.job.customerId)].filter(Boolean).join(' · ')} · {found.by === 'same' ? t('jobShare.foundSame') : t('jobShare.foundOrder')}</span>
                  </span>
                </label>
              )}
              <label className="flex min-h-11 items-start gap-2">
                <input type="radio" name="into" className="mt-1 size-5" checked={!!into && into !== found?.job.id} onChange={() => setInto(jobs?.find((j) => j.id !== found?.job.id)?.id ?? '')} disabled={!jobs?.some((j) => j.id !== found?.job.id)} />
                <span className="flex-1">
                  <span>{t('jobShare.joinOther')}</span>
                  {!!into && into !== found?.job.id && (
                    <select aria-label={t('jobShare.joinOther')} className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-surface-2 px-2" value={into} onChange={(e) => setInto(e.target.value)}>
                      {jobs?.filter((j) => j.id !== found?.job.id).map((j) => <option key={j.id} value={j.id}>{[names.jobTitle(j), j.orderNumber, f.date(j.receivedAt)].filter(Boolean).join(' · ')}</option>)}
                    </select>
                  )}
                </span>
              </label>
              <label className="flex min-h-11 items-start gap-2">
                <input type="radio" name="into" className="mt-1 size-5" checked={!into} onChange={() => setInto('')} />
                <span>{t('jobShare.asNew')}</span>
              </label>
            </fieldset>
            <p className="text-muted">{into ? t('jobShare.joinHelp') : t('jobShare.importHelp')}</p>
          </div>
        )}
      </Modal>

      <Modal open={!!done} title={done?.merged ? t('jobShare.joinedTitle') : t('jobShare.doneTitle')} onClose={() => setDone(null)}
        footer={<>
          <Button onClick={() => setDone(null)}>{t('common.close')}</Button>
          <Button variant="primary" onClick={() => { const id = done!.jobId; setDone(null); nav(`/admin/jobs/${id}`) }}>{t('jobShare.open')}</Button>
        </>}>
        {done && (
          <div className="space-y-2 text-sm">
            <p>{done.merged ? t('jobShare.joined', { added: done.added, updated: done.updated }) : t('jobShare.done')}</p>
            {done.overlaps.length > 0 && (
              <div role="alert" className="rounded-lg border border-warn p-2">
                <p className="font-semibold">{t('jobShare.overlaps', { count: done.overlaps.length })}</p>
                <ul className="list-disc pl-5">{done.overlaps.map((o, i) => <li key={i}>{o.person} · {f.dateTime(o.startAt)}</li>)}</ul>
              </div>
            )}
            {done.conflicts.length > 0 && <p className="text-muted">{t('jobShare.conflicts', { fields: done.conflicts.map((k) => t(`jobShare.field.${k}`)).join(', ') })}</p>}
            {done.newPeople.length > 0 && <p>{t('jobShare.newPeople', { count: done.newPeople.length, names: done.newPeople.join(', ') })}</p>}
            {done.closedSessions > 0 && <p className="text-muted">{t('jobShare.closed', { count: done.closedSessions })}</p>}
          </div>
        )}
      </Modal>
    </>
  )
}
