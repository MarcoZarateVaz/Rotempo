import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AddOrder } from './OrderNumber'
import { useSides } from './OrderSides'
import { cardKey } from '../../domain/orderCards'
import { useNavigate } from 'react-router'
import { db } from '../../data/db'
import { useLiveQuery } from 'dexie-react-hooks'
import { jobShareTextFile, buildJobShare, findMergeTarget, importJobShare, sameModelJobs, sameOrderJobs, jobShareBundleBytes, jobShareBundleName, jobShareBytes, jobShareFileName, nameDoubts, readJobShares, InvalidJobFileError, type NameDoubt, type PeopleAnswers, type Difference, type JobImportResult, type JobSharePayload, type MergeTarget } from '../../data/jobShare'
import { NewerFileError } from '../../data/backup'
import { readFileBytes } from '../../ui/files'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { SendIcon, ShareIcon, SpinnerIcon, UploadIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'
import { readHandoff, type Handoff } from '../../data/jobHandoff'
import { ReceiveJobDialog } from '../handoff/HandoffDialogs'
import { useDevice } from '../../ui/useDevice'
import { useNames } from '../../ui/useNames'
import { usePdfShare } from '../reports/usePdfShare'
import { canShareFile } from '../reports/exportJobPdf'
import { punch, useJustFinished } from '../punch/guard'
import { useSettings } from '../../stores/settingsStore'
import { formatHours } from '../../domain/time'
import { isFinished, markSent, unsentIds, useUnsent } from '../../data/sendState'
import { markReceived, markTeam, useSync, type Held } from '../../data/sync'
import { SyncNotice } from '../sync/SyncNotice'
import type { Job } from '../../domain/types'

/** Sends one or more jobs in one file: the share sheet (mail, Drive…), or a download when there is none. */
function useSendJobs(jobs: Job[], title: string, onSent?: (how: 'shared' | 'downloaded', file: string) => void) {
  const { tech, owner } = useDevice()
  const shift = useSettings((s) => s.settings.workSchedule)
  const share = usePdfShare(title)
  const [done, setDone] = useState(false)
  const sent = useRef<{ at: number; ids: string[] }>({ at: 0, ids: [] })
  const send = async () => {
    if (!share.ready) for (const j of jobs) if (!(await punch.beforeSend(j.id))) return
    share.run(build, (how, file) => {
      // With sync on only the server's answer counts: marked here, the job would never go to it.
      if (!useSettings.getState().settings.syncOn) sent.current.ids.forEach((id) => markSent(id, sent.current.at))
      setDone(true)
      onSent?.(how, file)
    })
  }
  const build = async () => {
    sent.current = { at: Date.now(), ids: jobs.map((j) => j.id) }
    const who = tech ? owner?.name : undefined
    const files = []
    for (const j of jobs) files.push(await buildJobShare(db, j.id, who, tech && owner ? { id: owner.id, shift, team: useSync.getState().team } : undefined))
    const bytes = files.length === 1 ? await jobShareBytes(files[0]!) : await jobShareBundleBytes(files)
    const file = new File([bytes], files.length === 1 || new Set(jobs.map(cardKey)).size === 1 ? jobShareFileName(jobs[0]!, who) : jobShareBundleName(files.length, who), { type: 'application/octet-stream' })
    // Share sheets refuse .rtjob, and Android's says so only when sharing (canShare answers yes, then share fails):
    // it always goes as a text attachment. With no share sheet at all it is downloaded as .rtjob.
    const text = jobShareTextFile(bytes, file.name)
    return canShareFile(text) ? text : file
  }
  return { ...share, send, sent: done }
}

/**
 * "Send to the lead" for finished jobs (1.42): one, or all of them in one file. Where it sits goes away once they are
 * sent, so what happened is told to `onSent`.
 */
export function SendToLeadButton({ jobs, label, big, small, onSent }: { jobs: Job[]; label?: string; big?: boolean; /** One of several in a list: it leaves the main color to the button that sends them all. */ small?: boolean; onSent?: (how: 'shared' | 'downloaded', file: string) => void }) {
  const { t } = useTranslation()
  const { busy, ready, failed, send } = useSendJobs(jobs, t('jobShare.toLead'), onSent)
  return (
    <>
      <Button variant={small && !ready ? 'secondary' : 'primary'} big={big} className={small ? '' : 'w-full'} disabled={busy} icon={busy ? SpinnerIcon : ShareIcon} onClick={() => void send()}>{ready ? t('jobShare.toLeadNow') : label ?? t('jobShare.toLead')}</Button>
      {failed && <span role="alert" className="text-sm text-alert">{t('jobShare.error')}</span>}
    </>
  )
}

/** Right after finishing a job on a technician's phone: send it to the lead now, or later (it stays among the open ones). */
export function SendAfterFinish() {
  const { t } = useTranslation()
  const names = useNames()
  const { jobId } = useJustFinished()
  const [saved, setSaved] = useState('')
  const job = useLiveQuery(async () => (jobId ? await db.jobs.get(jobId) : undefined), [jobId])
  const close = () => { setSaved(''); useJustFinished.setState({ jobId: null }) }
  const sides = useSides(job)
  // One order, one send (1.43): with other kinds of piece still open, it waits for them.
  const open = !!jobId && job?.id === jobId && isFinished(job) && !!sides?.some((j) => j.id === jobId) && sides.every(isFinished)
  const jobs = sides?.filter((j) => j.id === jobId || unsentIds().has(j.id)) ?? []
  return (
    <Modal sheet open={open} title={saved ? t('jobShare.sentTitle') : t('jobShare.finishedTitle')} onClose={close}
      footer={saved ? <Button big className="w-full" onClick={close}>{t('common.close')}</Button> : open && <>
        <SendToLeadButton big jobs={jobs} onSent={(how, file) => (how === 'downloaded' ? setSaved(file) : close())} />
        <Button className="w-full" onClick={close}>{t('jobShare.later')}</Button>
      </>}>
      {open && (
        <div className="space-y-2">
          <p className={job.orderNumber ? 'font-mono text-xl font-bold tracking-tight' : 'text-lg font-semibold'}>{job.orderNumber || t('jobs.noOrder')}</p>
          {(jobs.length ? jobs : [job]).map((j) => <p key={j.id} className="text-sm text-muted">{names.jobTitle(j)}</p>)}
          {!job.orderNumber && !saved && <div className="space-y-1"><p className="text-sm">{t('jobs.noOrderSend')}</p><AddOrder job={job} /></div>}
          {saved ? <p role="status" className="notice text-sm" data-testid="share-downloaded">{t('jobShare.downloaded', { name: saved })}</p> : <p className="text-sm">{t('jobShare.finishedText')}</p>}
        </div>
      )}
    </Modal>
  )
}

/**
 * "Share job": a .rtjob file with this job only, to the share sheet (mail, Drive…) or downloaded.
 * On a technician's phone it is "Send to the lead" (1.40): same file, with the technician's name in it. On the lead's,
 * for a job that came from technicians, it goes back to them with everyone's stages (1.42).
 */
export function useShareJob(job: Job, title: string) {
  const { t } = useTranslation()
  const { tech } = useDevice()
  // The whole order once all of it is finished; before that, only this kind of piece.
  const sides = useSides(job)
  const whole = tech && !!sides?.length && sides.every(isFinished)
  const share = useSendJobs(whole ? sides : [job], title)
  /** Finished here and not sent yet. */
  const unsent = useUnsent().has(job.id) && isFinished(job)
  const back = !tech && Object.keys(job.sources ?? {}).length > 0
  const [name, now] = tech ? [t('jobShare.toLead'), t('jobShare.toLeadNow')] : [t(back ? 'jobShare.giveBack' : 'jobShare.share'), t('jobShare.shareNow')]
  return { ...share, unsent: tech && unsent, icon: share.busy ? SpinnerIcon : SendIcon, label: share.ready ? now : name }
}

/** How sending went, and what is missing in what was sent. */
export function ShareJobNotes({ job, share }: { job: Job; share: ReturnType<typeof useShareJob> }) {
  const { t } = useTranslation()
  const { tech, owner } = useDevice()
  // Still punched in here: the file only has the time until now, so it has to be sent again after punching out.
  const stillIn = useLiveQuery(async () => !!owner && (await db.timeEntries.where('jobId').equals(job.id).toArray()).some((e) => !e.deletedAt && e.kind === 'work' && e.endAt === undefined && e.personId === owner.id), [job.id, owner?.id])
  return (
    <>
      {share.unsent && <p><span className="chip chip-warn" data-testid="unsent-chip">{t('jobShare.unsent')}</span></p>}
      {tech && stillIn && share.sent && <p className="text-sm text-warn" data-testid="still-in">{t('jobShare.stillIn')}</p>}
      {share.failed && <p role="alert" className="text-sm text-alert">{t('jobShare.error')}</p>}
      {share.downloaded && <p role="status" className="notice text-sm" data-testid="share-downloaded">{t('jobShare.downloaded', { name: share.downloaded })}</p>}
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
  const f = useFormat()
  const { tech } = useDevice()
  const span = (s?: [number, number]) => (s ? `${f.time(s[0])} – ${f.time(s[1])}` : t('jobShare.deletedTime'))
  const list = (a: Difference[], key: 'took' | 'kept') => a.map((d) => {
    const name = t(`jobShare.field.${d.field}`)
    return d.mine || d.theirs ? `${name} (${t(`jobShare.${key}`, { mine: d.mine || '—', theirs: d.theirs || '—' })})` : name
  }).join(', ')
  return (
    <>
      {r.late && <p role="alert" className="notice notice-warn font-semibold">{t(`jobShare.late.${r.late.status}`, { hours: formatHours(r.late.ms, f.locale) })}</p>}
      {r.part && (
        <p className="font-semibold">{t('jobShare.part', { name: r.part.name || t('quick.someone') })}{' '}
          <span className="font-normal">{[r.part.stages > 0 && t('jobShare.partStages', { count: r.part.stages }), r.part.others.length > 0 && t('jobShare.partOthers', { names: r.part.others.join(', ') })].filter(Boolean).join(' ')}</span></p>
      )}
      {r.kept.length > 0 && (
        <div role="alert" className="text-warn">
          <p>{t('jobShare.keptTimes', { count: r.kept.length })}</p>
          <ul className="list-disc pl-5">{r.kept.map((k, i) => <li key={i}>{[k.person, f.weekday(k.startAt)].filter(Boolean).join(' · ')}: {t('jobShare.kept', { mine: span(k.mine), theirs: span(k.theirs) })}</li>)}</ul>
        </div>
      )}
      {r.changed.length > 0 && <p>{t(tech ? 'jobShare.changedByLead' : 'jobShare.changed', { fields: list(r.changed, 'took') })}</p>}
      {r.conflicts.length > 0 && <p role="alert" className="text-warn">{t('jobShare.conflicts', { fields: list(r.conflicts, 'kept') })}</p>}
      {r.twin && <p role="alert" className="text-warn">{t('jobShare.twin')}</p>}
      {r.extraPieces && <p role="alert" className="text-warn">{t('jobShare.extraPieces', { ...r.extraPieces })}</p>}
    </>
  )
}

/** One answer per repeated name: the same person with another phone, or another one, with a name to tell them apart. */
type Answers = Record<string, { same?: boolean; name: string }>
const answered = (doubts: NameDoubt[], a: Answers) => doubts.every((d) => a[d.id]?.same !== undefined && (a[d.id]!.same || !!a[d.id]!.name.trim()))
const toPeople = (doubts: NameDoubt[], a: Answers): PeopleAnswers => Object.fromEntries(doubts.map((d) => [d.id, a[d.id]?.same === false ? { name: a[d.id]!.name.trim() } : 'same' as const]))

function WhoIsWho({ doubts, answers, onChange }: { doubts: NameDoubt[]; answers: Answers; onChange: (a: Answers) => void }) {
  const { t } = useTranslation()
  return doubts.map((d) => {
    const a = answers[d.id] ?? { name: `${d.name} 2` }
    const set = (p: Partial<typeof a>) => onChange({ ...answers, [d.id]: { ...a, ...p } })
    return (
      <fieldset key={d.id} className="space-y-1 rounded-lg border border-warn p-3" data-testid="who-is-who">
        <legend className="px-1 font-semibold">{t('jobShare.sameWho', { name: d.name })}</legend>
        <p className="text-muted">{t('jobShare.sameWhoHelp', { name: d.name })}</p>
        <label className="flex min-h-11 items-center gap-2"><input type="radio" name={`who-${d.id}`} className="size-5" checked={a.same === true} onChange={() => set({ same: true })} />{t('jobShare.sameYes')}</label>
        <label className="flex min-h-11 items-center gap-2"><input type="radio" name={`who-${d.id}`} className="size-5" checked={a.same === false} onChange={() => set({ same: false })} />{t('jobShare.sameNo', { name: d.name })}</label>
        {a.same === false && <label className="label block">{t('jobShare.otherName')}<input className="input mt-1" value={a.name} onChange={(e) => set({ name: e.target.value })} /></label>}
      </fieldset>
    )
  })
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
  const [handoff, setHandoff] = useState<Handoff | undefined>()
  const [busy, setBusy] = useState(false)
  const typeName = (r: Record<string, unknown>) => String(r.name || (r.builtinKey ? t(`seed.jobTypes.${String(r.builtinKey)}`) : ''))
  const info = payload ? describe(payload, typeName) : null
  /** Whose job it is. A file without a customer says so, or it looks like the app lost it (Joker, 1.61.1). */
  const orderAndCustomer = (d: ReturnType<typeof describe>) => [d.order, d.customer || t('jobs.noCustomer')].filter(Boolean).join(' · ')
  /** Names of someone already here, from another phone. */
  const [doubts, setDoubts] = useState<NameDoubt[]>([])
  const [answers, setAnswers] = useState<Answers>({})
  const { tech } = useDevice()
  const bring = async (p: JobSharePayload, where?: string | null) => {
    const pending = new Set(unsentIds())
    const r = await importJobShare(db, p, where, { people: toPeople(doubts, answers) })
    // On a technician's phone, what the lead gives back is not something to send again.
    if (tech && !pending.has(r.jobId)) markSent(r.jobId, Date.now())
    return r
  }
  const ask = async (list: JobSharePayload[]) => { setAnswers({}); setDoubts(await nameDoubts(db, list)) }

  // Several files at once (1.40, Joker): read them all, oldest first, and join each to its job by itself.
  const [batch, setBatch] = useState<Array<{ name: string; payload?: JobSharePayload; /** Made by a newer app. */ newer?: boolean; /** It came through the server. */ sync?: Held }> | null>(null)
  const [batchDone, setBatchDone] = useState<Array<{ name: string; payload?: JobSharePayload; result?: JobImportResult; error?: boolean; newer?: boolean }> | null>(null)
  const pickMany = async (files: File[]) => {
    setError('')
    const read = (await Promise.all(files.map(async (file): Promise<NonNullable<typeof batch>> => {
      try { return (await readJobShares(await readFileBytes(file))).map((payload) => ({ name: file.name, payload })) } catch (e) { return [{ name: file.name, newer: e instanceof NewerFileError }] }
    }))).flat()
    if (input.current) input.current.value = ''
    read.sort((a, b) => (a.payload?.createdAt ?? Infinity) - (b.payload?.createdAt ?? Infinity))
    await ask(read.flatMap((b) => b.payload ?? []))
    setBatch(read)
  }
  const importAll = async () => {
    if (!batch) return
    setBusy(true)
    const out: NonNullable<typeof batchDone> = []
    for (const b of batch) {
      if (!b.payload) { out.push({ ...b, error: true }); continue }
      try {
        const result = await bring(b.payload)
        out.push({ ...b, result })
        if (b.sync) { await markTeam(result.jobId, b.payload, b.sync.team); await markReceived(b.sync.key, b.sync.at) }
      } catch (e) { console.error(e); out.push({ ...b, error: true }) }
    }
    setBusy(false)
    setBatch(null)
    setBatchDone(out)
  }
  /** Came through the server: already in, or waiting to know who sent them. */
  const { arrived, held, seen } = useSync()
  const review = async () => { await ask(held.map((h) => h.payload)); setBatch(held.map((h) => ({ name: h.key, payload: h.payload, sync: h }))) }
  const pick = async (file?: File) => {
    if (!file) return
    setError('')
    try {
      const bytes = await readFileBytes(file)
      // Only the format, passed on by a technician.
      const h = readHandoff(new TextDecoder().decode(bytes))
      if (h) return setHandoff(h)
      const all = await readJobShares(bytes)
      // One file with several jobs ("Enviar todo"): the same as several files.
      if (all.length > 1) return void (await pickMany([file]))
      const p = all[0]!
      await ask([p])
      const target = await findMergeTarget(db, p)
      setFound(target)
      setSimilar(target ? [] : p.job.orderNumber ? await sameOrderJobs(db, p) : await sameModelJobs(db, p))
      setInto(target?.job.id ?? '')
      setPayload(p)
    } catch (e) {
      if (!(e instanceof InvalidJobFileError || e instanceof NewerFileError)) console.error(e)
      setError(t(e instanceof NewerFileError ? 'app.newerFile' : 'jobShare.invalid'))
    } finally {
      if (input.current) input.current.value = ''
    }
  }
  const add = async () => {
    if (!payload) return
    setBusy(true)
    try {
      setDone(await bring(payload, into || null))
      setPayload(null)
    } catch (e) {
      console.error(e)
      setError(t('jobShare.importFailed'))
      setPayload(null)
    } finally { setBusy(false) }
  }

  return (
    <>
      <Button icon={UploadIcon} className="max-[389px]:!px-3" onClick={() => input.current?.click()} title={t('jobShare.import')}>{t('jobShare.importShort')}</Button>
      {/* No accept filter: phones grey out a .rtjob they don't know. A wrong file is refused after reading. */}
      <input ref={input} type="file" multiple hidden aria-label={t('jobShare.import')}
        onChange={(e) => { const fs = [...(e.target.files ?? [])]; if (fs.length > 1) void pickMany(fs); else void pick(fs[0]) }} />
      <SyncNotice />
      {arrived.length > 0 && <p role="status" className="notice order-last basis-full items-center text-sm" data-testid="sync-arrived"><span className="mr-auto">{t('sync.arrived', { count: arrived.length })}</span><Button onClick={() => { setBatchDone(arrived); seen() }}>{t('sync.see')}</Button></p>}
      {held.length > 0 && <p role="alert" className="notice notice-warn order-last basis-full items-center text-sm" data-testid="sync-held"><span className="mr-auto">{t('sync.held', { count: held.length })}</span><Button onClick={() => void review()}>{t('sync.answer')}</Button></p>}
      {error && <p role="alert" className="basis-full text-right text-sm text-alert">{error}</p>}

      <ReceiveJobDialog open={!!handoff} initial={handoff} onClose={() => setHandoff(undefined)} onAdded={(id) => nav(`/admin/jobs/${id}`)} />

      <Modal open={!!payload} title={t('jobShare.importTitle')} onClose={() => setPayload(null)}
        footer={<>
          <Button onClick={() => setPayload(null)}>{t('common.cancel')}</Button>
          <Button variant="primary" disabled={busy || !answered(doubts, answers)} onClick={() => void add()}>{into ? t('jobShare.join') : t('jobShare.add')}</Button>
        </>}>
        {info && payload && (
          <div className="space-y-2 text-sm">
            {info.from && <p className="text-base">{t('jobShare.sentBy')} <b>{info.from}</b></p>}
            <p className="text-base font-semibold">{info.title}</p>
            <p className="text-muted">{[orderAndCustomer(info), t('jobShare.madeOn', { date: f.dateTime(payload.createdAt) })].filter(Boolean).join(' · ')}</p>
            <p>{[t('jobShare.stages', { count: info.stages }), t('jobShare.sessions', { count: info.sessions }), t('jobShare.photos', { count: info.photos }), t('jobShare.readings', { count: info.torque })].join(' · ')}</p>
            <WhoIsWho doubts={doubts} answers={answers} onChange={setAnswers} />
            <fieldset className="space-y-2 rounded-lg border border-border p-3">
              <legend className="px-1 font-semibold">{t('jobShare.where')}</legend>
              {similar.length > 0 && <p role="alert" className="notice notice-warn">{payload.job.orderNumber ? t('jobShare.sameOrder', { order: similar[0]!.orderNumber, jobs: similar.map((j) => names.jobTitle(j)).join('; ') }) : t('jobShare.noOrderSimilar', { jobs: similar.map((j) => [names.jobTitle(j), j.orderNumber || names.customer(j.customerId)].filter(Boolean).join(' · ')).join('; ') })}</p>}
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
                    <select aria-label={t('jobShare.joinOther')} className="input mt-1" value={into} onChange={(e) => setInto(e.target.value)}>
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
          <Button variant="primary" disabled={busy || !batch?.some((b) => b.payload) || !answered(doubts, answers)} onClick={() => void importAll()}>{busy ? t('common.working') : t('jobShare.importAll')}</Button>
        </>}>
        {batch && (
          <div className="space-y-3 text-sm">
            <WhoIsWho doubts={doubts} answers={answers} onChange={setAnswers} />
            <ol className="space-y-2">
              {batch.map((b, i) => {
                const d = b.payload ? describe(b.payload, typeName) : null
                return (
                  <li key={i} className="rounded-lg border border-border p-2">
                    {d && b.payload ? (<>
                      <p><span className="font-semibold">{d.from || '—'}</span> · {d.title}</p>
                      <p className="break-words" data-testid="file-job">{orderAndCustomer(d)}</p>
                      <p className="text-muted">{[t('jobShare.madeOn', { date: f.dateTime(b.payload.createdAt) }), t('jobShare.sessions', { count: d.sessions })].filter(Boolean).join(' · ')}</p>
                    </>) : <p className="text-alert">{b.name}: {t(b.newer ? 'app.newerFile' : 'jobShare.notAJob')}</p>}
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
                  <p><span className="font-semibold">{d?.from || b.name}</span>{d && ` · ${d.title}`}</p>
                  {d && <p className="break-words" data-testid="file-job">{orderAndCustomer(d)}</p>}
                  {r ? (<>
                    <p>{r.merged ? t('jobShare.joined', { added: r.added, updated: r.updated }) : t('jobShare.addedNew')}</p>
                    {r.overlaps.length > 0 && <p className="text-warn">{t('jobShare.overlaps', { count: r.overlaps.length })} {r.overlaps.map((o) => `${o.person} · ${f.dateTime(o.startAt)}`).join('; ')}</p>}
                    <Differences r={r} />
                    {!r.merged && !d?.order && <p className="text-warn">{t('jobShare.noOrderDone')}</p>}
                    {r.sameOrder.length > 0 && <p className="text-warn">{t('jobShare.sameOrderDone', { order: d?.order })}</p>}
                    {r.newPeople.length > 0 && <p className="text-muted">{t('jobShare.newPeopleShort', { names: r.newPeople.join(', ') })}</p>}
                  </>) : <p className="text-alert">{d ? t('jobShare.importFailed') : t(b.newer ? 'app.newerFile' : 'jobShare.notAJob')}</p>}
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
