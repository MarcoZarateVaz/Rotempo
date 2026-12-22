import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { db } from '../../data/db'
import { useLiveQuery } from 'dexie-react-hooks'
import { jobShareTextFile, buildJobShare, findMergeTarget, importJobShare, sameOrderJobs, jobShareBytes, jobShareFileName, readJobShare, InvalidJobFileError, type Difference, type JobImportResult, type JobSharePayload, type MergeTarget } from '../../data/jobShare'
import { readFileBytes } from '../../ui/files'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { ShareIcon, SpinnerIcon, UploadIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'
import { useDevice } from '../../ui/useDevice'
import { useNames } from '../../ui/useNames'
import { usePdfShare } from '../reports/usePdfShare'
import { canShareFile } from '../reports/exportJobPdf'
import { punch } from '../punch/guard'
import { markSent, useUnsent } from '../../data/sendState'
import type { Job } from '../../domain/types'

/**
 * "Share job": a .rtjob file with this job only, to the share sheet (mail, Drive…) or downloaded.
 * On a technician's phone it is "Send to the lead" (1.40): same file, with the technician's name in it.
 */
export function ShareJobButton({ job, title }: { job: Job; title: string }) {
  const { t } = useTranslation()
  const { tech, owner } = useDevice()
  const share = usePdfShare(title)
  const unsent = useUnsent().has(job.id)
  const sentAt = useRef(0)
  // Still punched in here: the file only has the time until now, so it has to be sent again after punching out.
  const stillIn = useLiveQuery(async () => !!owner && (await db.timeEntries.where('jobId').equals(job.id).toArray()).some((e) => !e.deletedAt && e.kind === 'work' && e.endAt === undefined && e.personId === owner.id), [job.id, owner?.id])
  const send = async () => {
    if (!share.ready && !(await punch.beforeSend(job.id))) return
    share.run(build, () => markSent(job.id, sentAt.current))
  }
  const build = async () => {
    sentAt.current = Date.now()
    const bytes = await jobShareBytes(await buildJobShare(db, job.id, tech ? owner?.name : undefined))
    const file = new File([bytes], jobShareFileName(job, tech ? owner?.name : undefined), { type: 'application/octet-stream' })
    // Share sheets refuse .rtjob, and Android's says so only when sharing (canShare answers yes, then share fails):
    // it always goes as a text attachment. With no share sheet at all it is downloaded as .rtjob.
    const text = jobShareTextFile(bytes, file.name)
    return canShareFile(text) ? text : file
  }
  const [label, now] = tech ? [t('jobShare.toLead'), t('jobShare.toLeadNow')] : [t('jobShare.share'), t('jobShare.shareNow')]
  return (
    <>
      <Button variant={share.ready || tech ? 'primary' : 'secondary'} disabled={share.busy} icon={share.busy ? SpinnerIcon : ShareIcon} onClick={() => void send()}>
        {share.ready ? now : label}
      </Button>
      {tech && unsent && <span className="chip chip-warn text-xs" data-testid="unsent-chip">{t('jobShare.unsent')}</span>}
      {tech && stillIn && <p className="basis-full text-sm text-warn" data-testid="still-in">{t('jobShare.stillIn')}</p>}
      {share.failed && <span role="alert" className="text-sm text-alert">{t('jobShare.error')}</span>}
      {share.downloaded && <p role="status" className="notice basis-full text-sm" data-testid="share-downloaded">{t('jobShare.downloaded', { name: share.downloaded })}</p>}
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

/** What the technician changed (taken) and where the file and this phone disagree (kept as it is here). */
function Differences({ r }: { r: JobImportResult }) {
  const { t } = useTranslation()
  const list = (a: Difference[], key: 'took' | 'kept') => a.map((d) => {
    const name = t(`jobShare.field.${d.field}`)
    return d.mine || d.theirs ? `${name} (${t(`jobShare.${key}`, { mine: d.mine || '—', theirs: d.theirs || '—' })})` : name
  }).join(', ')
  return (
    <>
      {r.changed.length > 0 && <p>{t('jobShare.changed', { fields: list(r.changed, 'took') })}</p>}
      {r.conflicts.length > 0 && <p role="alert" className="text-warn">{t('jobShare.conflicts', { fields: list(r.conflicts, 'kept') })}</p>}
      {r.extraPieces && <p role="alert" className="text-warn">{t('jobShare.extraPieces', { ...r.extraPieces })}</p>}
    </>
  )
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
  /** Same order but another type or model: maybe the same job written another way. */
  const [similar, setSimilar] = useState<Job[]>([])
  const jobs = useLiveQuery(async () => (payload ? (await db.jobs.orderBy('receivedAt').reverse().toArray()).filter((j) => !j.deletedAt) : []), [payload])
  const [done, setDone] = useState<JobImportResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const typeName = (r: Record<string, unknown>) => String(r.name || (r.builtinKey ? t(`seed.jobTypes.${String(r.builtinKey)}`) : ''))
  const info = payload ? describe(payload, typeName) : null

  // Several files at once (1.40, Joker): read them all, oldest first, and join each to its job by itself.
  const [batch, setBatch] = useState<Array<{ name: string; payload?: JobSharePayload }> | null>(null)
  const [batchDone, setBatchDone] = useState<Array<{ name: string; payload?: JobSharePayload; result?: JobImportResult; error?: boolean }> | null>(null)
  const pickMany = async (files: File[]) => {
    setError('')
    const read = await Promise.all(files.map(async (file) => {
      try { return { name: file.name, payload: await readJobShare(await readFileBytes(file)) } } catch { return { name: file.name } }
    }))
    if (input.current) input.current.value = ''
    setBatch(read.sort((a, b) => (a.payload?.createdAt ?? Infinity) - (b.payload?.createdAt ?? Infinity)))
  }
  const importAll = async () => {
    if (!batch) return
    setBusy(true)
    const out: NonNullable<typeof batchDone> = []
    for (const b of batch) {
      if (!b.payload) { out.push({ name: b.name, error: true }); continue }
      try { out.push({ ...b, result: await importJobShare(db, b.payload) }) } catch (e) { console.error(e); out.push({ ...b, error: true }) }
    }
    setBusy(false)
    setBatch(null)
    setBatchDone(out)
  }
  const pick = async (file?: File) => {
    if (!file) return
    setError('')
    try {
      const p = await readJobShare(await readFileBytes(file))
      const target = await findMergeTarget(db, p)
      setFound(target)
      setSimilar(target ? [] : await sameOrderJobs(db, p))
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
      <input ref={input} type="file" multiple hidden aria-label={t('jobShare.import')}
        onChange={(e) => { const fs = [...(e.target.files ?? [])]; if (fs.length > 1) void pickMany(fs); else void pick(fs[0]) }} />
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
              {similar.length > 0 && <p role="alert" className="notice notice-warn">{t('jobShare.sameOrder', { order: similar[0]!.orderNumber, jobs: similar.map((j) => names.jobTitle(j)).join('; ') })}</p>}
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
                <input type="radio" name="into" className="mt-1 size-5" checked={!!into && into !== found?.job.id} onChange={() => setInto(similar[0]?.id ?? jobs?.find((j) => j.id !== found?.job.id)?.id ?? '')} disabled={!jobs?.some((j) => j.id !== found?.job.id)} />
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

      <Modal open={!!batch} title={t('jobShare.batchTitle', { count: batch?.length ?? 0 })} onClose={() => setBatch(null)}
        footer={<>
          <Button onClick={() => setBatch(null)}>{t('common.cancel')}</Button>
          <Button variant="primary" mutates disabled={busy || !batch?.some((b) => b.payload)} onClick={() => void importAll()}>{busy ? t('common.working') : t('jobShare.importAll')}</Button>
        </>}>
        {batch && (
          <div className="space-y-3 text-sm">
            <ol className="space-y-2">
              {batch.map((b, i) => {
                const d = b.payload ? describe(b.payload, typeName) : null
                return (
                  <li key={i} className="rounded-lg border border-border p-2">
                    {d && b.payload ? (<>
                      <p><span className="font-semibold">{d.from || '—'}</span> · {d.title}</p>
                      <p className="text-muted">{[d.order, t('jobShare.madeOn', { date: f.dateTime(b.payload.createdAt) }), t('jobShare.sessions', { count: d.sessions })].filter(Boolean).join(' · ')}</p>
                    </>) : <p className="text-alert">{b.name}: {t('jobShare.notAJob')}</p>}
                  </li>
                )
              })}
            </ol>
            <p className="text-muted">{t('jobShare.batchHelp')}</p>
          </div>
        )}
      </Modal>

      <Modal open={!!batchDone} title={t('jobShare.batchDoneTitle')} onClose={() => setBatchDone(null)}
        footer={<Button variant="primary" onClick={() => setBatchDone(null)}>{t('common.close')}</Button>}>
        {batchDone && (
          <ol className="space-y-2 text-sm">
            {batchDone.map((b, i) => {
              const d = b.payload ? describe(b.payload, typeName) : null
              const r = b.result
              return (
                <li key={i} className="rounded-lg border border-border p-2">
                  <p><span className="font-semibold">{d?.from || b.name}</span>{d && ` · ${d.title}${d.order ? ` · ${d.order}` : ''}`}</p>
                  {r ? (<>
                    <p>{r.merged ? t('jobShare.joined', { added: r.added, updated: r.updated }) : t('jobShare.addedNew')}</p>
                    {r.overlaps.length > 0 && <p className="text-warn">{t('jobShare.overlaps', { count: r.overlaps.length })} {r.overlaps.map((o) => `${o.person} · ${f.dateTime(o.startAt)}`).join('; ')}</p>}
                    <Differences r={r} />
                    {r.sameOrder.length > 0 && <p className="text-warn">{t('jobShare.sameOrderDone', { order: d?.order })}</p>}
                    {r.newPeople.length > 0 && <p className="text-muted">{t('jobShare.newPeopleShort', { names: r.newPeople.join(', ') })}</p>}
                  </>) : <p className="text-alert">{d ? t('jobShare.importFailed') : t('jobShare.notAJob')}</p>}
                </li>
              )
            })}
          </ol>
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
            <Differences r={done} />
            {done.newPeople.length > 0 && <p>{t('jobShare.newPeople', { count: done.newPeople.length, names: done.newPeople.join(', ') })}</p>}
            {done.closedSessions > 0 && <p className="text-muted">{t('jobShare.closed', { count: done.closedSessions })}</p>}
          </div>
        )}
      </Modal>
    </>
  )
}
