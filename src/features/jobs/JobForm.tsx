import { QuantityInput } from '../../ui/QuantityInput'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import { newId, now } from '../../data/ids'
import type { Job, JobItem, JobStatus, TimingMode } from '../../domain/types'
import { isHeadType } from '../torque/ArrivalPanel'
import { fromLocalInput, toLocalInput } from '../../domain/time'
import { useSettings } from '../../stores/settingsStore'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { estimate, type StatsInput } from '../../domain/stats'
import { formatHours } from '../../domain/time'
import { useFormat } from '../../ui/hooks'
import { WeekdayHint } from '../../ui/WeekdayHint'
import { Modal } from '../../ui/Modal'
import { exactName, findByName } from '../../domain/names'
import { WO_PREFIX, isWorkOrderDigits, normalizeOrder, woDigits, woExtraDigits } from '../../domain/workOrder'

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
    jobTypeId: '', modelName: '', quantity: 1, timingMode: 'stages' as TimingMode, status: 'received' as JobStatus,
    notes: '', receivedAt: '', isRework: false, excludeFromStats: false,
    customerName: '', orderNumber: '',
  })
  const [items, setItems] = useState<JobItem[]>([])
  const [error, setError] = useState('')
  /** Digits typed past the 6 of the order: said out loud instead of dropped in silence. */
  const [extra, setExtra] = useState('')
  /** Jobs already here with the same order, type and model as the new one. */
  const [twin, setTwin] = useState<Job | null>(null)

  useEffect(() => {
    if (existing) setForm((s) => ({
      ...s, jobTypeId: existing.jobTypeId, modelName: names.model(existing.modelId), quantity: existing.quantity, timingMode: existing.timingMode,
      status: existing.status, notes: existing.notes ?? '', receivedAt: existing.receivedUnknown ? '' : toLocalInput(existing.receivedAt),
      isRework: existing.isRework, excludeFromStats: existing.excludeFromStats,
      customerName: names.customer(existing.customerId), orderNumber: woDigits(normalizeOrder(existing.orderNumber)?.startsWith(WO_PREFIX) ? existing.orderNumber! : ''),
    }))
  }, [existing, names.ready])
  useEffect(() => {
    if (source && !source.deletedAt) setForm((s) => ({
      ...s, jobTypeId: source.jobTypeId, modelName: names.model(source.modelId), quantity: source.quantity, timingMode: source.timingMode,
      notes: source.notes ?? '', customerName: names.customer(source.customerId),
    }))
  }, [source, names.ready])
  useEffect(() => { if (existingItems?.length) setItems(existingItems) }, [existingItems])
  useEffect(() => { if (!form.jobTypeId && types?.[0]) setForm((s) => ({ ...s, jobTypeId: types[0]!.id })) }, [types, form.jobTypeId])

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((s) => ({ ...s, [k]: v }))
  const typeModels = models?.filter((m) => m.jobTypeId === form.jobTypeId) ?? []
  // Accents, spaces and dashes don't count: "VP 730" is the "VP-730" already in the list.
  const pickedModel = findByName(typeModels, form.modelName)
  const pickedCustomer = findByName(customers ?? [], form.customerName)
  const est = statsInput && form.jobTypeId ? estimate(statsInput, form.jobTypeId, pickedModel?.id, form.quantity) : null

  const save = async (evenIfRepeated = false) => {
    setError('')
    setTwin(null)
    if (!form.jobTypeId) return setError(t('jobs.typeRequired'))
    if (form.quantity < 1) return setError(t('jobs.quantityInvalid'))
    // Always WO- and 6 digits. An old job saved before the rule may keep its order as it was.
    const keepOld = !!existing && !form.orderNumber && !normalizeOrder(existing.orderNumber)?.startsWith(WO_PREFIX)
    if (!keepOld && !isWorkOrderDigits(form.orderNumber)) return setError(t('jobs.orderFormat'))
    if (!existing && !evenIfRepeated) {
      const same = (await db.jobs.toArray()).find((j) => !j.deletedAt && normalizeOrder(j.orderNumber) === `${WO_PREFIX}${form.orderNumber}` && j.jobTypeId === form.jobTypeId && (j.modelId ?? undefined) === pickedModel?.id && (!form.modelName.trim() || !!pickedModel))
      if (same) return setTwin(same)
    }
    const t0 = now()
    const typedAt = form.receivedAt ? fromLocalInput(form.receivedAt) : NaN
    const typed = Number.isFinite(typedAt) ? typedAt : undefined
    // 1.40 (S9): one field each. A name that is already in the list is that one (case, accents, spaces and dashes ignored);
    // a new name is added. The same spelling on every phone is what lets the lead join the jobs.
    let modelId = pickedModel?.id
    if (form.modelName.trim() && !modelId) {
      modelId = newId()
      await db.models.add({ id: modelId, createdAt: t0, updatedAt: t0, jobTypeId: form.jobTypeId, name: form.modelName.trim(), active: true })
    }
    let customerId = pickedCustomer?.id
    if (form.customerName.trim() && !customerId) {
      customerId = newId()
      await db.customers.add({ id: customerId, createdAt: t0, updatedAt: t0, name: form.customerName.trim() })
    }
    const data: Omit<Job, 'id' | 'createdAt' | 'updatedAt'> = {
      jobTypeId: form.jobTypeId, modelId, quantity: form.quantity, timingMode: form.timingMode, status: form.status,
      notes: form.notes || undefined,
      // 1.40: the arrival date is optional. Empty = not known; the creation time is kept only for sorting.
      receivedAt: typed ?? [existing?.receivedAt, t0].find((x): x is number => Number.isFinite(x))!,
      receivedUnknown: typed === undefined ? true : undefined,
      isRework: form.isRework, excludeFromStats: form.excludeFromStats,
      // Order and customer are kept in both modes; serial numbers only in company mode.
      customerId, orderNumber: keepOld ? existing.orderNumber : `${WO_PREFIX}${form.orderNumber}`,
    }
    const cleanItems = company ? items.filter((i) => i.serialNumber?.trim() || i.position?.trim() || i.arrivalSet !== undefined || i.arrivalReal !== undefined || !!i.spring1Color || i.spring2Lines !== undefined) : []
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
          <span className="mt-1 flex items-stretch">
            <span aria-hidden className="input flex w-auto items-center rounded-r-none border-r-0 bg-bar-2 font-mono font-bold">{WO_PREFIX}</span>
            <input className="input rounded-l-none font-mono tracking-widest" inputMode="numeric" autoComplete="off" placeholder="123456"
              value={form.orderNumber} onChange={(e) => { set('orderNumber', woDigits(e.target.value)); setExtra(woExtraDigits(e.target.value)) }} aria-describedby="order-help" />
          </span>
          {extra && <span role="alert" className="mt-1 block text-sm font-normal text-alert">{t('jobs.orderExtra', { digits: extra })}</span>}
          <span id="order-help" className="mt-1 block text-xs font-normal text-muted">
            {existing?.orderNumber && !normalizeOrder(existing.orderNumber)?.startsWith(WO_PREFIX) ? t('jobs.orderOld', { order: existing.orderNumber }) : t('jobs.orderHelp')}
          </span>
        </label>
        <label className="label sm:col-span-2">{t('jobs.customer')}
          <input className="input mt-1" list="job-customers" value={form.customerName} onChange={(e) => set('customerName', e.target.value)} placeholder={t('jobs.pickOrType')} />
          <datalist id="job-customers">{customers?.map((c) => <option key={c.id} value={c.name} />)}</datalist>
          <NameHint typed={form.customerName} found={pickedCustomer?.name} />
        </label>
        <label className="label">{t('jobs.type')}
          <select className="input mt-1" value={form.jobTypeId} onChange={(e) => set('jobTypeId', e.target.value)}>
            {types?.map((x) => <option key={x.id} value={x.id}>{names.jobType(x.id)}</option>)}
          </select>
        </label>
        <label className="label">{t('jobs.model')}
          <input className="input mt-1" list="job-models" value={form.modelName} onChange={(e) => set('modelName', e.target.value)} placeholder={t('jobs.pickOrType')} />
          <datalist id="job-models">{typeModels.map((m) => <option key={m.id} value={m.name} />)}</datalist>
          <NameHint typed={form.modelName} found={pickedModel?.name} />
        </label>
        <QuantityInput label={t('jobs.quantity')} value={form.quantity} onChange={(n) => set('quantity', n)} />
        <label className="label">{t('jobs.receivedAt')}
          <input type="datetime-local" className="input mt-1" value={form.receivedAt} onChange={(e) => set('receivedAt', e.target.value)} />
            <WeekdayHint value={form.receivedAt} />
            {!form.receivedAt && <span className="mt-1 block text-xs text-muted">{t('jobs.receivedHelp')}</span>}
        </label>
        {/* 1.40 (S9): rarely changed, folded. Opens by itself when one of them is not the usual value. */}
        <details className="sm:col-span-2" open={form.timingMode !== 'stages' || form.isRework || form.excludeFromStats}>
          <summary className="min-h-11 cursor-pointer py-2 font-medium">{t('jobs.moreOptions')}</summary>
          <div className="mt-2 grid gap-4">
        <fieldset className="">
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
        <div className="flex flex-col gap-2">
          {(['isRework', 'excludeFromStats'] as const).map((k) => (
            <label key={k} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="h-5 w-5" checked={form[k]} onChange={(e) => set(k, e.target.checked)} />
              <span>{t(`jobs.${k}`)}</span>
            </label>
          ))}
        </div>
          </div>
        </details>
        {est && est.source !== 'none' && (
          <p className="rounded-lg border border-border p-3 text-sm sm:col-span-2">
            {t('stats.estimateLine', { estimate: formatHours(est.estimate, f.locale), low: formatHours(est.low, f.locale), high: formatHours(est.high, f.locale), n: est.basedOn })}
          </p>
        )}
      </div>

      {/* Heads: serials go in "How they arrived" on the job page, not when creating it (1.40, Joker). */}
      {company && !isHeadType(types?.find((x) => x.id === form.jobTypeId)) && (
        <div className="card grid gap-4 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">{t('jobs.companyData')}</h2>
          <div className="sm:col-span-2">
            <p className="label">{t('jobs.items')}</p>
            {Array.from({ length: Math.max(form.quantity, items.length) }, (_, i) => {
              const it = items[i] ?? { id: newId(), createdAt: now(), updatedAt: now(), jobId: existing?.id ?? '' }
              const upd = (patch: Partial<JobItem>) => setItems((arr) => { const c = [...arr]; c[i] = { ...it, ...patch }; return c })
              return (
                <div key={it.id} className="mt-2 grid grid-cols-[2rem_1fr] items-center gap-2">
                  <span className="text-sm text-muted">{i + 1}</span>
                  <input className="input" placeholder={t('jobs.serial')} aria-label={`${t('jobs.serial')} ${i + 1}`} value={it.serialNumber ?? ''} onChange={(e) => upd({ serialNumber: e.target.value })} />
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
      <Modal open={!!twin} title={t('jobs.twinTitle')} onClose={() => setTwin(null)}
        footer={<>
          <Button mutates onClick={() => void save(true)}>{t('jobs.twinCreate')}</Button>
          <Button variant="primary" onClick={() => nav(`/admin/jobs/${twin!.id}`)}>{t('jobs.twinOpen')}</Button>
        </>}>
        {twin && <p>{t('jobs.twinText', { job: [names.jobTitle(twin), twin.orderNumber].filter(Boolean).join(' · '), status: t(`status.${twin.status}`) })}</p>}
      </Modal>
    </form>
  )
}

/** Under a name field: it will be added, or which one of the list it is when it was written a bit differently. */
function NameHint({ typed, found }: { typed: string; found?: string }) {
  const { t } = useTranslation()
  if (!typed.trim() || (found && exactName(found) === exactName(typed))) return null
  return <span className="mt-1 block text-xs text-muted">{found ? t('jobs.willUse', { name: found }) : t('jobs.willAdd')}</span>
}
