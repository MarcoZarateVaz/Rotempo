import { QuantityInput } from '../../ui/QuantityInput'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import { newId, now } from '../../data/ids'
import type { Job, JobGroup, JobItem, JobStatus, TimingMode } from '../../domain/types'
import { PlusIcon, TrashIcon } from '../../ui/icons'
import { fromLocalInput, toLocalInput } from '../../domain/time'
import { useSettings } from '../../stores/settingsStore'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { estimate, type StatsInput } from '../../domain/stats'
import { formatHours } from '../../domain/time'
import { useFormat } from '../../ui/hooks'
import { WeekdayHint } from '../../ui/WeekdayHint'

export const STATUSES: JobStatus[] = ['received', 'in_progress', 'waiting_parts', 'testing', 'done', 'shipped']

/**
 * Create or edit a job. Everything is typed in by the user; nothing is invented.
 * `?from=<jobId>` starts a new job as a copy of another (type, model, quantity, timing,
 * customer and notes; never its order, serial numbers or dates). `back` is where to go
 * after saving a new job (the punch board when it was opened from there).
 * The status is not edited here: it follows the punch actions (see the job page).
 */
export function JobForm({ back }: { back?: string } = {}) {
  const { t } = useTranslation()
  const { id } = useParams()
  const [search] = useSearchParams()
  const fromId = id ? undefined : search.get('from') ?? undefined
  const nav = useNavigate()
  const f = useFormat()
  const company = useSettings((s) => s.settings.dataMode === 'company')
  const names = useNames()
  const existing = useLiveQuery(() => (id ? db.jobs.get(id) : undefined), [id])
  const source = useLiveQuery(() => (fromId ? db.jobs.get(fromId) : undefined), [fromId])
  const existingItems = useLiveQuery(() => (id ? repos.jobs.items(id) : Promise.resolve([] as JobItem[])), [id])
  const types = useLiveQuery(async () => (await db.jobTypes.orderBy('order').toArray()).filter((x) => x.active && !x.deletedAt), [])
  const models = useLiveQuery(async () => (await db.models.toArray()).filter((x) => x.active && !x.deletedAt), [])
  const customers = useLiveQuery(async () => (await db.customers.toArray()).filter((x) => !x.deletedAt), [])
  const statsInput = useLiveQuery(async (): Promise<StatsInput> => ({ jobs: await db.jobs.toArray(), stages: [], entries: await db.timeEntries.toArray() }), [])

  const [form, setForm] = useState({
    jobTypeId: '', modelId: '', newModel: '', quantity: 1, timingMode: 'stages' as TimingMode, status: 'received' as JobStatus,
    notes: '', receivedAt: toLocalInput(now()), dueAt: '', isRework: false, excludeFromStats: false,
    customerId: '', newCustomer: '', orderNumber: '',
  })
  const [items, setItems] = useState<JobItem[]>([])
  // Other types/models in the same job (1.28), e.g. 13 heads next to 13 spindles.
  type GroupDraft = { id: string; jobTypeId: string; modelId: string; newModel: string; quantity: number }
  const [groups, setGroups] = useState<GroupDraft[]>([])
  const toDrafts = (gs: JobGroup[] | undefined, fresh: boolean) => (gs ?? []).map((g) => ({ id: fresh ? newId() : g.id, jobTypeId: g.jobTypeId, modelId: g.modelId ?? '', newModel: '', quantity: g.quantity }))
  const setGroup = (i: number, patch: Partial<GroupDraft>) => setGroups((gs) => gs.map((g, j) => (j === i ? { ...g, ...patch } : g)))
  const [error, setError] = useState('')

  useEffect(() => {
    if (existing) setForm((s) => ({
      ...s, jobTypeId: existing.jobTypeId, modelId: existing.modelId ?? '', quantity: existing.quantity, timingMode: existing.timingMode,
      status: existing.status, notes: existing.notes ?? '', receivedAt: toLocalInput(existing.receivedAt), dueAt: existing.dueAt ? toLocalInput(existing.dueAt) : '',
      isRework: existing.isRework, excludeFromStats: existing.excludeFromStats,
      customerId: existing.customerId ?? '', orderNumber: existing.orderNumber ?? '',
    }))
    if (existing) setGroups(toDrafts(existing.extraGroups, false))
  }, [existing])
  useEffect(() => {
    if (source && !source.deletedAt) setForm((s) => ({
      ...s, jobTypeId: source.jobTypeId, modelId: source.modelId ?? '', quantity: source.quantity, timingMode: source.timingMode,
      notes: source.notes ?? '', customerId: source.customerId ?? '',
    }))
    if (source && !source.deletedAt) setGroups(toDrafts(source.extraGroups, true))
  }, [source])
  useEffect(() => { if (existingItems?.length) setItems(existingItems) }, [existingItems])
  useEffect(() => { if (!form.jobTypeId && types?.[0]) setForm((s) => ({ ...s, jobTypeId: types[0]!.id })) }, [types, form.jobTypeId])

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((s) => ({ ...s, [k]: v }))
  const typeModels = models?.filter((m) => m.jobTypeId === form.jobTypeId) ?? []
  const est = statsInput && form.jobTypeId ? estimate(statsInput, form.jobTypeId, form.modelId || undefined, form.quantity) : null

  const save = async () => {
    setError('')
    if (!form.jobTypeId) return setError(t('jobs.typeRequired'))
    if (form.quantity < 1 || groups.some((g) => g.quantity < 1)) return setError(t('jobs.quantityInvalid'))
    if (groups.some((g) => !g.jobTypeId)) return setError(t('jobs.typeRequired'))
    const t0 = now()
    let modelId = form.modelId || undefined
    if (form.newModel.trim()) {
      modelId = newId()
      await db.models.add({ id: modelId, createdAt: t0, updatedAt: t0, jobTypeId: form.jobTypeId, name: form.newModel.trim(), active: true })
    }
    const extraGroups: JobGroup[] = []
    for (const g of groups) {
      let gModel = g.modelId || undefined
      if (g.newModel.trim()) {
        gModel = newId()
        await db.models.add({ id: gModel, createdAt: t0, updatedAt: t0, jobTypeId: g.jobTypeId, name: g.newModel.trim(), active: true })
      }
      extraGroups.push({ id: g.id, jobTypeId: g.jobTypeId, ...(gModel ? { modelId: gModel } : {}), quantity: g.quantity })
    }
    let customerId = form.customerId || undefined
    if (form.newCustomer.trim()) {
      customerId = newId()
      await db.customers.add({ id: customerId, createdAt: t0, updatedAt: t0, name: form.newCustomer.trim() })
    }
    const data: Omit<Job, 'id' | 'createdAt' | 'updatedAt'> = {
      jobTypeId: form.jobTypeId, modelId, quantity: form.quantity, timingMode: form.timingMode, status: form.status,
      notes: form.notes || undefined, receivedAt: fromLocalInput(form.receivedAt), dueAt: form.dueAt ? fromLocalInput(form.dueAt) : undefined,
      isRework: form.isRework, excludeFromStats: form.excludeFromStats,
      // Order and customer are kept in both modes; serial numbers only in company mode.
      customerId, orderNumber: form.orderNumber.trim() || undefined,
      extraGroups: extraGroups.length ? extraGroups : undefined,
    }
    const cleanItems = company ? items.filter((i) => i.serialNumber?.trim() || i.position?.trim()) : []
    if (existing) {
      await repos.jobs.update(existing.id, data)
      if (company) await repos.jobs.saveItems(existing.id, cleanItems.map((i) => ({ ...i, jobId: existing.id })))
      nav(`/admin/jobs/${existing.id}`)
    } else {
      const job = await repos.jobs.create(data, cleanItems.map((i) => ({ serialNumber: i.serialNumber, position: i.position })))
      nav(back ?? `/admin/jobs/${job.id}`)
    }
  }

  if (id && existing === undefined) return null
  return (
    <form className="mx-auto max-w-2xl space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <h1 className="text-2xl font-bold">{existing ? t('jobs.edit') : source ? t('jobs.duplicateTitle') : t('jobs.new')}</h1>
      <div className="card grid gap-4 sm:grid-cols-2">
        <label className="label sm:col-span-2">{t('jobs.orderNumber')}
          <input className="input mt-1" value={form.orderNumber} onChange={(e) => set('orderNumber', e.target.value)} />
        </label>
        <label className="label">{t('jobs.customer')}
          <select className="input mt-1" value={form.customerId} onChange={(e) => set('customerId', e.target.value)}>
            <option value="">—</option>
            {customers?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="label">{t('jobs.newCustomer')}
          <input className="input mt-1" value={form.newCustomer} onChange={(e) => set('newCustomer', e.target.value)} />
        </label>
        <label className="label">{t('jobs.type')}
          <select className="input mt-1" value={form.jobTypeId} onChange={(e) => { set('jobTypeId', e.target.value); set('modelId', '') }}>
            {types?.map((x) => <option key={x.id} value={x.id}>{names.jobType(x.id)}</option>)}
          </select>
        </label>
        <label className="label">{t('jobs.model')}
          <select className="input mt-1" value={form.modelId} onChange={(e) => set('modelId', e.target.value)}>
            <option value="">—</option>
            {typeModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="label">{t('jobs.newModel')}
          <input className="input mt-1" value={form.newModel} onChange={(e) => set('newModel', e.target.value)} placeholder={t('jobs.newModelHint')} />
        </label>
        <QuantityInput label={t('jobs.quantity')} value={form.quantity} onChange={(n) => set('quantity', n)} />
        <fieldset className="space-y-2 sm:col-span-2">
          <legend className="label">{t('jobs.otherGroups')}</legend>
          <p className="text-sm text-muted">{t('jobs.otherGroupsHelp')}</p>
          {groups.map((g, i) => {
            const gModels = models?.filter((m) => m.jobTypeId === g.jobTypeId) ?? []
            const n = i + 2
            return (
              <div key={g.id} className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-2" role="group" aria-label={t('jobs.group', { n })}>
                <div className="flex items-center justify-between sm:col-span-2">
                  <span className="font-semibold">{t('jobs.group', { n })}</span>
                  <Button variant="ghost" icon={TrashIcon} className="!text-alert" onClick={() => setGroups((gs) => gs.filter((_, j) => j !== i))}>{t('jobs.removeGroup')}</Button>
                </div>
                <label className="label">{t('jobs.type')}
                  <select className="input mt-1" value={g.jobTypeId} onChange={(e) => setGroup(i, { jobTypeId: e.target.value, modelId: '' })}>
                    {types?.map((x) => <option key={x.id} value={x.id}>{names.jobType(x.id)}</option>)}
                  </select>
                </label>
                <label className="label">{t('jobs.model')}
                  <select className="input mt-1" value={g.modelId} onChange={(e) => setGroup(i, { modelId: e.target.value })}>
                    <option value="">—</option>
                    {gModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </label>
                <label className="label">{t('jobs.newModel')}
                  <input className="input mt-1" value={g.newModel} onChange={(e) => setGroup(i, { newModel: e.target.value })} placeholder={t('jobs.newModelHint')} />
                </label>
                <QuantityInput label={t('jobs.quantity')} value={g.quantity} onChange={(q) => setGroup(i, { quantity: q })} />
              </div>
            )
          })}
          <Button icon={PlusIcon} onClick={() => {
            // A new group starts with a type the job doesn't have yet (spindles → heads), else the same one.
            const used = new Set([form.jobTypeId, ...groups.map((g) => g.jobTypeId)])
            const type = types?.find((x) => !used.has(x.id)) ?? types?.find((x) => x.id === form.jobTypeId) ?? types?.[0]
            setGroups((gs) => [...gs, { id: newId(), jobTypeId: type?.id ?? '', modelId: '', newModel: '', quantity: form.quantity }])
          }}>{t('jobs.addGroup')}</Button>
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="label">{t('jobs.timingMode')}</legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {(['stages', 'total'] as const).map((m) => (
              <label key={m} className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3">
                <input type="radio" name="timing" checked={form.timingMode === m} disabled={!!existing} onChange={() => set('timingMode', m)} />
                {t(`jobs.timing.${m}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="label">{t('jobs.receivedAt')}
          <input type="datetime-local" className="input mt-1" value={form.receivedAt} onChange={(e) => set('receivedAt', e.target.value)} />
            <WeekdayHint value={form.receivedAt} />
        </label>
        <label className="label">{t('jobs.dueAt')}
          <input type="datetime-local" className="input mt-1" value={form.dueAt} onChange={(e) => set('dueAt', e.target.value)} />
            <WeekdayHint value={form.dueAt} />
        </label>
        <div className="flex flex-col gap-2 sm:col-span-2">
          {(['isRework', 'excludeFromStats'] as const).map((k) => (
            <label key={k} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="h-5 w-5" checked={form[k]} onChange={(e) => set(k, e.target.checked)} />
              <span>{t(`jobs.${k}`)}</span>
            </label>
          ))}
        </div>
        {est && est.source !== 'none' && (
          <p className="rounded-lg border border-border p-3 text-sm sm:col-span-2">
            {t('stats.estimateLine', { estimate: formatHours(est.estimate, f.locale), low: formatHours(est.low, f.locale), high: formatHours(est.high, f.locale), n: est.basedOn })}
          </p>
        )}
      </div>

      {company && (
        <div className="card grid gap-4 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">{t('jobs.companyData')}</h2>
          <div className="sm:col-span-2">
            <p className="label">{t('jobs.items')}</p>
            {Array.from({ length: Math.max(form.quantity + groups.reduce((a, g) => a + g.quantity, 0), items.length) }, (_, i) => {
              const it = items[i] ?? { id: newId(), createdAt: now(), updatedAt: now(), jobId: existing?.id ?? '' }
              const upd = (patch: Partial<JobItem>) => setItems((arr) => { const c = [...arr]; c[i] = { ...it, ...patch }; return c })
              return (
                <div key={it.id} className="mt-2 grid grid-cols-[2rem_1fr_1fr] items-center gap-2">
                  <span className="text-sm text-muted">{i + 1}</span>
                  <input className="input" placeholder={t('jobs.serial')} aria-label={`${t('jobs.serial')} ${i + 1}`} value={it.serialNumber ?? ''} onChange={(e) => upd({ serialNumber: e.target.value })} />
                  <input className="input" placeholder={t('jobs.position')} aria-label={`${t('jobs.position')} ${i + 1}`} value={it.position ?? ''} onChange={(e) => upd({ position: e.target.value })} />
                </div>
              )
            })}
          </div>
        </div>
      )}

      <label className="card block">
        <span className="label">{t('jobs.notes')}</span>
        <textarea className="input mt-1 min-h-24 py-2" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
      </label>
      {error && <p role="alert" className="text-alert">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button onClick={() => nav(-1)}>{t('common.cancel')}</Button>
        <Button type="submit" variant="primary" mutates>{t('common.save')}</Button>
      </div>
    </form>
  )
}
