import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { mergeItems, nameTaken, removeItem, renameItem, usesOf, type NamedItem, type NameKind } from '../../data/nameList'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { AlertIcon, TrashIcon } from '../../ui/icons'

export interface NameTarget { kind: NameKind; id: string }

/**
 * Corrects or deletes a customer or a model (1.49, Joker), from the list of the new job form or from "Customers and pieces".
 * A name that another one already has joins the two: it is how the same customer written twice becomes one.
 */
export function NameDialog({ target, onClose, onDone }: {
  target: NameTarget | null
  onClose: () => void
  /** The name it had, and the one it has now (undefined = deleted). */
  onDone?: (before: string, after?: string) => void
}) {
  const { t } = useTranslation()
  const item = useLiveQuery(async () => (target ? (await db.table<NamedItem, string>(target.kind).get(target.id)) ?? null : null), [target?.kind, target?.id])
  const uses = useLiveQuery(async () => (target ? (await usesOf(db, target.kind)).get(target.id) ?? 0 : 0), [target?.kind, target?.id]) ?? 0
  const [name, setName] = useState('')
  const [step, setStep] = useState<'edit' | 'delete' | 'join'>('edit')
  const [other, setOther] = useState<NamedItem | null>(null)
  const [error, setError] = useState('')
  const ready = !!target && item?.id === target.id
  useEffect(() => { if (ready) { setName(item.name); setStep('edit'); setOther(null); setError('') } }, [ready, item?.id, item?.name])
  if (!ready) return null

  const { kind } = target
  const done = (after?: string) => { onDone?.(item.name, after); onClose() }
  const save = async () => {
    const clean = name.trim()
    if (!clean) return setError(t('names.empty'))
    if (clean === item.name) return onClose()
    const same = await nameTaken(db, kind, item.id, clean)
    if (same) { setOther(same); setStep('join'); return }
    await renameItem(db, kind, item.id, clean)
    done(clean)
  }
  const title = step === 'delete' ? t('names.deleteTitle', { name: item.name }) : step === 'join' ? t('names.joinTitle') : t(`names.edit.${kind}`)
  return (
    <Modal open title={title} onClose={onClose}
      footer={step === 'edit' ? <>
        <Button variant="ghost" icon={TrashIcon} className="mr-auto !text-alert" mutates onClick={() => setStep('delete')}>{t('common.delete')}</Button>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="primary" mutates onClick={() => void save()}>{t('common.save')}</Button>
      </> : <>
        <Button onClick={() => setStep('edit')}>{t('common.cancel')}</Button>
        {step === 'delete'
          ? <Button variant="danger" mutates onClick={() => void removeItem(db, kind, item.id).then(() => done())}>{t('common.delete')}</Button>
          : <Button variant="primary" mutates onClick={() => void mergeItems(db, kind, item.id, other!.id).then(() => done(other!.name))}>{t('names.join')}</Button>}
      </>}>
      {step === 'edit' && (
        <div className="space-y-2">
          <label className="label">{t('catalogs.name')}
            <input className="input mt-1" value={name} autoComplete="off" autoCorrect="off" spellCheck={false}
              onChange={(e) => { setName(e.target.value); setError('') }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void save() } }} />
          </label>
          {error && <p role="alert" className="text-sm text-alert">{error}</p>}
          <p className="text-sm text-muted">{uses ? t('names.changes', { count: uses }) : t('names.unused')}</p>
        </div>
      )}
      {step === 'delete' && <p>{uses ? t('names.deleteUsed', { count: uses }) : t('names.deleteUnused')}</p>}
      {step === 'join' && (
        <p className="flex gap-2"><AlertIcon className="shrink-0 text-accent" />
          <span>{t('names.joinText', { name: other!.name })} {uses > 0 && t('names.joinJobs', { count: uses, from: item.name, into: other!.name })} {t('names.joinFinal')}</span>
        </p>
      )}
    </Modal>
  )
}
