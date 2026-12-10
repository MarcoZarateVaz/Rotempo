import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { TorqueInput } from '../../data/repositories/torqueRepo'
import type { Job, TorqueMeasurement } from '../../domain/types'
import { TORQUE_ALL_KEYS, TORQUE_TARGET_PRESETS, TORQUE_VALUE_KEYS, defaultTorqueMode, formatReading, nextSpindle, parseReading, readingWarnings, type TorqueAnyKey, type TorqueHead, type TorqueMode } from '../../domain/torque'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { AlertIcon, GaugeIcon, PlusIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'
import { useSettings } from '../../stores/settingsStore'

type Draft = { spindle: string; head: '' | TorqueHead; controllerSn: string; note: string; target: string } & Record<TorqueAnyKey, string>
const blank: Draft = { spindle: '', head: '', controllerSn: '', note: '', target: '', min: '', mean: '', max: '', oscil: '', dev: '', value: '' }

const toInput = (d: Draft, keys: readonly TorqueAnyKey[]): TorqueInput => ({
  spindle: d.spindle, head: d.head || undefined, controllerSn: d.controllerSn, note: d.note,
  ...Object.fromEntries(keys.map((k) => [k, parseReading(d[k])])),
  ...(keys.includes('value') ? { target: parseReading(d.target) } : {}),
})

/**
 * Torque readings of a job, one row per piece:
 *  - machine mode (spindles): copied from the test machine, Min, Mean, Max, Oscil and Dev in N·m;
 *  - wrench mode (heads): one reading in lb·ft, with the target the pieces are checked at.
 */
export function TorquePanel({ job }: { job: Job }) {
  const { t } = useTranslation()
  const jobType = useLiveQuery(() => db.jobTypes.get(job.jobTypeId), [job.jobTypeId])
  // Target used last on another job, offered when this one has none yet.
  const lastTarget = useLiveQuery(async () => (await db.jobs.orderBy('updatedAt').reverse().filter((j) => j.id !== job.id && j.torqueTarget !== undefined).first())?.torqueTarget, [job.id])
  const mode: TorqueMode = job.torqueMode ?? defaultTorqueMode(jobType?.builtinKey)
  const wrench = mode === 'wrench'
  const keys: readonly TorqueAnyKey[] = wrench ? ['value'] : TORQUE_VALUE_KEYS
  const unit = wrench ? t('torque.unitLbFt') : t('torque.unit')
  const pieceLabel = wrench ? t('torque.piece') : t('torque.spindle')
  const f = useFormat()
  const readOnly = useSettings((s) => s.settings.presentationMode)
  const presets = useSettings((s) => s.settings.torqueTargets) ?? TORQUE_TARGET_PRESETS
  const rows = useLiveQuery(() => repos.torque.list(job.id), [job.id])
  const serials = useLiveQuery(async () => (await db.jobItems.where('jobId').equals(job.id).toArray()).filter((i) => !i.deletedAt && i.serialNumber).map((i) => i.serialNumber!).filter((s, i, a) => a.indexOf(s) === i), [job.id])
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>(blank)
  const [editing, setEditing] = useState<TorqueMeasurement | null>(null)
  const [error, setError] = useState<'' | 'empty' | 'gone' | 'saveFailed'>('')
  const [del, setDel] = useState<TorqueMeasurement | null>(null)
  const [saving, setSaving] = useState(false)
  const firstValue = useRef<HTMLInputElement>(null)
  const spindleInput = useRef<HTMLInputElement>(null)
  const [seeded, setSeeded] = useState(false)
  const num = (n?: number) => (n === undefined ? '' : String(n))
  // Once the rows load, the form already suggests the next spindle (state set while rendering, once).
  if (rows && !seeded) {
    setSeeded(true)
    const last = rows[rows.length - 1]
    if (last) setDraft({ ...blank, spindle: nextSpindle(last.spindle), head: last.head ?? '', controllerSn: last.controllerSn ?? '', target: num(last.target ?? job.torqueTarget) })
  }
  if (!rows || jobType === undefined) return null
  // The row being edited was deleted elsewhere (another tab): leave edit mode.
  if (editing && !rows.some((r) => r.id === editing.id)) setEditing(null)

  const shown = open || rows.length > 0 || !!job.torqueTestNote
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setError(''); setDraft((x) => ({ ...x, [k]: v })) }
  const fmt = (n?: number) => formatReading(n, f.locale)
  const fmtWrench = (n?: number) => (n === undefined ? '' : f.number(n))
  const warnings = wrench ? [] : readingWarnings(Object.fromEntries(TORQUE_VALUE_KEYS.map((k) => [k, parseReading(draft[k])])))
  const lastSn = (head: Draft['head']) => [...rows].reverse().find((r) => (r.head ?? '') === head)?.controllerSn ?? ''

  const startNew = () => {
    const last = rows[rows.length - 1]
    const head: Draft['head'] = last?.head ?? ''
    setDraft({ ...blank, spindle: last ? nextSpindle(last.spindle) : (serials?.[0] ?? ''), head, controllerSn: lastSn(head), target: num(last?.target ?? job.torqueTarget ?? lastTarget) })
  }
  const submit = async () => {
    if (saving) return // a quick double tap must not save the same row twice
    const input = toInput(draft, keys)
    if (!input.spindle.trim() && keys.every((k) => input[k] === undefined)) { setError('empty'); return }
    setSaving(true)
    try {
      if (editing) {
        const saved = await repos.torque.update(editing.id, input)
        setEditing(null)
        if (saved) setDraft(blank)
        else setError('gone') // deleted meanwhile: the typed values stay in the form
        return
      }
      await repos.torque.add(job.id, input)
      // The job remembers the last test torque, so the next job of this kind can start with it.
      if (input.target !== undefined && input.target !== job.torqueTarget) await repos.jobs.update(job.id, { torqueTarget: input.target })
    } catch (e) {
      console.error(e)
      setError('saveFailed')
      return
    } finally { setSaving(false) }
    // Ready for the next spindle: number goes up, head and controller stay.
    setDraft({ ...blank, spindle: nextSpindle(input.spindle), head: draft.head, controllerSn: draft.controllerSn, target: draft.target })
    ;(nextSpindle(input.spindle) ? firstValue : spindleInput).current?.focus()
  }
  const edit = (r: TorqueMeasurement) => {
    setEditing(r)
    setError('')
    setDraft({
      spindle: r.spindle, head: r.head ?? '', controllerSn: r.controllerSn ?? '', note: r.note ?? '', target: num(r.target),
      ...Object.fromEntries(TORQUE_ALL_KEYS.map((k) => [k, r[k] === undefined ? '' : String(r[k])])) as Record<TorqueAnyKey, string>,
    })
    spindleInput.current?.scrollIntoView({ block: 'center' })
  }
  const cancelEdit = () => { setEditing(null); setError(''); startNew() }
  // When every row has the same head and controller (the usual case), they are shown once above the table.
  const sameHead = wrench || rows.length > 0 && rows.every((r) => (r.head ?? '') === (rows[0]!.head ?? '') && (r.controllerSn ?? '') === (rows[0]!.controllerSn ?? ''))
  const hasHead = !sameHead && rows.some((r) => r.head || r.controllerSn)
  const shared = sameHead && !wrench && rows.length ? [rows[0]!.head && `${t('torque.head')} ${rows[0]!.head}`, rows[0]!.controllerSn && `${t('torque.controllerSn')} ${rows[0]!.controllerSn}`].filter(Boolean).join(' · ') : ''

  if (!shown) {
    return (
      <section className="card flex flex-wrap items-center gap-3">
        <h2 className="mr-auto flex items-center gap-2 font-semibold"><GaugeIcon size={18} className="text-muted" />{t('torque.title')}</h2>
        <Button mutates icon={PlusIcon} onClick={() => { setOpen(true); startNew() }}>{t('torque.start')}</Button>
      </section>
    )
  }

  return (
    <section className="card space-y-3" aria-label={t('torque.title')}>
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 className="mr-auto flex items-center gap-2 font-semibold"><GaugeIcon size={18} className="text-muted" />{t('torque.title')}</h2>
        {rows.length > 0 && <span className="text-sm text-muted">{t(wrench ? 'torque.countReadings' : 'torque.count', { count: rows.length })} · {unit}</span>}
      </div>
      <p className="text-sm text-muted">{wrench ? t('torque.helpWrench') : t('torque.help')}</p>
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">{t('torque.modeLabel')}</span>
        <select className="input" value={mode} disabled={readOnly} onChange={(e) => void repos.jobs.update(job.id, { torqueMode: e.target.value as TorqueMode })}>
          <option value="machine">{t('torque.mode.machine')}</option>
          <option value="wrench">{t('torque.mode.wrench')}</option>
        </select>
      </label>
      <label className="block text-sm">
        <span className="text-muted">{t('torque.conditions')}</span>
        <input className="input mt-1 w-full" key={job.torqueTestNote ?? ''} defaultValue={job.torqueTestNote ?? ''} placeholder={t('torque.conditionsHint')} maxLength={200} disabled={readOnly}
          onBlur={(e) => { const v = e.target.value.trim() || undefined; if (v !== job.torqueTestNote) void repos.jobs.update(job.id, { torqueTestNote: v }) }} />
      </label>

      {shared && <p className="text-sm text-muted">{shared}</p>}
      {rows.length > 0 && (
        <div className="-mx-1 overflow-x-auto">
          <table className={`w-full ${wrench ? '' : 'min-w-[30rem]'} whitespace-nowrap text-sm [&_td]:px-1.5 [&_th]:px-1.5`} aria-label={t('torque.title')}>
            <thead><tr className="text-left text-muted">
              <th className="py-1 pr-2">#</th><th>{pieceLabel}</th>
              {hasHead && <><th>{t('torque.head')}</th><th>{t('torque.controllerSn')}</th></>}
              {wrench && <th className="text-right">{t('torque.targetShort')}</th>}
              {keys.map((k) => <th key={k} className="text-right">{wrench ? `${t('torque.value')} (${unit})` : t(`torque.${k}`)}</th>)}
              <th />
            </tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const w = wrench ? [] : readingWarnings(r)
                return (
                  <tr key={r.id} className={`border-t border-border align-top ${editing?.id === r.id ? 'bg-surface-2' : ''}`}>
                    <td className="py-1.5 pr-2 font-mono text-muted">{i + 1}</td>
                    <td className="py-1.5 font-mono font-medium">
                      {r.spindle || '—'}
                      {w.length > 0 && <span className="ml-1 inline-flex align-middle text-warn" title={w.map((k) => t(`torque.warn.${k}`)).join(' · ')}><AlertIcon size={14} aria-label={t('torque.checkValues')} /></span>}
                      {r.note && <span className="block whitespace-normal font-sans text-xs font-normal text-muted">{r.note}</span>}
                    </td>
                    {hasHead && <><td className="py-1.5">{r.head ?? ''}</td><td className="py-1.5 font-mono text-xs">{r.controllerSn ?? ''}</td></>}
                    {wrench && <td className="py-1.5 text-right font-mono tabular-nums text-muted">{fmtWrench(r.target)}</td>}
                    {keys.map((k) => <td key={k} className={`py-1.5 text-right font-mono tabular-nums ${k === 'mean' || k === 'value' ? 'font-semibold' : ''}`}>{wrench ? fmtWrench(r.value) : fmt(r[k])}</td>)}
                    <td className="whitespace-nowrap py-0.5 text-right">
                      <Button variant="ghost" mutates onClick={() => edit(r)}>{t('common.edit')}</Button>
                      <Button variant="ghost" mutates className="!text-alert" onClick={() => setDel(r)}>{t('common.delete')}</Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {!readOnly && (
        <form className="space-y-2 rounded-lg border border-border p-3" onSubmit={(e) => { e.preventDefault(); void submit() }}>
          {editing && <p className="text-sm font-semibold">{t('torque.editing', { n: rows.findIndex((r) => r.id === editing.id) + 1 })}</p>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label className="text-sm"><span className="text-muted">{pieceLabel}</span>
              <input ref={spindleInput} className="input mt-1 w-full font-mono" list={`torque-serials-${job.id}`} value={draft.spindle} onChange={(e) => set('spindle', e.target.value)} />
            </label>
            {wrench && (
              <div className="col-span-2 text-sm">
                <label htmlFor={`torque-target-${job.id}`} className="text-muted">{t('torque.target')} ({unit})</label>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {presets.map((p) => (
                    <Button key={p} type="button" aria-pressed={parseReading(draft.target) === p} className={parseReading(draft.target) === p ? 'border-accent !bg-accent/15 font-semibold' : ''}
                      onClick={() => set('target', String(p))}>{f.number(p)}</Button>
                  ))}
                  <input id={`torque-target-${job.id}`} className="input w-24 font-mono tabular-nums" inputMode="decimal" autoComplete="off" placeholder={t('torque.otherTarget')}
                    value={draft.target} onChange={(e) => set('target', e.target.value.replace(/[^0-9.,-]/g, ''))} />
                </div>
              </div>
            )}
            {wrench && (
              <label className="text-sm"><span className="text-muted">{t('torque.value')} ({unit})</span>
                <input ref={firstValue} className="input mt-1 w-full font-mono tabular-nums" inputMode="decimal" autoComplete="off"
                  placeholder={draft.target} value={draft.value} onChange={(e) => set('value', e.target.value.replace(/[^0-9.,-]/g, ''))} />
              </label>
            )}
            {!wrench && <>
            <label className="text-sm"><span className="text-muted">{t('torque.head')}</span>
              <select className="input mt-1 w-full" value={draft.head} onChange={(e) => { const h = e.target.value as Draft['head']; setDraft((x) => ({ ...x, head: h, controllerSn: editing ? x.controllerSn : (lastSn(h) || x.controllerSn) })) }}>
                <option value="">{t('torque.headNone')}</option><option value="A">{t('torque.headA')}</option><option value="B">{t('torque.headB')}</option>
              </select>
            </label>
            <label className="col-span-2 text-sm"><span className="text-muted">{t('torque.controllerSn')}</span>
              <input className="input mt-1 w-full font-mono" value={draft.controllerSn} maxLength={40} onChange={(e) => set('controllerSn', e.target.value)} />
            </label>
            </>}
          </div>
          {!wrench && <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {TORQUE_VALUE_KEYS.map((k, i) => (
              <label key={k} className="text-sm"><span className="text-muted">{t(`torque.${k}`)}</span>
                <input ref={i === 0 ? firstValue : undefined} className="input mt-1 w-full font-mono tabular-nums" inputMode="decimal" autoComplete="off" placeholder="0.000"
                  value={draft[k]} onChange={(e) => set(k, e.target.value.replace(/[^0-9.,-]/g, ''))} />
              </label>
            ))}
          </div>}
          <label className="block text-sm"><span className="text-muted">{t('torque.note')}</span>
            <input className="input mt-1 w-full" value={draft.note} maxLength={300} onChange={(e) => set('note', e.target.value)} />
          </label>
          <datalist id={`torque-serials-${job.id}`}>{serials?.map((s) => <option key={s} value={s} />)}</datalist>
          {warnings.length > 0 && <p className="flex items-center gap-1 text-sm text-warn" role="status"><AlertIcon size={15} />{warnings.map((k) => t(`torque.warn.${k}`)).join(' · ')}</p>}
          {error && <p className="text-sm text-alert" role="alert">{t(`torque.error.${error}`)}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" mutates disabled={saving} icon={editing ? undefined : PlusIcon}>{editing ? t('torque.save') : t('torque.add')}</Button>
            {editing && <Button type="button" onClick={cancelEdit}>{t('common.cancel')}</Button>}
            <span className="text-xs text-muted">{t('torque.decimalHint')}</span>
          </div>
        </form>
      )}

      <ConfirmDialog open={!!del} danger title={t('torque.deleteTitle')} message={t('torque.deleteMessage', { spindle: del?.spindle || '—' })} confirmLabel={t('common.delete')}
        onCancel={() => setDel(null)} onConfirm={async () => {
          if (del) { await repos.torque.remove(del.id); if (editing?.id === del.id) { setEditing(null); setDraft(blank) } }
          setDel(null)
        }} />
    </section>
  )
}
