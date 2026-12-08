import { useState } from 'react'
import { AlertIcon, CheckIcon, PlusIcon, RefreshIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { newId, now } from '../../data/ids'
import { audit } from '../../data/audit'
import type { JobItem, LaserMark, LaserParams } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { useFormat } from '../../ui/hooks'
import { PhotoGallery } from '../photos/PhotoGallery'

const PARAMS: Array<keyof LaserParams> = ['power', 'speed', 'frequency', 'passes', 'program']

/** Laser marking per piece: what, where, optional parameters, verification and remarks. */
export function LaserSection({ item, modelId }: { item: JobItem; modelId?: string }) {
  const { t } = useTranslation()
  const f = useFormat()
  const marks = useLiveQuery(async () => (await db.laserMarks.where('jobItemId').equals(item.id).toArray()).filter((m) => !m.deletedAt), [item.id])
  const [edit, setEdit] = useState<LaserMark | 'new' | null>(null)
  return (
    <section className="card space-y-3">
      <div className="flex items-center gap-2">
        <h2 className="mr-auto font-semibold">{t('laser.title')}</h2>
        <Button mutates icon={PlusIcon} onClick={() => setEdit('new')}>{t('laser.add')}</Button>
      </div>
      {!marks?.length && <p className="text-muted">{t('laser.none')}</p>}
      <ul className="space-y-3">
        {marks?.map((m) => (
          <li key={m.id} className="rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold">{m.content}</span>
              <span className="text-sm text-muted">{t(`laser.kind.${m.contentKind}`)}{m.location ? ` · ${m.location}` : ''}</span>
              <span className={`chip ml-auto ${m.verifiedCorrect && m.verifiedLegible ? 'chip-ok' : 'chip-warn'}`}>
                {m.verifiedCorrect && m.verifiedLegible ? <><CheckIcon size={13} />{t('laser.verified')}</> : <><AlertIcon size={13} />{t('laser.notVerified')}</>}
              </span>
              <Button variant="ghost" mutates onClick={() => setEdit(m)}>{t('common.edit')}</Button>
            </div>
            {PARAMS.some((p) => m.params[p]) && (
              <p className="mt-1 text-sm text-muted">{PARAMS.filter((p) => m.params[p]).map((p) => `${t(`laser.param.${p}`)}: ${m.params[p]}`).join(' · ')}</p>
            )}
            {m.remarks.length > 0 && (
              <ul className="mt-1 text-sm">
                {m.remarks.map((r, i) => <li key={i} className="flex items-start gap-1.5"><RefreshIcon size={14} className="mt-0.5 shrink-0 text-muted" /><span>{t('laser.remarkedOn', { date: f.dateTime(r.at) })}: {r.reason}</span></li>)}
              </ul>
            )}
            <div className="mt-2"><PhotoGallery links={{ laserMarkId: m.id }} title={t('laser.evidence')} defaultTags={['marking', 'evidence']} /></div>
          </li>
        ))}
      </ul>
      {edit && <LaserDialog item={item} modelId={modelId} mark={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </section>
  )
}

function LaserDialog({ item, modelId, mark, onClose }: { item: JobItem; modelId?: string; mark?: LaserMark; onClose: () => void }) {
  const { t } = useTranslation()
  const presets = useLiveQuery(async () => (await db.laserPresets.toArray()).filter((p) => !p.deletedAt && (!p.modelId || p.modelId === modelId)), [modelId])
  const [m, setM] = useState<Omit<LaserMark, 'id' | 'createdAt' | 'updatedAt'>>(mark ?? {
    jobId: item.jobId, jobItemId: item.id, content: item.serialNumber ?? '', contentKind: item.serialNumber ? 'serial' : 'text', params: {},
    verifiedCorrect: false, verifiedLegible: false, remarks: [],
  })
  const [remark, setRemark] = useState('')
  const save = async () => {
    const t0 = now()
    const remarks = remark.trim() ? [...m.remarks, { at: t0, reason: remark.trim() }] : m.remarks
    const next: LaserMark = { ...(mark ?? { id: newId(), createdAt: t0 }), ...m, remarks, updatedAt: t0 }
    await db.transaction('rw', [db.laserMarks, db.auditLog], async () => {
      await db.laserMarks.put(next)
      await audit(db, 'laserMark', next.id, mark ? 'update' : 'create', mark, next)
    })
    onClose()
  }
  return (
    <Modal open title={mark ? t('laser.edit') : t('laser.add')} onClose={onClose}
      footer={<><Button onClick={onClose}>{t('common.cancel')}</Button><Button variant="primary" mutates onClick={() => void save()}>{t('common.save')}</Button></>}>
      <div className="space-y-3">
        <label className="label">{t('laser.content')}
          <input className="input mt-1 font-mono" value={m.content} onChange={(e) => setM({ ...m, content: e.target.value })} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">{t('laser.contentKind')}
            <select className="input mt-1" value={m.contentKind} onChange={(e) => setM({ ...m, contentKind: e.target.value as LaserMark['contentKind'] })}>
              {(['text', 'serial', 'code'] as const).map((k) => <option key={k} value={k}>{t(`laser.kind.${k}`)}</option>)}
            </select>
          </label>
          <label className="label">{t('laser.location')}
            <input className="input mt-1" value={m.location ?? ''} onChange={(e) => setM({ ...m, location: e.target.value || undefined })} />
          </label>
        </div>
        <fieldset className="rounded-lg border border-border p-3">
          <legend className="label px-1">{t('laser.params')}</legend>
          {!!presets?.length && (
            <label className="label mb-2">{t('laser.preset')}
              <select className="input mt-1" defaultValue="" onChange={(e) => {
                const p = presets.find((x) => x.id === e.target.value)
                if (p) setM({ ...m, params: { power: p.power, speed: p.speed, frequency: p.frequency, passes: p.passes, program: p.program } })
              }}>
                <option value="">—</option>
                {presets.map((p) => <option key={p.id} value={p.id}>{p.material}</option>)}
              </select>
            </label>
          )}
          <div className="grid grid-cols-2 gap-2">
            {PARAMS.map((p) => (
              <label key={p} className="label">{t(`laser.param.${p}`)}
                <input className="input mt-1" value={m.params[p] ?? ''} onChange={(e) => setM({ ...m, params: { ...m.params, [p]: e.target.value || undefined } })} />
              </label>
            ))}
          </div>
        </fieldset>
        {(['verifiedCorrect', 'verifiedLegible'] as const).map((k) => (
          <label key={k} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="h-5 w-5" checked={m[k]} onChange={(e) => setM({ ...m, [k]: e.target.checked })} />{t(`laser.${k}`)}
          </label>
        ))}
        {mark && (
          <label className="label">{t('laser.remarkReason')}
            <input className="input mt-1" value={remark} onChange={(e) => setRemark(e.target.value)} placeholder={t('laser.remarkHint')} />
          </label>
        )}
      </div>
    </Modal>
  )
}
