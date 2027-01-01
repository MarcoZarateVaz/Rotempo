import { QuantityInput } from '../../ui/QuantityInput'
import { Combobox } from '../../ui/Combobox'
import { PlusIcon, QrIcon, TrashIcon } from '../../ui/icons'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import { newId, now } from '../../data/ids'
import type { Job, JobItem, JobStatus, TimingMode } from '../../domain/types'
import { isHeadType } from '../torque/isHeadType'
import { fromLocalInput, toLocalInput } from '../../domain/time'
import { useNames } from '../../ui/useNames'
import { useDevice } from '../../ui/useDevice'
import { useOtherTeams } from '../sync/HelpTeam'
import { selectControlJob } from '../control/useControl'
import { ReceiveJobDialog } from '../handoff/HandoffDialogs'
import { Button } from '../../ui/Button'
import { estimate, type StatsInput } from '../../domain/stats'
import { formatHours } from '../../domain/time'
import { useFormat } from '../../ui/hooks'
import { WeekdayHint } from '../../ui/WeekdayHint'
import { Modal } from '../../ui/Modal'
import { exactName, findByName, looseName } from '../../domain/names'
import { WO_PREFIX, isWorkOrderDigits, normalizeOrder, woDigits } from '../../domain/workOrder'
import { setJobOrder } from '../../data/jobSet'
import { NameDialog, type NameTarget } from '../catalogs/NameDialog'
import { OrderFollowers, OrderInput } from './OrderNumber'

export const STATUSES: JobStatus[] = ['received', 'in_progress', 'waiting_parts', 'testing', 'done', 'shipped']

/** One kind of piece of the job being written down: 4 grippers, 4 heads… */
interface Piece { key: string; jobTypeId: string; modelName: string; quantity: number; items: JobItem[] }
const newPiece = (jobTypeId = ''): Piece => ({ key: newId(), jobTypeId, modelName: '', quantity: 1, items: [] })

/**
 * Create or edit a job. Everything is typed in by the user; nothing is invented.
 * `?from=<jobId>` starts a new job as a copy of another (type, model, quantity, timing,
 * customer and notes; never its order, serial numbers or dates). `back` is where to go
 * after saving a new job (the punch board when it was opened from there).
 * Several kinds of piece (1.43): each is saved as a job of its own, with its own stages and time, under the same order
 * and customer (see data/jobSet.ts). One job for all of them existed in 1.28 and mixed up the averages per model.
 * The status is not edited here: it follows the punch actions (see the job page).
 */
export function JobForm({ back }: { back?: string } = {}) {
  const { t } = useTranslation()
  const { id } = useParams()
  const [search] = useSearchParams()
  const fromId = id ? undefined : search.get('from') ?? undefined
  const nav = useNavigate()
  const f = useFormat()
  const names = useNames()
  const { tech, owner } = useDevice()
  const existing = useLiveQuery(() => (id ? db.jobs.get(id) : undefined), [id])
  const source = useLiveQuery(() => (fromId ? db.jobs.get(fromId) : undefined), [fromId])
  const existingItems = useLiveQuery(() => (id ? repos.jobs.items(id) : Promise.resolve([] as JobItem[])), [id])
  const types = useLiveQuery(async () => (await db.jobTypes.orderBy('order').toArray()).filter((x) => x.active && !x.deletedAt), [])
  const models = useLiveQuery(async () => (await db.models.toArray()).filter((x) => x.active && !x.deletedAt), [])
  const customers = useLiveQuery(async () => (await db.customers.toArray()).filter((x) => !x.deletedAt), [])
  const statsInput = useLiveQuery(async (): Promise<StatsInput> => ({ jobs: await db.jobs.toArray(), stages: [], entries: await db.timeEntries.toArray() }), [])

  const [form, setForm] = useState({
    timingMode: 'stages' as TimingMode, status: 'received' as JobStatus,
    notes: '', receivedAt: '', isRework: false, excludeFromStats: false,
    customerName: '', orderNumber: '',
  })
  const teams = useOtherTeams()
  /** `?help=<team>` comes from "Help another team" (1.67). Without it a new job is for one's own team. */
  const help = id ? existing?.help : teams.find((x) => x.name === search.get('help'))?.name
  const [pieces, setPieces] = useState<Piece[]>(() => [newPiece()])
  const setPiece = (key: string, patch: Partial<Piece>) => setPieces((a) => a.map((p) => (p.key === key ? { ...p, ...patch } : p)))
  const setFirst = (patch: Partial<Piece>) => setPieces((a) => a.map((p, i) => (i === 0 ? { ...p, ...patch } : p)))
  const [error, setError] = useState('')
  /** Jobs already here with the same order, type and model as the new one. */
  const [twin, setTwin] = useState<Job | null>(null)
  /** The customer or model whose name is being corrected. */
  const [editing, setEditing] = useState<NameTarget | null>(null)
  /** The job is read into the form once: joining two names changes it in the database, and what was typed must stay. */
  const loaded = useRef('')

  useEffect(() => {
    if (!existing || !names.ready || loaded.current === existing.id) return
    loaded.current = existing.id
    setFirst({ jobTypeId: existing.jobTypeId, modelName: names.model(existing.modelId), quantity: existing.quantity })
    setForm((s) => ({
      ...s, timingMode: existing.timingMode,
      status: existing.status, notes: existing.notes ?? '', receivedAt: existing.receivedUnknown ? '' : toLocalInput(existing.receivedAt),
      isRework: existing.isRework, excludeFromStats: existing.excludeFromStats,
      customerName: names.customer(existing.customerId), orderNumber: woDigits(normalizeOrder(existing.orderNumber)?.startsWith(WO_PREFIX) ? existing.orderNumber! : ''),
    }))
  }, [existing, names.ready])
  useEffect(() => {
    if (!source || source.deletedAt || !names.ready || loaded.current === source.id) return
    loaded.current = source.id
    setFirst({ jobTypeId: source.jobTypeId, modelName: names.model(source.modelId), quantity: source.quantity })
    setForm((s) => ({
      ...s, timingMode: source.timingMode,
      notes: source.notes ?? '', customerName: names.customer(source.customerId),
    }))
  }, [source, names.ready])
  useEffect(() => { if (existingItems?.length) setFirst({ items: existingItems }) }, [existingItems])
  const first = pieces[0]!
  useEffect(() => { if (!first.jobTypeId && types?.[0]) setFirst({ jobTypeId: types[0].id }) }, [types, first.jobTypeId])

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((s) => ({ ...s, [k]: v }))
  const modelsOf = (typeId: string) => models?.filter((m) => m.jobTypeId === typeId) ?? []
  // Accents, spaces and dashes don't count: "VP 730" is the "VP-730" already in the list.
  // One deleted from the list stays on the job that had it, unless another name is typed.
  const origin = existing ?? source
  const keptModel = names.data?.models.find((m) => m.id === origin?.modelId)
  const keptCustomer = names.data?.customers.find((c) => c.id === origin?.customerId)
  const kept = <T extends { name: string }>(x: T | undefined, typed: string) => (x && exactName(x.name) === exactName(typed) ? x : undefined)
  const modelOf = (p: Piece) => findByName(modelsOf(p.jobTypeId), p.modelName) ?? (p === first && keptModel?.jobTypeId === p.jobTypeId ? kept(keptModel, p.modelName) : undefined)
  const pickedCustomer = findByName(customers ?? [], form.customerName) ?? kept(keptCustomer, form.customerName)
  /** A name corrected or deleted from the list: the fields that had it follow. A job already saved keeps a deleted one. */
  const renamed = (before: string, after?: string) => {
    if (after === undefined && existing && (editing?.id === existing.customerId || editing?.id === existing.modelId)) return
    if (editing?.kind === 'customers') { if (exactName(form.customerName) === exactName(before)) set('customerName', after ?? '') }
    else {
      const typeId = names.data?.models.find((m) => m.id === editing?.id)?.jobTypeId
      setPieces((a) => a.map((p) => (p.jobTypeId === typeId && exactName(p.modelName) === exactName(before) ? { ...p, modelName: after ?? '' } : p)))
    }
  }
  const estimateOf = (p: Piece) => (statsInput && p.jobTypeId ? estimate(statsInput, p.jobTypeId, modelOf(p)?.id, p.quantity) : null)
  /** Orders typed before the WO- rule: left as they are while the field is empty. */
  const oldOrder = existing?.orderNumber && !normalizeOrder(existing.orderNumber)?.startsWith(WO_PREFIX) ? existing.orderNumber : undefined
  const addPiece = () => {
    // The next kind of piece is most likely of a type not written down yet.
    const free = types?.find((x) => !pieces.some((p) => p.jobTypeId === x.id)) ?? types?.[0]
    setPieces((a) => [...a, newPiece(free?.id)])
  }

  /** A second tap while the first one is still saving would write the job down twice. */
  const saving = useRef(false)
  const save = async (evenIfRepeated = false) => {
    if (saving.current) return
    saving.current = true
    try { await write(evenIfRepeated) } finally { saving.current = false }
  }
  const write = async (evenIfRepeated: boolean) => {
    setError('')
    setTwin(null)
    if (pieces.some((p) => !p.jobTypeId)) return setError(t('jobs.typeRequired'))
    if (pieces.some((p) => p.quantity < 1)) return setError(t('jobs.quantityInvalid'))
    const kinds = pieces.map((p) => `${p.jobTypeId}|${looseName(p.modelName)}`)
    if (new Set(kinds).size < kinds.length) return setError(t('jobs.pieceRepeated'))
    // Optional (1.43), but always WO- and 6 digits when it is there.
    if (form.orderNumber && !isWorkOrderDigits(form.orderNumber)) return setError(t('jobs.orderFormat'))
    const orderNumber = form.orderNumber ? `${WO_PREFIX}${form.orderNumber}` : oldOrder
    const added = existing ? pieces.slice(1) : pieces
    if (!evenIfRepeated && form.orderNumber) {
      const here = (await db.jobs.toArray()).filter((j) => !j.deletedAt && j.id !== existing?.id && normalizeOrder(j.orderNumber) === orderNumber)
      const same = here.find((j) => added.some((p) => j.jobTypeId === p.jobTypeId && (j.modelId ?? undefined) === modelOf(p)?.id && (!p.modelName.trim() || !!modelOf(p))))
      if (same) return setTwin(same)
    }
    const t0 = now()
    const typedAt = form.receivedAt ? fromLocalInput(form.receivedAt) : NaN
    const typed = Number.isFinite(typedAt) ? typedAt : undefined
    // 1.40 (S9): one field each. A name that is already in the list is that one (case, accents, spaces and dashes ignored);
    // a new name is added. The same spelling on every phone is what lets the lead join the jobs.
    const modelIdOf = async (p: Piece) => {
      const known = modelOf(p)?.id
      if (known || !p.modelName.trim()) return known
      const modelId = newId()
      await db.models.add({ id: modelId, createdAt: t0, updatedAt: t0, jobTypeId: p.jobTypeId, name: p.modelName.trim(), active: true })
      return modelId
    }
    let customerId = pickedCustomer?.id
    if (form.customerName.trim() && !customerId) {
      customerId = newId()
      await db.customers.add({ id: customerId, createdAt: t0, updatedAt: t0, name: form.customerName.trim() })
    }
    const setId = existing?.setId ?? (pieces.length > 1 ? newId() : undefined)
    const dataOf = async (p: Piece): Promise<Omit<Job, 'id' | 'createdAt' | 'updatedAt'>> => ({
      jobTypeId: p.jobTypeId, modelId: await modelIdOf(p), quantity: p.quantity, timingMode: form.timingMode, status: 'received',
      notes: form.notes || undefined,
      // 1.40: the arrival date is optional. Empty = not known; the creation time is kept only for sorting.
      receivedAt: typed ?? t0,
      receivedUnknown: typed === undefined ? true : undefined,
      isRework: form.isRework, excludeFromStats: form.excludeFromStats,
      customerId, orderNumber, setId, help,
    })
    const itemsOf = (p: Piece) => p.items.filter((i) => i.serialNumber?.trim() || i.position?.trim() || i.arrivalSet !== undefined || i.arrivalReal !== undefined || !!i.spring1Color || i.spring2Lines !== undefined)
    if (existing) {
      // The order goes to the jobs written down with this one too.
      await setJobOrder(db, existing.id, orderNumber)
      await repos.jobs.update(existing.id, { ...(await dataOf(first)), status: form.status, receivedAt: typed ?? [existing.receivedAt, t0].find((x) => Number.isFinite(x))! })
      await repos.jobs.saveItems(existing.id, itemsOf(first).map((i) => ({ ...i, jobId: existing.id })))
    }
    const created: Job[] = []
    for (const p of added) created.push(await repos.jobs.create(await dataOf(p), itemsOf(p).map((i) => ({ serialNumber: i.serialNumber, position: i.position }))))
    // On a technician's phone the new job is the one on screen (unless they are working on another).
    if (tech && created[0]) selectControlJob(created[0].id)
    if (added.length && pieces.length > 1) nav(back ?? '/admin/jobs')
    else nav(existing ? `/admin/jobs/${existing.id}` : back ?? `/admin/jobs/${created[0]!.id}`)
  }

  if (id && existing === undefined) return null
  return (
    <>
    <form className="mx-auto max-w-2xl space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <h1 className="text-2xl font-bold">{existing ? t('jobs.edit') : source ? t('jobs.duplicateTitle') : t('jobs.new')}</h1>
      {help && <div role="status" className="notice" data-testid="help-notice"><p><b className="block">{t('help.to', { to: help })}</b><span className="text-sm">{t('help.formNote')}</span></p></div>}
      {owner && !existing && !source && !help && <ReceiveJob ownerId={owner.id} />}
      <div className="card grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <OrderInput label={t('jobs.orderOptional')} value={form.orderNumber} onChange={(v) => set('orderNumber', v)}
            help={oldOrder ? t('jobs.orderOld', { order: oldOrder }) : t('jobs.orderHelp')} />
          {existing && <OrderFollowers job={existing} />}
        </div>
        <div className="sm:col-span-2">
          <Combobox label={t('jobs.customer')} value={form.customerName} onChange={(v) => set('customerName', v)}
            names={customers?.map((c) => c.name) ?? []} empty={t('jobs.noCustomersYet')} onEdit={(n) => { const c = findByName(customers ?? [], n); if (c) setEditing({ kind: 'customers', id: c.id }) }} help={<NameHint typed={form.customerName} found={pickedCustomer?.name} />} />
        </div>
      </div>

      {pieces.map((p, i) => {
        const est = estimateOf(p)
        const type = types?.find((x) => x.id === p.jobTypeId)
        return (
          <section key={p.key} className="card grid gap-4 sm:grid-cols-2" aria-label={t('jobs.pieceN', { n: i + 1 })} data-testid="piece">
            {pieces.length > 1 && (
              <div className="flex items-center justify-between gap-2 sm:col-span-2">
                <h2 className="font-semibold">{t('jobs.pieceN', { n: i + 1 })}</h2>
                {(i > 0 || !existing) && <Button variant="ghost" icon={TrashIcon} onClick={() => setPieces((a) => a.filter((x) => x.key !== p.key))} aria-label={t('jobs.removePiece', { n: i + 1 })}>{t('jobs.remove')}</Button>}
              </div>
            )}
            <label className="label">{t('jobs.type')}
              <select className="input mt-1" value={p.jobTypeId} onChange={(e) => setPiece(p.key, { jobTypeId: e.target.value })}>
                {types?.map((x) => <option key={x.id} value={x.id}>{names.jobType(x.id)}</option>)}
              </select>
            </label>
            <Combobox label={t('jobs.model')} value={p.modelName} onChange={(v) => setPiece(p.key, { modelName: v })}
              names={modelsOf(p.jobTypeId).map((m) => m.name)} empty={t('jobs.noModelsYet', { type: names.jobType(p.jobTypeId) })}
              onEdit={(n) => { const m = findByName(modelsOf(p.jobTypeId), n); if (m) setEditing({ kind: 'models', id: m.id }) }}
              help={<NameHint typed={p.modelName} found={modelOf(p)?.name} />} />
            <QuantityInput label={t('jobs.quantity')} value={p.quantity} onChange={(n) => setPiece(p.key, { quantity: n })} />
            {est && est.source !== 'none' && (
              <p className="rounded-lg border border-border p-3 text-sm sm:col-span-2">
                {t('stats.estimateLine', { estimate: formatHours(est.estimate, f.locale), low: formatHours(est.low, f.locale), high: formatHours(est.high, f.locale), n: est.basedOn })}
              </p>
            )}
            {/* Heads: serials go in "How they arrived" on the job page, not when creating it (1.40, Joker). */}
            {!isHeadType(type) && (
              <div className="sm:col-span-2">
                <p className="label">{t('jobs.items')}</p>
                {Array.from({ length: Math.max(p.quantity, p.items.length) }, (_, n) => {
                  const it = p.items[n] ?? { id: `${p.key}-${n}`, createdAt: now(), updatedAt: now(), jobId: existing?.id ?? '' }
                  return (
                    <div key={it.id} className="mt-2 grid grid-cols-[2rem_1fr] items-center gap-2">
                      <span className="text-sm text-muted">{n + 1}</span>
                      <input className="input" placeholder={t('jobs.serial')} aria-label={`${t('jobs.serial')} ${n + 1}`} value={it.serialNumber ?? ''}
                        onChange={(e) => { const items = [...p.items]; items[n] = { ...it, serialNumber: e.target.value }; setPiece(p.key, { items }) }} />
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}
      <div className="space-y-1">
        <Button icon={PlusIcon} className="w-full" onClick={addPiece}>{t('jobs.addPiece')}</Button>
        <p className="px-1 text-xs text-muted">{t('jobs.addPieceHelp')}</p>
      </div>

      <div className="card grid gap-4 sm:grid-cols-2">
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
      </div>

      <label className="card block">
        <span className="label">{t('jobs.notes')}</span>
        <textarea className="input mt-1 min-h-24 py-2" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
      </label>
      {/* Always in sight, however long the form is (1.50). */}
      <div className="sticky bottom-0 z-20 -mx-4 space-y-2 border-t border-border bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:rounded-t-xl sm:border-x">
        {error && <p role="alert" className="text-alert">{error}</p>}
        <div className="flex justify-end gap-2 max-sm:[&>button]:flex-1">
          <Button className="min-h-12" onClick={() => nav(-1)}>{t('common.cancel')}</Button>
          <Button type="submit" variant="primary" className="min-h-12">{t('common.save')}</Button>
        </div>
      </div>
      <Modal open={!!twin} title={t('jobs.twinTitle')} onClose={() => setTwin(null)}
        footer={<>
          <Button onClick={() => void save(true)}>{t('jobs.twinCreate')}</Button>
          <Button variant="primary" onClick={() => nav(`/admin/jobs/${twin!.id}`)}>{t('jobs.twinOpen')}</Button>
        </>}>
        {twin && <p>{t('jobs.twinText', { job: [names.jobTitle(twin), twin.orderNumber].filter(Boolean).join(' · '), status: t(`status.${twin.status}`) })}</p>}
      </Modal>
    </form>
    {/* Outside the form: its buttons and Enter must not save the job. */}
    <NameDialog target={editing} onClose={() => setEditing(null)} onDone={renamed} />
    </>
  )
}

/** Under a name field: it will be added, or which one of the list it is when it was written a bit differently. */
function NameHint({ typed, found }: { typed: string; found?: string }) {
  const { t } = useTranslation()
  if (!typed.trim() || (found && exactName(found) === exactName(typed))) return null
  return <span className="mt-1 block text-xs text-muted">{found ? t('jobs.willUse', { name: found }) : t('jobs.willAdd')}</span>
}

/** A job a teammate already wrote down: read from their phone instead of typing it again (1.50: it was on My time). */
function ReceiveJob({ ownerId }: { ownerId: string }) {
  const { t } = useTranslation()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const added = async (id: string) => {
    selectControlJob(id)
    // Working on another job, that one stays on top: say that the new one is in the list.
    const busy = (await repos.punch.openEntries()).some((e) => e.kind === 'work' && e.personId === ownerId)
    const job = busy ? await db.jobs.get(id) : undefined
    nav('/work', { replace: true, state: busy ? { received: job?.orderNumber || t('handoff.theJob') } : undefined })
  }
  return (
    <>
      <Button icon={QrIcon} className="w-full" onClick={() => setOpen(true)}>{t('myTime.receive')}</Button>
      <ReceiveJobDialog open={open} onClose={() => setOpen(false)} onAdded={(id) => void added(id)} />
    </>
  )
}
