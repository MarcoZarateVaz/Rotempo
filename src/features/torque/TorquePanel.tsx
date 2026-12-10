import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { TorqueInput } from '../../data/repositories/torqueRepo'
import type { Job, TorqueMeasurement } from '../../domain/types'
import { TORQUE_VALUE_KEYS, formatReading, nextSpindle, parseReading, readingWarnings, type TorqueHead } from '../../domain/torque'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { AlertIcon, GaugeIcon, PlusIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'
import { useSettings } from '../../stores/settingsStore'

type Draft = { spindle: string; head: '' | TorqueHead; controllerSn: string; note: string } & Record<(typeof TORQUE_VALUE_KEYS)[number], string>
const blank: Draft = { spindle: '', head: '', controllerSn: '', note: '', min: '', mean: '', max: '', oscil: '', dev: '' }

const toInput = (d: Draft): TorqueInput => ({
  spindle: d.spindle, head: d.head || undefined, controllerSn: d.controllerSn, note: d.note,
  ...Object.fromEntries(TORQUE_VALUE_KEYS.map((k) => [k, parseReading(d[k])])),
})

/**
 * Spindle torque readings of a job, copied from the test machine screen:
 * one row per spindle with Min, Mean, Max, Oscil and Dev in N·m.
 */
export function TorquePanel({ job }: { job: Job }) {
  const { t } = useTranslation()
  const f = useFormat()
  const readOnly = useSettings((s) => s.settings.presentationMode)
  const rows = useLiveQuery(() => repos.torque.list(job.id), [job.id])
  const serials = useLiveQuery(async () => (await db.jobItems.where('jobId').equals(job.id).toArray()).filter((i) => !i.deletedAt && i.serialNumber).map((i) => i.serialNumber!).filter((s, i, a) => a.indexOf(s) === i), [job.id])
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>(blank)
  const [editing, setEditing] = useState<TorqueMeasurement | null>(null)
  const [error, setError] = useState(false)
  const [del, setDel] = useState<TorqueMeasurement | null>(null)
  const [saving, setSaving] = useState(false)
  const firstValue = useRef<HTMLInputElement>(null)
  const spindleInput = useRef<HTMLInputElement>(null)
  const [seeded, setSeeded] = useState(false)
  // Once the rows load, the form already suggests the next spindle (state set while rendering, once).
  if (rows && !seeded) {
    setSeeded(true)
    const last = rows[rows.length - 1]
    if (last) setDraft({ ...blank, spindle: nextSpindle(last.spindle), head: last.head ?? '', controllerSn: last.controllerSn ?? '' })
  }
  if (!rows) return null

  const shown = open || rows.length > 0 || !!job.torqueTestNote
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setError(false); setDraft((x) => ({ ...x, [k]: v })) }
  const fmt = (n?: number) => formatReading(n, f.locale)
  const warnings = readingWarnings(Object.fromEntries(TORQUE_VALUE_KEYS.map((k) => [k, parseReading(draft[k])])))
  const lastSn = (head: Draft['head']) => [...rows].reverse().find((r) => (r.head ?? '') === head)?.controllerSn ?? ''

  const startNew = () => {
    const last = rows[rows.length - 1]
    const head: Draft['head'] = last?.head ?? ''
    setDraft({ ...blank, spindle: last ? nextSpindle(last.spindle) : (serials?.[0] ?? ''), head, controllerSn: lastSn(head) })
  }
  const submit = async () => {
    if (saving) return // a quick double tap must not save the same row twice
    const input = toInput(draft)
    if (!input.spindle.trim() && TORQUE_VALUE_KEYS.every((k) => input[k] === undefined)) { setError(true); return }
    setSaving(true)
    try {
      if (editing) {
        await repos.torque.update(editing.id, input)
        setEditing(null)
        setDraft(blank)
        return
      }
      await repos.torque.add(job.id, input)
    } finally { setSaving(false) }
    // Ready for the next spindle: number goes up, head and controller stay.
    setDraft({ ...blank, spindle: nextSpindle(input.spindle), head: draft.head, controllerSn: draft.controllerSn })
    ;(nextSpindle(input.spindle) ? firstValue : spindleInput).current?.focus()
  }
  const edit = (r: TorqueMeasurement) => {
    setEditing(r)
    setError(false)
    setDraft({
      spindle: r.spindle, head: r.head ?? '', controllerSn: r.controllerSn ?? '', note: r.note ?? '',
      ...Object.fromEntries(TORQUE_VALUE_KEYS.map((k) => [k, r[k] === undefined ? '' : String(r[k])])) as Record<(typeof TORQUE_VALUE_KEYS)[number], string>,
    })
    spindleInput.current?.scrollIntoView({ block: 'center' })
  }
  const cancelEdit = () => { setEditing(null); setError(false); startNew() }
  // When every row has the same head and controller (the usual case), they are shown once above the table.
  const sameHead = rows.length > 0 && rows.every((r) => (r.head ?? '') === (rows[0]!.head ?? '') && (r.controllerSn ?? '') === (rows[0]!.controllerSn ?? ''))
  const hasHead = !sameHead && rows.some((r) => r.head || r.controllerSn)
  const shared = sameHead ? [rows[0]!.head && `${t('torque.head')} ${rows[0]!.head}`, rows[0]!.controllerSn && `${t('torque.controllerSn')} ${rows[0]!.controllerSn}`].filter(Boolean).join(' · ') : ''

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
        {rows.length > 0 && <span className="text-sm text-muted">{t('torque.count', { count: rows.length })} · {t('torque.unit')}</span>}
      </div>
      <p className="text-sm text-muted">{t('torque.help')}</p>
      <label className="block text-sm">
        <span className="text-muted">{t('torque.conditions')}</span>
        <input className="input mt-1 w-full" key={job.torqueTestNote ?? ''} defaultValue={job.torqueTestNote ?? ''} placeholder={t('torque.conditionsHint')} maxLength={200} disabled={readOnly}
          onBlur={(e) => { const v = e.target.value.trim() || undefined; if (v !== job.torqueTestNote) void repos.jobs.update(job.id, { torqueTestNote: v }) }} />
      </label>

      {shared && <p className="text-sm text-muted">{shared}</p>}
      {rows.length > 0 && (
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[30rem] whitespace-nowrap text-sm [&_td]:px-1.5 [&_th]:px-1.5" aria-label={t('torque.title')}>
            <thead><tr className="text-left text-muted">
              <th className="py-1 pr-2">#</th><th>{t('torque.spindle')}</th>
              {hasHead && <><th>{t('torque.head')}</th><th>{t('torque.controllerSn')}</th></>}
              {TORQUE_VALUE_KEYS.map((k) => <th key={k} className="text-right">{t(`torque.${k}`)}</th>)}
              <th />
            </tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const w = readingWarnings(r)
                return (
                  <tr key={r.id} className={`border-t border-border align-top ${editing?.id === r.id ? 'bg-surface-2' : ''}`}>
                    <td className="py-1.5 pr-2 font-mono text-muted">{i + 1}</td>
                    <td className="py-1.5 font-mono font-medium">
                      {r.spindle || '—'}
                      {w.length > 0 && <span className="ml-1 inline-flex align-middle text-warn" title={w.map((k) => t(`torque.warn.${k}`)).join(' · ')}><AlertIcon size={14} aria-label={t('torque.checkValues')} /></span>}
                      {r.note && <span className="block whitespace-normal font-sans text-xs font-normal text-muted">{r.note}</span>}
                    </td>
                    {hasHead && <><td className="py-1.5">{r.head ?? ''}</td><td className="py-1.5 font-mono text-xs">{r.controllerSn ?? ''}</td></>}
                    {TORQUE_VALUE_KEYS.map((k) => <td key={k} className={`py-1.5 text-right font-mono tabular-nums ${k === 'mean' ? 'font-semibold' : ''}`}>{fmt(r[k])}</td>)}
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
            <label className="text-sm"><span className="text-muted">{t('torque.spindle')}</span>
              <input ref={spindleInput} className="input mt-1 w-full font-mono" list={`torque-serials-${job.id}`} value={draft.spindle} onChange={(e) => set('spindle', e.target.value)} />
            </label>
            <label className="text-sm"><span className="text-muted">{t('torque.head')}</span>
              <select className="input mt-1 w-full" value={draft.head} onChange={(e) => { const h = e.target.value as Draft['head']; setDraft((x) => ({ ...x, head: h, controllerSn: editing ? x.controllerSn : (lastSn(h) || x.controllerSn) })) }}>
                <option value="">{t('torque.headNone')}</option><option value="A">{t('torque.headA')}</option><option value="B">{t('torque.headB')}</option>
              </select>
            </label>
            <label className="col-span-2 text-sm"><span className="text-muted">{t('torque.controllerSn')}</span>
              <input className="input mt-1 w-full font-mono" value={draft.controllerSn} maxLength={40} onChange={(e) => set('controllerSn', e.target.value)} />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {TORQUE_VALUE_KEYS.map((k, i) => (
              <label key={k} className="text-sm"><span className="text-muted">{t(`torque.${k}`)}</span>
                <input ref={i === 0 ? firstValue : undefined} className="input mt-1 w-full font-mono tabular-nums" inputMode="decimal" autoComplete="off" placeholder="0.000"
                  value={draft[k]} onChange={(e) => set(k, e.target.value.replace(/[^0-9.,-]/g, ''))} />
              </label>
            ))}
          </div>
          <label className="block text-sm"><span className="text-muted">{t('torque.note')}</span>
            <input className="input mt-1 w-full" value={draft.note} maxLength={300} onChange={(e) => set('note', e.target.value)} />
          </label>
          <datalist id={`torque-serials-${job.id}`}>{serials?.map((s) => <option key={s} value={s} />)}</datalist>
          {warnings.length > 0 && <p className="flex items-center gap-1 text-sm text-warn" role="status"><AlertIcon size={15} />{warnings.map((k) => t(`torque.warn.${k}`)).join(' · ')}</p>}
          {error && <p className="text-sm text-alert" role="alert">{t('torque.empty')}</p>}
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
