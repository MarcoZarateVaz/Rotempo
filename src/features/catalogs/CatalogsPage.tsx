import { SlidingMark } from '../../ui/Moving'
import { useEffect, useState } from 'react'
import { CheckIcon, DownIcon, PencilIcon, UpIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Table } from 'dexie'
import { db } from '../../data/db'
import { newId, now } from '../../data/ids'
import type { CatalogItem, PauseCategory } from '../../domain/types'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { resolveStageTemplates } from '../../data/repositories/jobRepo'
import { Link } from 'react-router'
import { ChecklistEditor } from '../checklists/ChecklistEditor'
import { NameDialog } from './NameDialog'

type Tab = 'jobTypes' | 'models' | 'stages' | 'stageConfig' | 'checklists' | 'pauseReasons' | 'customers'

export function CatalogsPage() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('jobTypes')
  const tabs: Tab[] = ['jobTypes', 'models', 'stages', 'stageConfig', 'checklists', 'pauseReasons', 'customers']
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('catalogs.title')}</h1>
      <div role="tablist" className="relative flex flex-wrap gap-2">
        <SlidingMark id="catalogs" className="z-[1] rounded-lg bg-accent" />
        {tabs.map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
            className={`relative min-h-11 rounded-lg border px-3 text-sm transition-colors ${tab === x ? 'z-[2] border-transparent text-on-accent' : 'border-border bg-surface-2'}`}>
            {t(`catalogs.tabs.${x}`)}
          </button>
        ))}
      </div>
      {tab === 'jobTypes' && <CatalogEditor table={db.jobTypes as unknown as Table<CatalogItem, string>} kind="jobTypes" />}
      {tab === 'stages' && <CatalogEditor table={db.stageTemplates as unknown as Table<CatalogItem, string>} kind="stages" />}
      {tab === 'pauseReasons' && <CatalogEditor table={db.pauseReasons as unknown as Table<CatalogItem, string>} kind="pauseReasons" withCategory />}
      {tab === 'models' && <ModelsEditor />}
      {tab === 'stageConfig' && <StageConfigEditor />}
      {tab === 'customers' && <CustomersEditor />}
      {tab === 'checklists' && <ChecklistEditor />}
    </div>
  )
}

function CatalogEditor({ table, kind, withCategory }: { table: Table<CatalogItem, string>; kind: 'jobTypes' | 'stages' | 'pauseReasons'; withCategory?: boolean }) {
  const { t } = useTranslation()
  const names = useNames()
  const items = useLiveQuery(async () => (await table.orderBy('order').toArray()).filter((x) => !x.deletedAt), [table])
  const [newName, setNewName] = useState('')
  if (!items) return null
  const save = (it: CatalogItem, patch: Partial<CatalogItem & { category: PauseCategory }>) => table.put({ ...it, ...patch, updatedAt: now() })
  const move = async (i: number, dir: -1 | 1) => {
    const a = items[i]
    const b = items[i + dir]
    if (!a || !b) return
    await db.transaction('rw', table, async () => {
      await table.put({ ...a, order: b.order, updatedAt: now() })
      await table.put({ ...b, order: a.order, updatedAt: now() })
    })
  }
  const label = (it: CatalogItem) => (kind === 'jobTypes' ? names.jobType(it.id) : kind === 'stages' ? names.stage(it.id) : names.reason(it.id))
  return (
    <section className="card space-y-2">
      <p className="text-sm text-muted">{t('catalogs.help')}</p>
      <ul className="divide-y divide-border">
        {items.map((it, i) => (
          <li key={it.id} className="flex flex-wrap items-center gap-2 py-2">
            <input className="input min-w-40 flex-1" aria-label={t('catalogs.name')} defaultValue={label(it)}
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== label(it)) void save(it, { name: v }) }} />
            <input className="input w-24" aria-label={t('catalogs.code')} placeholder={t('catalogs.code')} defaultValue={it.code ?? ''}
              onBlur={(e) => void save(it, { code: e.target.value.trim() || undefined })} />
            {withCategory && (
              <select className="input w-auto" aria-label={t('catalogs.category')} value={(it as CatalogItem & { category: PauseCategory }).category}
                onChange={(e) => void save(it, { category: e.target.value as PauseCategory })}>
                <option value="waiting">{t('catalogs.waiting')}</option>
                <option value="nonWorking">{t('catalogs.nonWorking')}</option>
              </select>
            )}
            <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={it.active} onChange={(e) => void save(it, { active: e.target.checked })} />{t('catalogs.active')}</label>
            <Button variant="ghost" className="px-2.5" aria-label={t('catalogs.up')} disabled={i === 0} onClick={() => void move(i, -1)}><UpIcon size={18} /></Button>
            <Button variant="ghost" className="px-2.5" aria-label={t('catalogs.down')} disabled={i === items.length - 1} onClick={() => void move(i, 1)}><DownIcon size={18} /></Button>
            <Button variant="ghost" className="!text-alert" mutates onClick={() => void save(it, { deletedAt: now() })}>{t('common.delete')}</Button>
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault()
        if (!newName.trim()) return
        const t0 = now()
        const base: CatalogItem = { id: newId(), createdAt: t0, updatedAt: t0, name: newName.trim(), active: true, order: (items.at(-1)?.order ?? 0) + 1 }
        void table.add(withCategory ? ({ ...base, category: 'waiting' } as CatalogItem) : base)
        setNewName('')
      }}>
        <input className="input flex-1" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t('catalogs.newItem')} aria-label={t('catalogs.newItem')} />
        <Button type="submit" variant="primary" mutates>{t('common.add')}</Button>
      </form>
    </section>
  )
}

/** A customer's or model's name: touching it opens the dialog to correct or delete it. */
function NameButton({ name, onClick }: { name: string; onClick: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" onClick={onClick} aria-label={t('names.editName', { name })} className="flex min-h-11 min-w-40 flex-1 items-center gap-2 rounded-lg px-2 text-left hover:bg-surface-3">
      <span className="min-w-0 flex-1 break-words font-medium">{name}</span>
      <PencilIcon size={18} className="shrink-0 text-muted" />
    </button>
  )
}

function ModelsEditor() {
  const { t } = useTranslation()
  const [editing, setEditing] = useState<string | null>(null)
  const names = useNames()
  const models = useLiveQuery(async () => (await db.models.toArray()).filter((m) => !m.deletedAt).sort((a, b) => a.name.localeCompare(b.name)), [])
  const types = names.data?.jobTypes.filter((x) => !x.deletedAt) ?? []
  const [typeId, setTypeId] = useState('')
  const [name, setName] = useState('')
  useEffect(() => { if (!typeId && types[0]) setTypeId(types[0].id) }, [types, typeId])
  if (!models) return null
  return (
    <section className="card space-y-2">
      <ul className="divide-y divide-border">
        {models.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="w-32 text-sm text-muted">{names.jobType(m.jobTypeId)}</span>
            <NameButton name={m.name} onClick={() => setEditing(m.id)} />
            <input className="input w-24" placeholder={t('catalogs.code')} aria-label={t('catalogs.code')} defaultValue={m.code ?? ''} onBlur={(e) => void db.models.update(m.id, { code: e.target.value.trim() || undefined, updatedAt: now() })} />
            <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={m.active} onChange={(e) => void db.models.put({ ...m, active: e.target.checked, updatedAt: now() })} />{t('catalogs.active')}</label>
            <Link to={`/admin/models/${m.id}`} className="min-h-11 inline-flex items-center px-2 text-sm underline">{t('models.sheet')}</Link>
          </li>
        ))}
      </ul>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim() || !typeId) return
        const t0 = now()
        void db.models.add({ id: newId(), createdAt: t0, updatedAt: t0, jobTypeId: typeId, name: name.trim(), active: true })
        setName('')
      }}>
        <select className="input w-auto" value={typeId} onChange={(e) => setTypeId(e.target.value)} aria-label={t('jobs.type')}>
          {types.map((x) => <option key={x.id} value={x.id}>{names.jobType(x.id)}</option>)}
        </select>
        <input className="input flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('catalogs.newModel')} aria-label={t('catalogs.newModel')} />
        <Button type="submit" variant="primary" mutates>{t('common.add')}</Button>
      </form>
      <NameDialog target={editing ? { kind: 'models', id: editing } : null} onClose={() => setEditing(null)} />
    </section>
  )
}

function CustomersEditor() {
  const { t } = useTranslation()
  const [editing, setEditing] = useState<string | null>(null)
  const customers = useLiveQuery(async () => (await db.customers.toArray()).filter((c) => !c.deletedAt).sort((a, b) => a.name.localeCompare(b.name)), [])
  const [name, setName] = useState('')
  if (!customers) return null
  return (
    <section className="card space-y-2">
      <ul className="divide-y divide-border">
        {customers.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-2 py-2">
            <NameButton name={c.name} onClick={() => setEditing(c.id)} />
            <input className="input w-24" placeholder={t('catalogs.code')} aria-label={t('catalogs.code')} defaultValue={c.code ?? ''} onBlur={(e) => void db.customers.update(c.id, { code: e.target.value.trim() || undefined, updatedAt: now() })} />
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        const t0 = now()
        void db.customers.add({ id: newId(), createdAt: t0, updatedAt: t0, name: name.trim() })
        setName('')
      }}>
        <input className="input flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('catalogs.newCustomer')} aria-label={t('catalogs.newCustomer')} />
        <Button type="submit" variant="primary" mutates>{t('common.add')}</Button>
      </form>
      <NameDialog target={editing ? { kind: 'customers', id: editing } : null} onClose={() => setEditing(null)} />
    </section>
  )
}

/** Which stages apply (and in which order) for a job type, optionally per model. */
function StageConfigEditor() {
  const { t } = useTranslation()
  const names = useNames()
  const types = names.data?.jobTypes.filter((x) => !x.deletedAt) ?? []
  const [typeId, setTypeId] = useState('')
  const [modelId, setModelId] = useState('')
  const [rows, setRows] = useState<Array<{ templateId: string; active: boolean }>>([])
  const [saved, setSaved] = useState(false)
  useEffect(() => { if (!typeId && types[0]) setTypeId(types[0].id) }, [types, typeId])
  const templates = useLiveQuery(async () => (await db.stageTemplates.orderBy('order').toArray()).filter((s) => !s.deletedAt), [])

  useEffect(() => {
    if (!typeId || !templates) return
    void resolveStageTemplates(db, typeId, modelId || undefined).then((chosen) => {
      const chosenIds = chosen.map((c) => c.id)
      setRows([
        ...chosenIds.map((id) => ({ templateId: id, active: true })),
        ...templates.filter((tp) => !chosenIds.includes(tp.id)).map((tp) => ({ templateId: tp.id, active: false })),
      ])
      setSaved(false)
    })
  }, [typeId, modelId, templates])

  const move = (i: number, d: -1 | 1) => setRows((r) => { const c = [...r]; const [x] = c.splice(i, 1); c.splice(i + d, 0, x!); return c })
  const save = async () => {
    const t0 = now()
    await db.transaction('rw', db.stageConfigs, async () => {
      const old = (await db.stageConfigs.where('jobTypeId').equals(typeId).toArray()).filter((c) => (c.modelId ?? '') === modelId && !c.deletedAt)
      for (const o of old) await db.stageConfigs.put({ ...o, deletedAt: t0, updatedAt: t0 })
      await db.stageConfigs.bulkAdd(rows.map((r, i) => ({ id: newId(), createdAt: t0, updatedAt: t0, jobTypeId: typeId, modelId: modelId || undefined, stageTemplateId: r.templateId, order: i, active: r.active })))
    })
    setSaved(true)
  }
  const models = names.data?.models.filter((m) => !m.deletedAt && m.jobTypeId === typeId) ?? []
  return (
    <section className="card space-y-3">
      <p className="text-sm text-muted">{t('catalogs.stageConfigHelp')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="label">{t('jobs.type')}
          <select className="input mt-1" value={typeId} onChange={(e) => { setTypeId(e.target.value); setModelId('') }}>
            {types.map((x) => <option key={x.id} value={x.id}>{names.jobType(x.id)}</option>)}
          </select>
        </label>
        <label className="label">{t('jobs.model')}
          <select className="input mt-1" value={modelId} onChange={(e) => setModelId(e.target.value)}>
            <option value="">{t('catalogs.allModels')}</option>
            {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
      </div>
      <ol className="divide-y divide-border">
        {rows.map((r, i) => (
          <li key={r.templateId} className="flex items-center gap-2 py-2">
            <label className="flex flex-1 items-center gap-2">
              <input type="checkbox" className="h-5 w-5" checked={r.active} onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, active: e.target.checked } : x)))} />
              <span className={r.active ? '' : 'text-muted line-through'}>{names.stage(r.templateId)}</span>
            </label>
            <Button variant="ghost" className="px-2.5" aria-label={t('catalogs.up')} disabled={i === 0} onClick={() => move(i, -1)}><UpIcon size={18} /></Button>
            <Button variant="ghost" className="px-2.5" aria-label={t('catalogs.down')} disabled={i === rows.length - 1} onClick={() => move(i, 1)}><DownIcon size={18} /></Button>
          </li>
        ))}
      </ol>
      <div className="flex items-center gap-3">
        <Button variant="primary" mutates onClick={() => void save()}>{t('common.save')}</Button>
        {saved && <span role="status" className="inline-flex items-center gap-1 text-ok"><CheckIcon size={16} />{t('common.saved')}</span>}
      </div>
    </section>
  )
}
