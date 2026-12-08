import { useRef, useState } from 'react'
import { FileIcon, FilePlainIcon, ImageIcon, PlusIcon, StarIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { newId, now } from '../../data/ids'
import { resolveFields } from '../../data/repositories/sheetRepo'
import type { ModelAttachment, ReferenceSpec, SheetFieldConfig } from '../../domain/types'
import type { FieldType } from '../../domain/sheets'
import { compressImage } from '../../domain/photos'
import { useNames } from '../../ui/useNames'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { downloadBytes } from '../../ui/files'
import { useFieldLabel } from '../sheets/SheetEditor'

/** Model catalog page: main photo, documents/diagrams/PDFs, reference specs, sheet fields and laser presets. */
export function ModelPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const names = useNames()
  const model = useLiveQuery(() => db.models.get(id), [id])
  const company = useSettings((s) => s.settings.dataMode === 'company')
  if (!model) return null
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{names.jobType(model.jobTypeId)} · {model.name}</h1>
      {company ? (
        <>
          <Attachments modelId={model.id} />
          <Specs modelId={model.id} />
          <FieldsConfig jobTypeId={model.jobTypeId} modelId={model.id} />
          <LaserPresets modelId={model.id} />
        </>
      ) : <p className="text-muted">{t('models.companyOnly')}</p>}
    </div>
  )
}

function Attachments({ modelId }: { modelId: string }) {
  const { t } = useTranslation()
  const { photoMaxDim, photoQuality } = useSettings((s) => s.settings)
  const input = useRef<HTMLInputElement>(null)
  const items = useLiveQuery(async () => (await db.modelAttachments.where('modelId').equals(modelId).toArray()).filter((a) => !a.deletedAt), [modelId])
  const main = items?.find((a) => a.isMain && a.kind === 'photo') ?? items?.find((a) => a.kind === 'photo')
  const mainUrl = useBlobUrl(main?.blob)
  const add = async (files: FileList | null) => {
    for (const file of Array.from(files ?? [])) {
      const isImg = file.type.startsWith('image/')
      const blob = isImg ? (await compressImage(file, { maxDim: photoMaxDim, quality: photoQuality })).blob : file
      const t0 = now()
      await db.modelAttachments.add({ id: newId(), createdAt: t0, updatedAt: t0, modelId, name: file.name, mime: isImg ? 'image/jpeg' : file.type, blob, kind: isImg ? 'photo' : 'document', isMain: isImg && !main })
    }
    if (input.current) input.current.value = ''
  }
  const setMain = async (a: ModelAttachment) => {
    await db.transaction('rw', db.modelAttachments, async () => {
      for (const x of items ?? []) if (x.isMain) await db.modelAttachments.put({ ...x, isMain: false, updatedAt: now() })
      await db.modelAttachments.put({ ...a, isMain: true, updatedAt: now() })
    })
  }
  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">{t('models.attachments')}</h2>
      <div className="flex flex-wrap gap-4">
        <div className="flex h-48 w-48 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface">
          {mainUrl ? <img src={mainUrl} alt={t('models.mainPhoto')} className="h-full w-full object-contain" /> : <span className="text-sm text-muted">{t('models.noPhoto')}</span>}
        </div>
        <ul className="min-w-60 flex-1 divide-y divide-border">
          {items?.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              {a.kind === 'photo' ? <ImageIcon size={18} className="shrink-0 text-muted" /> : a.mime === 'application/pdf' ? <FileIcon size={18} className="shrink-0 text-alert" /> : <FilePlainIcon size={18} className="shrink-0 text-muted" />}
              <span className="flex-1 truncate">{a.name}</span>
              {a.kind === 'photo' && !a.isMain && <Button variant="ghost" mutates onClick={() => void setMain(a)}>{t('models.setMain')}</Button>}
              {a.isMain && <span className="chip chip-ok"><StarIcon size={12} />{t('models.mainPhoto')}</span>}
              <Button variant="ghost" onClick={() => downloadBytes(a.blob, a.name, a.mime)}>{t('models.open')}</Button>
              <Button variant="ghost" mutates className="!text-alert" onClick={() => void db.modelAttachments.put({ ...a, blob: new Blob(), deletedAt: now(), updatedAt: now() })}>{t('common.delete')}</Button>
            </li>
          ))}
        </ul>
      </div>
      <Button mutates icon={PlusIcon} onClick={() => input.current?.click()}>{t('models.addFiles')}</Button>
      <input ref={input} type="file" multiple accept="image/*,application/pdf,.dwg,.dxf,.doc,.docx,.xls,.xlsx,.txt" className="hidden" aria-label={t('models.addFiles')} onChange={(e) => void add(e.target.files)} />
    </section>
  )
}

function Specs({ modelId }: { modelId: string }) {
  const { t } = useTranslation()
  const label = useFieldLabel()
  const model = useLiveQuery(() => db.models.get(modelId), [modelId])
  const fields = useLiveQuery(async () => (model ? resolveFields(db, model.jobTypeId, modelId) : []), [model])
  const specs = useLiveQuery(async () => (await db.referenceSpecs.where('modelId').equals(modelId).toArray()).filter((s) => !s.deletedAt), [modelId])
  const customers = useLiveQuery(async () => (await db.customers.toArray()).filter((c) => !c.deletedAt), [])
  const [draft, setDraft] = useState<Partial<ReferenceSpec>>({ fieldKey: 'measuredTorque', unit: 'lbf_in' })
  const put = (s: ReferenceSpec) => db.referenceSpecs.put({ ...s, updatedAt: now() })
  const numOrU = (v: string) => (v.trim() === '' ? undefined : Number(v.replace(',', '.')))
  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">{t('models.specs')}</h2>
      <p className="text-sm text-muted">{t('models.specsHelp')}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead><tr className="text-left text-muted"><th className="py-1">{t('models.field')}</th><th>{t('jobs.customer')}</th><th>{t('models.min')}</th><th>{t('models.max')}</th><th>{t('models.expected')}</th><th>{t('sheets.unitLabel')}</th><th /></tr></thead>
          <tbody>
            {specs?.map((s) => (
              <tr key={s.id} className="border-t border-border">
                <td className="py-1">{label(fields?.find((f) => f.key === s.fieldKey) ?? { key: s.fieldKey, type: 'text' })}</td>
                <td>{customers?.find((c) => c.id === s.customerId)?.name ?? t('models.anyCustomer')}</td>
                <td><input className="input w-24" defaultValue={s.min ?? ''} aria-label={t('models.min')} onBlur={(e) => void put({ ...s, min: numOrU(e.target.value) })} /></td>
                <td><input className="input w-24" defaultValue={s.max ?? ''} aria-label={t('models.max')} onBlur={(e) => void put({ ...s, max: numOrU(e.target.value) })} /></td>
                <td><input className="input w-32" defaultValue={s.expected ?? ''} aria-label={t('models.expected')} onBlur={(e) => void put({ ...s, expected: e.target.value || undefined })} /></td>
                <td>{s.unit ? t(`sheets.unit.${s.unit}`, { defaultValue: s.unit }) : ''}</td>
                <td><Button variant="ghost" mutates className="!text-alert" onClick={() => void put({ ...s, deletedAt: now() })}>{t('common.delete')}</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form className="grid gap-2 sm:grid-cols-7" onSubmit={(e) => {
        e.preventDefault()
        if (!draft.fieldKey) return
        const t0 = now()
        void db.referenceSpecs.add({ id: newId(), createdAt: t0, updatedAt: t0, modelId, fieldKey: draft.fieldKey, customerId: draft.customerId, min: draft.min, max: draft.max, expected: draft.expected, unit: draft.unit })
        setDraft({ fieldKey: draft.fieldKey, unit: draft.unit })
      }}>
        <select className="input sm:col-span-2" aria-label={t('models.field')} value={draft.fieldKey} onChange={(e) => setDraft({ ...draft, fieldKey: e.target.value })}>
          {fields?.map((f) => <option key={f.key} value={f.key}>{label(f)}</option>)}
        </select>
        <select className="input" aria-label={t('jobs.customer')} value={draft.customerId ?? ''} onChange={(e) => setDraft({ ...draft, customerId: e.target.value || undefined })}>
          <option value="">{t('models.anyCustomer')}</option>
          {customers?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input className="input" placeholder={t('models.min')} aria-label={t('models.newMin')} value={draft.min ?? ''} onChange={(e) => setDraft({ ...draft, min: numOrU(e.target.value) })} />
        <input className="input" placeholder={t('models.max')} aria-label={t('models.newMax')} value={draft.max ?? ''} onChange={(e) => setDraft({ ...draft, max: numOrU(e.target.value) })} />
        <select className="input" aria-label={t('sheets.unitLabel')} value={draft.unit ?? ''} onChange={(e) => setDraft({ ...draft, unit: e.target.value || undefined })}>
          <option value="">—</option><option value="lbf_in">{t('sheets.unit.lbf_in')}</option><option value="N_m">{t('sheets.unit.N_m')}</option>
        </select>
        <Button type="submit" variant="primary" mutates>{t('common.add')}</Button>
      </form>
    </section>
  )
}

/** Edit sheet fields (labels, options, tolerance, active, custom fields) for this model or its type. */
function FieldsConfig({ jobTypeId, modelId }: { jobTypeId: string; modelId: string }) {
  const { t } = useTranslation()
  const label = useFieldLabel()
  const [scope, setScope] = useState<'model' | 'type'>('model')
  const scopeModel = scope === 'model' ? modelId : undefined
  const fields = useLiveQuery(async () => {
    const all = (await db.sheetFields.toArray()).filter((r) => !r.deletedAt)
    const resolved = await resolveFields(db, jobTypeId, scopeModel)
    const inactive = all.filter((r) => !r.active && r.jobTypeId === jobTypeId && (r.modelId ?? undefined) === scopeModel)
    return { resolved, inactive, all }
  }, [jobTypeId, scopeModel])
  const [newLabel, setNewLabel] = useState('')
  const [newType, setNewType] = useState<FieldType>('text')
  if (!fields) return null
  const upsert = async (key: string, patch: Partial<SheetFieldConfig>) => {
    const existing = fields.all.find((r) => r.key === key && r.jobTypeId === jobTypeId && (r.modelId ?? undefined) === scopeModel)
    const base = fields.resolved.find((f) => f.key === key) ?? fields.inactive.find((f) => f.key === key)
    const t0 = now()
    const row: SheetFieldConfig = existing
      ? { ...existing, ...patch, updatedAt: t0 }
      : { id: newId(), createdAt: t0, updatedAt: t0, jobTypeId, modelId: scopeModel, key, type: base?.type ?? 'text', builtinKey: base?.builtinKey, label: base?.label,
          options: base?.options, unit: base?.unit, tolerance: base?.tolerance, noCopy: base?.noCopy, order: (base as { order?: number })?.order ?? 99, active: true, ...patch }
    await db.sheetFields.put(row)
  }
  const list = [...fields.resolved.map((f) => ({ ...f, active: true })), ...fields.inactive.map((f) => ({ ...f, active: false }))]
  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-semibold">{t('models.fields')}</h2>
        <select className="input w-auto" value={scope} onChange={(e) => setScope(e.target.value as 'model' | 'type')} aria-label={t('models.scope')}>
          <option value="model">{t('models.scopeModel')}</option>
          <option value="type">{t('models.scopeType')}</option>
        </select>
      </div>
      <p className="text-sm text-muted">{t('models.fieldsHelp')}</p>
      <ul className="divide-y divide-border">
        {list.map((f) => (
          <li key={f.key} className="grid items-center gap-2 py-2 sm:grid-cols-[1fr_2fr_7rem_auto]">
            <input className="input" aria-label={t('catalogs.name')} defaultValue={label(f)} onBlur={(e) => e.target.value.trim() && e.target.value !== label(f) && void upsert(f.key, { label: e.target.value.trim() })} />
            {f.type === 'select'
              ? <input className="input" aria-label={t('models.options')} placeholder={t('models.optionsHint')} defaultValue={(f.options ?? []).join(', ')}
                  onBlur={(e) => void upsert(f.key, { options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />
              : <span className="text-sm text-muted">{t(`models.type.${f.type}`)}</span>}
            {f.type === 'number' || f.type === 'torque'
              ? <input className="input" aria-label={t('models.toleranceLabel')} placeholder={t('models.toleranceLabel')} defaultValue={f.tolerance ?? ''}
                  onBlur={(e) => void upsert(f.key, { tolerance: e.target.value.trim() === '' ? undefined : Number(e.target.value.replace(',', '.')) })} />
              : <span />}
            <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => void upsert(f.key, { active: e.target.checked })} />{t('catalogs.active')}</label>
          </li>
        ))}
      </ul>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => {
        e.preventDefault()
        if (!newLabel.trim()) return
        void upsert(`custom_${newId().slice(0, 8)}`, { label: newLabel.trim(), type: newType, options: newType === 'select' ? [] : undefined, builtinKey: undefined, order: 100 })
        setNewLabel('')
      }}>
        <input className="input flex-1" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder={t('models.newField')} aria-label={t('models.newField')} />
        <select className="input w-auto" value={newType} onChange={(e) => setNewType(e.target.value as FieldType)} aria-label={t('models.fieldType')}>
          {(['text', 'number', 'select', 'torque'] as const).map((x) => <option key={x} value={x}>{t(`models.type.${x}`)}</option>)}
        </select>
        <Button type="submit" variant="primary" mutates>{t('common.add')}</Button>
      </form>
    </section>
  )
}

function LaserPresets({ modelId }: { modelId: string }) {
  const { t } = useTranslation()
  const presets = useLiveQuery(async () => (await db.laserPresets.where('modelId').equals(modelId).toArray()).filter((p) => !p.deletedAt), [modelId])
  const [material, setMaterial] = useState('')
  const keys = ['power', 'speed', 'frequency', 'passes', 'program'] as const
  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">{t('laser.presets')}</h2>
      <p className="text-sm text-muted">{t('laser.presetsHelp')}</p>
      <ul className="divide-y divide-border">
        {presets?.map((p) => (
          <li key={p.id} className="grid items-center gap-2 py-2 sm:grid-cols-7">
            <input className="input" aria-label={t('laser.material')} defaultValue={p.material} onBlur={(e) => void db.laserPresets.put({ ...p, material: e.target.value, updatedAt: now() })} />
            {keys.map((k) => (
              <input key={k} className="input" aria-label={t(`laser.param.${k}`)} placeholder={t(`laser.param.${k}`)} defaultValue={p[k] ?? ''} onBlur={(e) => void db.laserPresets.put({ ...p, [k]: e.target.value || undefined, updatedAt: now() })} />
            ))}
            <Button variant="ghost" mutates className="!text-alert" onClick={() => void db.laserPresets.put({ ...p, deletedAt: now(), updatedAt: now() })}>{t('common.delete')}</Button>
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault()
        if (!material.trim()) return
        const t0 = now()
        void db.laserPresets.add({ id: newId(), createdAt: t0, updatedAt: t0, modelId, material: material.trim() })
        setMaterial('')
      }}>
        <input className="input flex-1" value={material} onChange={(e) => setMaterial(e.target.value)} placeholder={t('laser.material')} aria-label={t('laser.newPreset')} />
        <Button type="submit" variant="primary" mutates>{t('common.add')}</Button>
      </form>
    </section>
  )
}
