import { useState } from 'react'
import { BoltIcon, CheckIcon, PlusIcon, XIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { newId, now } from '../../data/ids'
import { audit } from '../../data/audit'
import type { PartUsed } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Collapsible } from '../../ui/Collapsible'
import { useFormat } from '../../ui/hooks'

const empty = { partNumber: '', description: '', quantity: '1', deliveredCorrect: true, errorReason: '', waitMinutes: '' }

/** Parts used on a job and whether the warehouse delivered them correctly. */
export function PartsPanel({ jobId }: { jobId: string }) {
  const { t } = useTranslation()
  const f = useFormat()
  const parts = useLiveQuery(async () => (await db.parts.where('jobId').equals(jobId).toArray()).filter((p) => !p.deletedAt).sort((a, b) => a.createdAt - b.createdAt), [jobId])
  const [form, setForm] = useState(empty)
  /** 1.40 (S6): the form opens from a button; most jobs use no parts. */
  const [adding, setAdding] = useState(false)
  const set = <K extends keyof typeof empty>(k: K, v: (typeof empty)[K]) => setForm((x) => ({ ...x, [k]: v }))
  const add = async () => {
    if (!form.partNumber.trim()) return
    const t0 = now()
    const p: PartUsed = {
      id: newId(), createdAt: t0, updatedAt: t0, jobId,
      partNumber: form.partNumber.trim(), description: form.description.trim() || undefined,
      quantity: Math.max(1, Number(form.quantity) || 1), deliveredCorrect: form.deliveredCorrect,
      errorReason: form.deliveredCorrect ? undefined : form.errorReason.trim() || undefined,
      waitMinutes: form.waitMinutes ? Math.max(0, Number(form.waitMinutes)) : undefined,
    }
    await db.parts.add(p)
    await audit(db, 'part', p.id, 'create', undefined, p)
    setForm(empty)
    setAdding(false)
  }
  const remove = async (p: PartUsed) => {
    const after = { ...p, deletedAt: now(), updatedAt: now() }
    await db.parts.put(after)
    await audit(db, 'part', p.id, 'delete', p, after)
  }
  return (
    <Collapsible id="job.parts" icon={BoltIcon} title={t('parts.short')} summary={parts?.length ? String(parts.reduce((n, p) => n + p.quantity, 0)) : t('parts.noneShort')}>
      {parts && parts.length > 0 && (
        <div className="mb-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-muted">
              <th className="py-1">{t('parts.number')}</th><th>{t('parts.description')}</th><th className="text-right">{t('parts.quantity')}</th><th>{t('parts.delivery')}</th><th className="text-right">{t('parts.wait')}</th><th />
            </tr></thead>
            <tbody>
              {parts.map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="py-1 font-mono font-medium">{p.partNumber}</td>
                  <td>{p.description}</td>
                  <td className="text-right tabular-nums">{p.quantity}</td>
                  <td>{p.deliveredCorrect ? <span className="chip chip-ok"><CheckIcon size={13} />{t('parts.correct')}</span> : <span className="chip chip-alert whitespace-normal"><XIcon size={13} className="shrink-0" />{t('parts.wrong')}{p.errorReason ? `: ${p.errorReason}` : ''}</span>}</td>
                  <td className="text-right tabular-nums">{p.waitMinutes != null ? `${f.number(p.waitMinutes)} min` : ''}</td>
                  <td className="text-right"><Button variant="ghost" mutates className="!text-alert" onClick={() => void remove(p)}>{t('common.delete')}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!adding && <Button mutates icon={PlusIcon} onClick={() => setAdding(true)}>{t('parts.add')}</Button>}
      {!parts?.length && !adding && <p className="mt-2 text-sm text-muted">{t('parts.none')}</p>}
      {adding && <form className="grid gap-2 sm:grid-cols-6" onSubmit={(e) => { e.preventDefault(); void add() }}>
        <input className="input sm:col-span-2" placeholder={t('parts.number')} aria-label={t('parts.number')} value={form.partNumber} onChange={(e) => set('partNumber', e.target.value)} />
        <input className="input sm:col-span-3" placeholder={t('parts.description')} aria-label={t('parts.description')} value={form.description} onChange={(e) => set('description', e.target.value)} />
        <input className="input" inputMode="numeric" pattern="[0-9]*" aria-label={t('parts.quantity')} value={form.quantity} onFocus={(e) => e.target.select()} onChange={(e) => set('quantity', e.target.value.replace(/\D/g, ''))} />
        <label className="flex min-h-11 items-center gap-2 sm:col-span-2"><input type="checkbox" className="h-5 w-5" checked={form.deliveredCorrect} onChange={(e) => set('deliveredCorrect', e.target.checked)} />{t('parts.deliveredCorrect')}</label>
        {!form.deliveredCorrect && <input className="input sm:col-span-2" placeholder={t('parts.errorReason')} aria-label={t('parts.errorReason')} value={form.errorReason} onChange={(e) => set('errorReason', e.target.value)} />}
        <input className="input" type="number" min={0} inputMode="numeric" placeholder={t('parts.waitMin')} aria-label={t('parts.waitMin')} value={form.waitMinutes} onChange={(e) => set('waitMinutes', e.target.value)} />
        <Button type="submit" variant="primary" mutates>{t('common.save')}</Button>
        <Button onClick={() => { setForm(empty); setAdding(false) }}>{t('common.cancel')}</Button>
      </form>}
    </Collapsible>
  )
}
