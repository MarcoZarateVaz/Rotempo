import { useEffect, useMemo, useState } from 'react'
import { CheckIcon, CopyIcon, InboxIcon, PackageIcon, PlusIcon, XIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import type { ItemSheet, JobItem, ReferenceSpec } from '../../domain/types'
import { average, checkSpec, compareSheets, copyArrival, fieldValue, pickSpec, type SheetData, type SheetFieldDef, type TorqueUnit } from '../../domain/sheets'
import { repos } from '../../data/repositories'
import { emptySheet } from '../../data/repositories/sheetRepo'
import { Button } from '../../ui/Button'
import { useFormat } from '../../ui/hooks'
import { AlertIcon } from '../../ui/icons'

interface Props {
  item: JobItem
  customerId?: string
  fields: SheetFieldDef[]
  arrival?: ItemSheet
  departure?: ItemSheet
  specs: ReferenceSpec[]
}

export const useFieldLabel = () => {
  const { t } = useTranslation()
  return (f: SheetFieldDef) => f.label || (f.builtinKey ? t(`sheets.field.${f.builtinKey}`) : f.key)
}

/** Two-column technical sheet: ON ARRIVAL and ON DEPARTURE, with automatic comparison. */
export function SheetEditor({ item, customerId, fields, arrival, departure, specs }: Props) {
  const { t } = useTranslation()
  const fmt = useFormat()
  const label = useFieldLabel()
  const [a, setA] = useState<SheetData>(emptySheet())
  const [d, setD] = useState<SheetData>(emptySheet())
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setA(arrival ? { values: arrival.values, torqueReadings: arrival.torqueReadings, torqueUnit: arrival.torqueUnit } : emptySheet())
    setD(departure ? { values: departure.values, torqueReadings: departure.torqueReadings, torqueUnit: departure.torqueUnit } : emptySheet())
    setReasons(departure?.diffReasons ?? {})
  }, [arrival, departure])

  const diffs = useMemo(() => compareSheets(a, d, fields), [a, d, fields])
  const diffMap = new Map(diffs.map((x) => [x.key, x]))
  const missingReasons = diffs.filter((x) => !reasons[x.key]?.trim())

  const save = async () => {
    await repos.sheets.save(item, 'arrival', a)
    await repos.sheets.save(item, 'departure', d, Object.fromEntries(Object.entries(reasons).filter(([k]) => diffMap.has(k))))
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  const specBadge = (f: SheetFieldDef, data: SheetData) => {
    const spec = pickSpec(specs, f.key, customerId)
    if (!spec) return null
    const r = checkSpec(fieldValue(data, f), spec, f.type === 'torque' ? data.torqueUnit : undefined)
    if (r === 'none') return null
    const range = spec.expected ? spec.expected : [spec.min !== undefined ? `≥ ${fmt.number(spec.min)}` : '', spec.max !== undefined ? `≤ ${fmt.number(spec.max)}` : ''].filter(Boolean).join(' ')
    return r === 'ok'
      ? <p className="mt-1 flex items-center gap-1 text-xs text-ok"><CheckIcon className="h-4 w-4" />{t('sheets.inSpec')}</p>
      : <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-alert"><AlertIcon className="h-4 w-4" />{t(`sheets.spec.${r}`)} ({range}{spec.unit ? ` ${t(`sheets.unit.${spec.unit}`, { defaultValue: spec.unit })}` : ''})</p>
  }

  const input = (f: SheetFieldDef, data: SheetData, set: (s: SheetData) => void, side: 'a' | 'd') => {
    const id = `${side}-${f.key}`
    const v = data.values[f.key]
    const setV = (val: string | number | undefined) => set({ ...data, values: { ...data.values, [f.key]: val } })
    const aria = `${label(f)} · ${side === 'a' ? t('sheets.arrival') : t('sheets.departure')}`
    if (f.type === 'torque') return <TorqueInput data={data} set={set} label={aria} />
    if (f.type === 'select') {
      const opts = f.options ?? []
      const isOther = v !== undefined && v !== '' && !opts.includes(String(v))
      return (
        <div className="flex flex-col gap-1">
          <select id={id} aria-label={aria} className="input" value={isOther ? '__other' : String(v ?? '')} onChange={(e) => setV(e.target.value === '__other' ? ' ' : e.target.value || undefined)}>
            <option value="">—</option>
            {opts.map((o) => <option key={o} value={o}>{o}</option>)}
            <option value="__other">{t('sheets.other')}</option>
          </select>
          {isOther && <input className="input" aria-label={`${aria} · ${t('sheets.other')}`} value={String(v).trim()} onChange={(e) => setV(e.target.value || ' ')} />}
        </div>
      )
    }
    if (f.type === 'number') return <input id={id} aria-label={aria} type="number" step="any" className="input" value={v ?? ''} onChange={(e) => setV(e.target.value === '' ? undefined : Number(e.target.value))} />
    return <textarea id={id} aria-label={aria} rows={f.key === 'adjustedTorque' ? 1 : 2} className="input py-2" value={String(v ?? '')} onChange={(e) => setV(e.target.value || undefined)} />
  }

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-semibold">{t('sheets.title')}</h2>
        <Button mutates onClick={() => setD((cur) => ({ ...copyArrival(a, fields), torqueReadings: cur.torqueReadings, torqueUnit: cur.torqueUnit }))} icon={CopyIcon}>{t('sheets.copyArrival')}</Button>
      </div>
      <p className="text-sm text-muted">{t('sheets.copyHelp')}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-separate border-spacing-y-2">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-muted">
              <th className="w-1/5 pr-2">{t('sheets.field.header')}</th>
              <th className="w-2/5 pr-2"><span className="inline-flex items-center gap-1.5"><InboxIcon size={16} className="text-muted" />{t('sheets.arrival')}</span></th>
              <th className="w-2/5"><span className="inline-flex items-center gap-1.5"><PackageIcon size={16} className="text-muted" />{t('sheets.departure')}</span></th>
            </tr>
          </thead>
          <tbody>
            {fields.map((f) => {
              const diff = diffMap.get(f.key)
              return (
                <tr key={f.key} className="align-top">
                  <th scope="row" className="pr-2 pt-3 text-left text-sm font-medium">{label(f)}{f.unit ? ` (${f.unit})` : ''}</th>
                  <td className="pr-2">{input(f, a, setA, 'a')}{specBadge(f, a)}</td>
                  <td className={diff ? 'rounded-lg outline-2 outline-offset-2 outline-alert outline' : ''}>
                    {input(f, d, setD, 'd')}
                    {specBadge(f, d)}
                    {diff && (
                      <div className="mt-1 space-y-1">
                        <p className={`flex items-center gap-1 text-xs font-semibold ${diff.outOfTolerance ? 'text-alert' : 'text-accent'}`}>
                          <AlertIcon className="h-4 w-4" />
                          {diff.delta !== undefined ? t('sheets.diffNumber', { delta: (diff.delta > 0 ? '+' : '') + fmt.number(diff.delta) }) : t('sheets.diffText')}
                          {f.tolerance !== undefined && ` · ${t('sheets.tolerance', { tol: fmt.number(f.tolerance) })}`}
                        </p>
                        <input className={`input ${reasons[f.key]?.trim() ? '' : '!border-alert'}`} placeholder={t('sheets.reasonPlaceholder')} aria-label={`${t('sheets.reason')} · ${label(f)}`}
                          value={reasons[f.key] ?? ''} onChange={(e) => setReasons((r) => ({ ...r, [f.key]: e.target.value }))} />
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {missingReasons.length > 0 && (
        <p role="alert" className="flex items-center gap-2 text-sm text-alert"><AlertIcon /> {t('sheets.reasonsMissing', { count: missingReasons.length })}</p>
      )}
      <div className="flex items-center gap-3">
        <Button variant="primary" mutates onClick={() => void save()}>{t('sheets.save')}</Button>
        {saved && <span role="status" className="inline-flex items-center gap-1 text-ok"><CheckIcon size={16} />{t('common.saved')}</span>}
      </div>
    </section>
  )
}

function TorqueInput({ data, set, label }: { data: SheetData; set: (s: SheetData) => void; label: string }) {
  const { t } = useTranslation()
  const fmt = useFormat()
  const [val, setVal] = useState('')
  const avg = average(data.torqueReadings)
  const add = () => {
    const n = Number(val.replace(',', '.'))
    if (!Number.isFinite(n) || val.trim() === '') return
    set({ ...data, torqueReadings: [...data.torqueReadings, n] })
    setVal('')
  }
  return (
    <div className="space-y-1">
      <div className="flex gap-1">
        <input className="input" inputMode="decimal" aria-label={`${label} · ${t('sheets.reading')}`} placeholder={t('sheets.reading')} value={val}
          onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
        <select className="input w-28" aria-label={`${label} · ${t('sheets.unitLabel')}`} value={data.torqueUnit} onChange={(e) => set({ ...data, torqueUnit: e.target.value as TorqueUnit })}>
          <option value="lbf_in">{t('sheets.unit.lbf_in')}</option>
          <option value="N_m">{t('sheets.unit.N_m')}</option>
        </select>
        <Button className="px-3" onClick={add} aria-label={t('sheets.addReading')}><PlusIcon size={18} /></Button>
      </div>
      {data.torqueReadings.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 text-sm">
          {data.torqueReadings.map((r, i) => (
            <button key={i} type="button" className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-surface px-2 font-mono tabular-nums transition-colors hover:border-alert hover:text-alert" title={t('common.delete')}
              onClick={() => set({ ...data, torqueReadings: data.torqueReadings.filter((_, j) => j !== i) })}>{fmt.number(r)} <XIcon size={13} /></button>
          ))}
          <span className="ml-1 font-semibold tabular-nums">{t('sheets.average')}: {avg !== null ? fmt.number(avg) : '—'} {t(`sheets.unit.${data.torqueUnit}`)}</span>
        </div>
      )}
    </div>
  )
}
