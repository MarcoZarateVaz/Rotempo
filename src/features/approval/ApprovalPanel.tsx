import { useState } from 'react'
import { NoteIcon as PenIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { newId, now } from '../../data/ids'
import { audit } from '../../data/audit'
import { Button } from '../../ui/Button'
import { SignaturePad } from '../../ui/SignaturePad'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { useFormat } from '../../ui/hooks'
import type { Approval } from '../../domain/types'

/** Final approval: name, date and signature drawn on screen. */
export function ApprovalPanel({ jobId }: { jobId: string }) {
  const { t } = useTranslation()
  const approval = useLiveQuery(async () => (await db.approvals.where('jobId').equals(jobId).toArray()).filter((a) => !a.deletedAt).sort((a, b) => b.at - a.at)[0] ?? null, [jobId])
  if (approval === undefined) return null
  return (
    <section className="card">
      <h2 className="mb-2 flex items-center gap-2 font-semibold"><PenIcon size={18} className="text-muted" />{t('approval.title')}</h2>
      {approval ? <Signed a={approval} /> : <SignForm jobId={jobId} />}
    </section>
  )
}

function Signed({ a }: { a: Approval }) {
  const { t } = useTranslation()
  const f = useFormat()
  const url = useBlobUrl(a.signature)
  const revoke = async () => {
    const after = { ...a, deletedAt: now(), updatedAt: now() }
    await db.approvals.put(after)
    await audit(db, 'approval', a.id, 'delete', a, after)
  }
  return (
    <div className="space-y-2">
      <p data-testid="approval-signed"><b>{a.name}</b> · {f.dateTime(a.at)}</p>
      {a.note && <p className="text-muted">{a.note}</p>}
      {url && <img src={url} alt={t('approval.signatureOf', { name: a.name })} className="h-24 rounded border border-border bg-white" />}
      <Button variant="ghost" mutates className="!text-alert" onClick={() => void revoke()}>{t('approval.revoke')}</Button>
    </div>
  )
}

function SignForm({ jobId }: { jobId: string }) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [sig, setSig] = useState<Blob | null>(null)
  const ok = name.trim() && sig
  const save = async () => {
    if (!ok) return
    const t0 = now()
    const a: Approval = { id: newId(), createdAt: t0, updatedAt: t0, jobId, name: name.trim(), at: t0, signature: sig, note: note.trim() || undefined }
    await db.approvals.add(a)
    await audit(db, 'approval', a.id, 'create', undefined, { ...a, signature: undefined })
  }
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">{t('approval.help')}</p>
      <label className="block"><span className="label">{t('approval.name')}</span><input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="block"><span className="label">{t('approval.note')}</span><input className="input mt-1" value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <SignaturePad onChange={setSig} />
      <Button variant="primary" mutates disabled={!ok} onClick={() => void save()}>{t('approval.approve')}</Button>
    </div>
  )
}
