import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { buildOrderHandoff, handoffFile, handoffPieces, piecesHere, handoffText, progress, readHandoff, receiveHandoff, refName, type Handoff } from '../../data/jobHandoff'
import type { Job } from '../../domain/types'
import { readFileBytes } from '../../ui/files'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { PlusIcon, ShareIcon, SpinnerIcon, UploadIcon } from '../../ui/icons'
import { useNames } from '../../ui/useNames'
import { usePdfShare } from '../reports/usePdfShare'
import { QrScanner } from './QrScanner'

/** Order, customer and pieces: what tells one job from another. */
function JobId({ order, customer, title }: { order?: string; customer?: string; title: string }) {
  const { t } = useTranslation()
  return (
    <div>
      <p className="font-mono text-xl font-bold tracking-tight">{order || t('handoff.noOrder')}</p>
      <p className="break-words font-semibold">{customer || t('jobs.noCustomer')}</p>
      <p className="break-words text-sm text-muted">{title}</p>
    </div>
  )
}

/** "Pasar a un compañero": the job's format as a QR code for the other phone to read, or as a file when they are not here. */
export function PassJobDialog({ jobs, from, onClose }: { /** The kinds of piece of one order still open. */ jobs: Job[] | null; from: string; onClose: () => void }) {
  const { t } = useTranslation()
  const names = useNames()
  const job = jobs?.[0]
  const ids = jobs?.map((j) => j.id) ?? []
  const share = usePdfShare(t('handoff.pass'))
  // Built again whenever the job or its stages change, so the code always says where the job is now.
  const h = useLiveQuery(async () => (ids.length ? buildOrderHandoff(db, ids, from) : undefined), [ids.join(), from])
  const [qr, setQr] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    setQr(''); setFailed(false)
    if (h) void (async () => {
      try {
        const { toString } = (await import('qrcode')).default
        // The lowest correction gives the biggest squares: a screen has no dirt or folds to correct.
        const svg = await toString(handoffText(h), { type: 'svg', errorCorrectionLevel: 'L', margin: 4 })
        if (alive) setQr(`data:image/svg+xml,${encodeURIComponent(svg)}`)
      } catch (e) { console.error(e); if (alive) setFailed(true) }
    })()
    return () => { alive = false }
  }, [h])
  return (
    <Modal sheet open={!!job} title={t('handoff.pass')} onClose={onClose}
      footer={<>
        <Button className="w-full" disabled={!h || share.busy} icon={share.busy ? SpinnerIcon : ShareIcon} onClick={() => h && share.run(async () => handoffFile(h))}>{share.ready ? t('jobShare.shareNow') : t('handoff.sendFile')}</Button>
        <Button className="w-full" onClick={onClose}>{t('common.close')}</Button>
      </>}>
      {job && (
        <div className="space-y-3">
          <JobId order={job.orderNumber} customer={names.customer(job.customerId)} title={jobs!.map((j) => names.jobTitle(j)).join(' + ')} />
          {failed ? <p role="alert" className="text-sm text-alert">{t('handoff.qrFailed')}</p>
            : qr ? <img src={qr} alt={t('handoff.qrAlt')} data-testid="handoff-qr" className="mx-auto aspect-square w-full max-w-72 rounded-lg bg-white" />
            : <div className="mx-auto aspect-square w-full max-w-72 rounded-lg bg-surface-3" />}
          <p className="text-center text-sm">{t('handoff.howTo')}</p>
          <p className="text-center text-sm text-muted">{t('handoff.without')}</p>
          {share.downloaded && <p role="status" className="notice text-sm">{t('handoff.downloaded', { name: share.downloaded })}</p>}
          {share.failed && <p role="alert" className="text-sm text-alert">{t('jobShare.error')}</p>}
        </div>
      )}
    </Modal>
  )
}

/** What arrived, to check it is the right job before adding it. `onAdded` gets the job's id on this phone. */
function Preview({ h, onAdded, onOpen, onClose }: { h: Handoff; onAdded: (id: string) => void; onOpen: (id: string) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const found = useLiveQuery(async () => piecesHere(db, h), [h])
  // Here already only when every kind of piece is.
  const here = found && (found.every((j) => !!j) ? found[0]! : null)
  const pieces = handoffPieces(h)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const label = (r: string, kind: 'jobTypes' | 'stages') => { const n = refName(r); return n.name ?? t(`seed.${kind}.${n.builtinKey}`) }
  const { current, done } = progress(h)
  const by = new Map<string, number[]>()
  for (const d of done) by.set(d.by, [...(by.get(d.by) ?? []), d.n])
  const add = async () => {
    setBusy(true); setError(false)
    try { onAdded(await receiveHandoff(db, h)) } catch (e) { console.error(e); setError(true); setBusy(false) }
  }
  return (
    <div className="space-y-3">
      <JobId order={h.order} customer={h.customer} title={pieces.map((p) => [label(p.type, 'jobTypes'), p.model].filter(Boolean).join(' · ') + (p.qty > 1 ? ` ×${p.qty}` : '')).join(' + ')} />
      {pieces.length === 1 && !h.whole && h.stages.length > 0 && (
        <div className="rounded-lg border border-border p-3 text-sm">
          <p>{current < 0 ? t('quick.allDone') : <>{t('handoff.isOn', { n: current + 1 })} <b>{label(h.stages[current]![0], 'stages')}</b></>}</p>
          {[...by].map(([name, n]) => <p key={name} className="mt-1 text-muted">{t('handoff.doneBy', { count: n.length, stages: n.join(', '), name: name || t('quick.someone') })}</p>)}
        </div>
      )}
      {here ? <p role="status" className="notice text-sm">{t('handoff.already')}</p> : <p className="text-sm">{t('handoff.zero')}</p>}
      {error && <p role="alert" className="text-sm text-alert">{t('jobShare.importFailed')}</p>}
      {here
        ? <Button big variant="primary" className="w-full" onClick={() => onOpen(here.id)}>{t('jobShare.open')}</Button>
        : <Button big mutates variant="primary" className="w-full" icon={PlusIcon} disabled={busy || here === undefined} onClick={() => void add()}>{t('handoff.add')}</Button>}
      <Button className="w-full" onClick={onClose}>{t('common.cancel')}</Button>
    </div>
  )
}

/** "Recibir": reads the code on the other phone's screen (or the file they sent) and adds that job here. */
export function ReceiveJobDialog({ open, initial, onClose, onAdded }: {
  open: boolean
  /** Already read somewhere else ("Importar trabajo"): goes straight to the check. */
  initial?: Handoff
  onClose: () => void
  onAdded: (id: string) => void
}) {
  const { t } = useTranslation()
  const nav = useNavigate()
  const [read, setRead] = useState<Handoff | undefined>()
  const [wrong, setWrong] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const h = initial ?? read
  const close = () => { setRead(undefined); setWrong(''); onClose() }
  const onText = useCallback((text: string) => {
    const got = readHandoff(text)
    setWrong(got ? '' : t('handoff.wrongCode'))
    if (got) setRead(got)
    return !!got
  }, [t])
  const onFile = async (file?: File) => {
    if (!file) return
    const got = readHandoff(new TextDecoder().decode(await readFileBytes(file)))
    if (input.current) input.current.value = ''
    setWrong(got ? '' : t('handoff.wrongFile'))
    setRead(got)
  }
  return (
    <Modal sheet open={open} title={h ? t('handoff.from', { name: h.from || t('quick.someone') }) : t('handoff.receiveTitle')} onClose={close}
      footer={h ? undefined : <>
        <Button className="w-full" icon={UploadIcon} onClick={() => input.current?.click()}>{t('handoff.openFile')}</Button>
        <Button className="w-full" onClick={close}>{t('common.cancel')}</Button>
      </>}>
      {h ? <Preview h={h} onClose={close} onAdded={(id) => { close(); onAdded(id) }} onOpen={(id) => { close(); nav(`/admin/jobs/${id}`) }} /> : (
        <div className="space-y-3">
          <QrScanner onRead={onText} />
          {wrong && <p role="alert" className="text-sm text-alert">{wrong}</p>}
          <input ref={input} type="file" hidden aria-label={t('handoff.openFile')} onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
      )}
    </Modal>
  )
}
