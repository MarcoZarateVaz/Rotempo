import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { TorqueInput } from '../../data/repositories/torqueRepo'
import type { Job, TorqueMeasurement } from '../../domain/types'
import { TORQUE_ALL_KEYS, TORQUE_TARGET_PRESETS, TORQUE_VALUE_KEYS, defaultTorqueMode, rowMode, formatReading, nextSpindle, parseReading, readingWarnings, limitsFromSettings, limitsOf, limitSets, type TorqueAnyKey, type TorqueHead, type TorqueMode } from '../../domain/torque'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { AlertIcon, CheckIcon, GaugeIcon, PlusIcon, XIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'
import { useSettings } from '../../stores/settingsStore'
import { MAIN_GROUP, groupOfRow, groupTitle, jobGroups } from '../../domain/jobGroups'
import { useNames } from '../../ui/useNames'
import { SpindleImport } from './SpindleImport'
import type { ImportedSpindle } from '../../domain/torqueImport'

type Draft = { spindle: string; head: '' | TorqueHead; controllerSn: string; note: string; target: string; ok: boolean } & Record<TorqueAnyKey, string>
const blank: Draft = { spindle: '', head: '', controllerSn: '', note: '', target: '', ok: true, min: '', mean: '', max: '', oscil: '', dev: '', value: '' }

const keysOf = (m: TorqueMode): readonly TorqueAnyKey[] => (m === 'wrench' ? ['value'] : TORQUE_VALUE_KEYS)

const toInput = (d: Draft, mode: TorqueMode): TorqueInput => mode === 'wrench'
  ? { mode, spindle: d.spindle, note: d.note, value: parseReading(d.value), target: parseReading(d.target), ok: d.ok ? undefined : false }
  : { mode, spindle: d.spindle, head: d.head || undefined, controllerSn: d.controllerSn, note: d.note, ok: d.ok ? undefined : false, ...Object.fromEntries(TORQUE_VALUE_KEYS.map((k) => [k, parseReading(d[k])])) }

/**
 * Torque readings of a job, one row per piece. A job can mix pieces, so each row keeps how it was taken:
 *  - test machine (spindles): Min, Mean, Max, Oscil and Dev in N·m, as the machine shows them;
 *  - torque wrench (heads…): one reading in lb·ft, with the test torque it was taken at.
 * Each kind gets its own table; the form adds rows of the kind chosen in "How it is measured".
 */
export function TorquePanel({ job }: { job: Job }) {
  const { t } = useTranslation()
  const jobType = useLiveQuery(() => db.jobTypes.get(job.jobTypeId), [job.jobTypeId])
  // Target used last on another job, offered when this one has none yet.
  const lastTarget = useLiveQuery(async () => (await db.jobs.orderBy('updatedAt').reverse().filter((j) => j.id !== job.id && j.torqueTarget !== undefined).first())?.torqueTarget, [job.id])
  // Which form is open: spindles (test machine) or heads (torque wrench). null = closed.
  const [formMode, setFormMode] = useState<TorqueMode | null>(null)
  // Which group of the job the form adds to (jobs with several models, 1.28).
  const [formGroup, setFormGroup] = useState<string>(MAIN_GROUP)
  const names = useNames()
  const allTypes = useLiveQuery(() => db.jobTypes.toArray(), [])
  const groups = jobGroups(job)
  const multi = groups.length > 1
  const f = useFormat()
  const readOnly = useSettings((s) => s.settings.presentationMode)
  const presets = useSettings((s) => s.settings.torqueTargets) ?? TORQUE_TARGET_PRESETS
  const limLimit = useSettings((s) => s.settings.torqueLimit)
  const limDev = useSettings((s) => s.settings.torqueDevLimit)
  const current = limitsFromSettings({ torqueLimit: limLimit, torqueDevLimit: limDev })
  const rows = useLiveQuery(() => repos.torque.list(job.id), [job.id])
  const serials = useLiveQuery(async () => (await db.jobItems.where('jobId').equals(job.id).toArray()).filter((i) => !i.deletedAt && i.serialNumber).map((i) => i.serialNumber!).filter((s, i, a) => a.indexOf(s) === i), [job.id])
  const [draft, setDraft] = useState<Draft>(blank)
  const [editing, setEditing] = useState<TorqueMeasurement | null>(null)
  const [error, setError] = useState<'' | 'empty' | 'gone' | 'saveFailed'>('')
  const [del, setDel] = useState<TorqueMeasurement | null>(null)
  const [saving, setSaving] = useState(false)
  const firstValue = useRef<HTMLInputElement>(null)
  const spindleInput = useRef<HTMLInputElement>(null)
  const num = (n?: number) => (n === undefined ? '' : String(n))
  // The form's kind: the row being edited, else the button pressed, else the job's kind (heads → wrench).
  const mode: TorqueMode = editing ? rowMode(editing) : formMode ?? job.torqueMode ?? defaultTorqueMode(jobType?.builtinKey)
  const formOpen = !!editing || formMode !== null
  const wrench = mode === 'wrench'
  const keys = keysOf(mode)
  const unitOf = (m: TorqueMode) => (m === 'wrench' ? t('torque.unitLbFt') : t('torque.unit'))
  const pieceOf = (m: TorqueMode) => (m === 'wrench' ? t('torque.piece') : t('torque.spindle'))
  const unit = unitOf(mode)
  const pieceLabel = pieceOf(mode)
  const group = editing ? groupOfRow(editing, groups) : formGroup
  /** Rows of one kind; in a job with several models, only those of the given group. */
  const ofMode = (m: TorqueMode, gid = group) => (rows ?? []).filter((r) => rowMode(r) === m && (!multi || groupOfRow(r, groups) === gid))
  const groupName = (gid: string) => { const g = groups.find((x) => x.id === gid); return g ? groupTitle(g, names) : '' }
  /** A fresh form for the given kind: next number after its last row; head, controller and test torque carried over. */
  const freshDraftIn = (m: TorqueMode, gid: string): Draft => {
    const list = ofMode(m, gid)
    const last = list[list.length - 1]
    return m === 'wrench'
      ? { ...blank, spindle: last ? nextSpindle(last.spindle) : '', target: num(last?.target ?? job.torqueTarget ?? lastTarget) }
      : { ...blank, spindle: last ? nextSpindle(last.spindle) : (serials?.[0] ?? '') } // no head picker (1.21) and no separate SN field (1.27): the spindle number is its SN
  }
  if (!rows || jobType === undefined) return null
  // The row being edited was deleted elsewhere (another tab): leave edit mode.
  if (editing && !rows.some((r) => r.id === editing.id)) setEditing(null)

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setError(''); setDraft((x) => ({ ...x, [k]: v })) }
  const fmt = (n?: number) => formatReading(n, f.locale)
  const fmtWrench = (n?: number) => (n === undefined ? '' : f.number(n))
  const warnings = wrench ? [] : readingWarnings(Object.fromEntries(TORQUE_VALUE_KEYS.map((k) => [k, parseReading(draft[k])])))
  // The machine limits are kept with each row for reference (nothing is flagged); a new row gets today's.
  const draftLimits = editing ? limitsOf(editing) : current
  const limitText = (l: { limit?: number; dev?: number }) => [
    l.limit !== undefined && `${t('torque.limit')} ${fmt(l.limit)}`,
    l.dev !== undefined && `${t('torque.devLimit')} ${fmt(l.dev)}`,
  ].filter(Boolean).join(' · ')

  const openForm = (m: TorqueMode, gid = MAIN_GROUP) => {
    setEditing(null)
    setFormMode(m)
    setFormGroup(gid)
    setError('')
    setDraft(freshDraftIn(m, gid))
    requestAnimationFrame(() => spindleInput.current?.focus())
  }
  const submit = async () => {
    if (saving) return // a quick double tap must not save the same row twice
    const input = toInput(draft, mode)
    if (multi && group !== MAIN_GROUP) input.groupId = group
    // A new row keeps today's limits; an edit keeps the row's own (rows from before 1.19 stay without).
    if (mode === 'machine' && (!editing || editing.limitsSaved)) { input.limit = draftLimits.limit; input.devLimit = draftLimits.dev; input.limitsSaved = true }
    if (!input.spindle.trim() && keys.every((k) => input[k] === undefined)) { setError('empty'); return }
    setSaving(true)
    try {
      if (editing) {
        const saved = await repos.torque.update(editing.id, input)
        setEditing(null)
        if (saved) setFormMode(null) // edit done: the form closes
        else { setFormMode(mode); setError('gone') } // deleted meanwhile: the typed values stay in the form
        return
      }
      await repos.torque.add(job.id, input)
    } catch (e) {
      console.error(e)
      setError('saveFailed')
      return
    } finally { setSaving(false) }
    // The job remembers the last test torque, so the next job of this kind can start with it.
    // The reading is already saved: a failure here is only logged, so it can't be saved twice.
    if (input.target !== undefined && input.target !== job.torqueTarget) {
      repos.jobs.update(job.id, { torqueTarget: input.target }).catch((e) => console.error(e))
    }
    // Ready for the next spindle: the SN goes up, the test torque stays.
    setDraft({ ...blank, spindle: nextSpindle(input.spindle), target: draft.target })
    ;(nextSpindle(input.spindle) ? firstValue : spindleInput).current?.focus()
  }
  const edit = (r: TorqueMeasurement) => {
    setEditing(r)
    setFormMode(rowMode(r))
    setFormGroup(groupOfRow(r, groups))
    setError('')
    setDraft({
      spindle: r.spindle, head: r.head ?? '', controllerSn: r.controllerSn ?? '', note: r.note ?? '', target: num(r.target), ok: r.ok !== false,
      ...Object.fromEntries(TORQUE_ALL_KEYS.map((k) => [k, r[k] === undefined ? '' : String(r[k])])) as Record<TorqueAnyKey, string>,
    })
    spindleInput.current?.scrollIntoView({ block: 'center' })
  }
  /** Rows from a spreadsheet: added to the open spindle table (and its group) with today's limits, like typed rows. */
  const importRows = async (list: ImportedSpindle[]) => {
    await repos.torque.addMany(job.id, list.map((r) => ({
      mode: 'machine' as const, spindle: r.spindle, note: r.note, ok: r.ok,
      ...Object.fromEntries(TORQUE_VALUE_KEYS.flatMap((k) => (r[k] === undefined ? [] : [[k, r[k]]]))),
      limit: current.limit, devLimit: current.dev, limitsSaved: true,
      ...(multi && group !== MAIN_GROUP ? { groupId: group } : {}),
    })))
    const last = list[list.length - 1]
    if (last) setDraft({ ...blank, spindle: nextSpindle(last.spindle) })
  }
  const closeForm = () => { setEditing(null); setFormMode(null); setError('') }
  const kindRows = (m: TorqueMode) => (rows ?? []).filter((r) => rowMode(r) === m)

  /** One table per kind. Machine rows show head and controller once above when they are all the same. */
  const table = (m: TorqueMode, list: TorqueMeasurement[], gid?: string) => {
    const w8 = m === 'wrench'
    const ks = keysOf(m)
    const u = unitOf(m)
    const first = list[0]
    const sameHead = !w8 && !!first && list.every((r) => (r.head ?? '') === (first.head ?? '') && (r.controllerSn ?? '') === (first.controllerSn ?? ''))
    const hasHead = !w8 && !sameHead && list.some((r) => r.head || r.controllerSn)
    const shared = sameHead ? [first.head && `${t('torque.head')} ${first.head}`, first.controllerSn && `${t('torque.controllerSn')} ${first.controllerSn}`].filter(Boolean).join(' · ') : ''
    const name = w8 ? t('torque.mode.wrench') : t('torque.mode.machine')
    // The limits the rows were measured with: one set (the usual case) is said once above the
    // table; when they changed between rows, each row shows its own so none is misread.
    const sets = w8 ? [] : limitSets(list)
    const perRow = sets.length > 1
    return (
      <div key={`${gid ?? ''}-${m}`} className="space-y-1">
        <h3 className="text-sm font-semibold">{w8 ? t('torque.headsTitle') : t('torque.spindlesTitle')}{gid && <> · <span>{groupName(gid)}</span></>} <span className="font-normal text-muted">· {t(w8 ? 'torque.countReadings' : 'torque.count', { count: list.length })}</span></h3>
        {(() => {
          // The limits the rows were measured with (usually one set).
          const lims = perRow ? '' : sets.map(limitText).filter(Boolean).join(' / ')
          const line = [shared, lims && `${t('torque.limits')}: ${lims} ${t('torque.unit')}`].filter(Boolean).join(' · ')
          return line && <p className="text-sm text-muted">{line}</p>
        })()}
        <div className="-mx-1 overflow-x-auto">
          <table className={`w-full ${w8 ? '' : 'min-w-[30rem]'} whitespace-nowrap text-sm [&_td]:px-1.5 [&_th]:px-1.5`} aria-label={gid ? `${name} · ${groupName(gid)}` : name}>
            <thead><tr className="text-left text-muted">
              <th className="py-1 pr-2">#</th><th>{pieceOf(m)}</th>
              {hasHead && <><th>{t('torque.head')}</th><th>{t('torque.controllerSn')}</th></>}
              {w8 && <th className="text-right">{t('torque.targetShort')}</th>}
              {ks.map((k) => <th key={k} className="text-right">{w8 ? `${t('torque.value')} (${u})` : t(`torque.${k}`)}</th>)}
              {perRow && <><th className="text-right">{t('torque.limit')}</th><th className="text-right">{t('torque.devLimit')}</th></>}
              <th />
            </tr></thead>
            <tbody>
              {list.map((r, i) => {
                const w = w8 ? [] : readingWarnings(r)
                return (
                  <tr key={r.id} className={`border-t border-border align-top ${editing?.id === r.id ? 'bg-surface-2' : ''}`}>
                    <td className="py-1.5 pr-2 font-mono text-muted">{i + 1}</td>
                    <td className="py-1.5 font-mono font-medium">
                      {/* Correct (green check, as in the PDF) or marked not correct (red X), right by the number so it shows on a phone. */}
                      {r.ok === false
                        ? <XIcon size={16} strokeWidth={3} className="mr-1 inline align-[-3px] text-alert" role="img" aria-label={t('torque.notOk')} />
                        : <CheckIcon size={18} strokeWidth={3.5} className="mr-1 inline align-[-3px] text-ok" role="img" aria-label={t('torque.ok')} />}
                      {r.spindle || '—'}
                      {w.length > 0 && <span className="ml-1 inline-flex align-middle text-warn" title={w.map((k) => t(`torque.warn.${k}`)).join(' · ')}><AlertIcon size={14} aria-label={t('torque.checkValues')} /></span>}
                      {r.note && <span className="block whitespace-normal font-sans text-xs font-normal text-muted">{r.note}</span>}
                    </td>
                    {hasHead && <><td className="py-1.5">{r.head ?? ''}</td><td className="py-1.5 font-mono text-xs">{r.controllerSn ?? ''}</td></>}
                    {w8 && <td className="py-1.5 text-right font-mono tabular-nums text-muted">{fmtWrench(r.target)}</td>}
                    {ks.map((k) => <td key={k} className={`py-1.5 text-right font-mono tabular-nums ${k === 'mean' || k === 'value' ? 'font-semibold' : ''}`}>{w8 ? fmtWrench(r.value) : fmt(r[k])}</td>)}
                    {perRow && (() => { const l = limitsOf(r); return <><td className="py-1.5 text-right font-mono tabular-nums text-muted">{fmt(l.limit)}</td><td className="py-1.5 text-right font-mono tabular-nums text-muted">{fmt(l.dev)}</td></> })()}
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
      </div>
    )
  }

  const kindButton = (m: TorqueMode, gid?: string) => {
    const on = formMode === m && !editing && (!gid || formGroup === gid)
    return (
    <Button key={`${gid ?? ''}-${m}`} mutates variant={on ? 'primary' : 'secondary'} icon={PlusIcon} aria-pressed={on}
      className="flex-1 basis-56 !justify-start text-left" onClick={() => openForm(m, gid)}>
      <span className="flex flex-col leading-tight">
        <span className="font-semibold">{m === 'wrench' ? t('torque.addHeads') : t('torque.addSpindles')}{gid && ` · ${groupName(gid)}`}</span>
        <span className="text-xs font-normal opacity-80">{m === 'wrench' ? t('torque.addHeadsHint') : t('torque.addSpindlesHint')}</span>
      </span>
    </Button>
    )
  }
  // In a job with several models, each group gets one button, measured the usual way for its type (heads → wrench).
  const groupMode = (gid: string): TorqueMode => {
    const g = groups.find((x) => x.id === gid)
    return defaultTorqueMode(allTypes?.find((x) => x.id === g?.jobTypeId)?.builtinKey)
  }

  return (
    <section className="card space-y-3" aria-label={t('torque.title')}>
      <h2 className="flex items-center gap-2 font-semibold"><GaugeIcon size={18} className="text-muted" />{t('torque.title')}</h2>
      <p className="text-sm text-muted">{t(multi ? 'torque.helpGroups' : 'torque.helpButtons')}</p>
      {!readOnly && <div className="flex flex-wrap gap-2">{multi ? groups.map((g) => kindButton(groupMode(g.id), g.id)) : <>{kindButton('machine')}{kindButton('wrench')}</>}</div>}

      {!readOnly && formOpen && (
        <form className="space-y-2 rounded-lg border border-border p-3" onSubmit={(e) => { e.preventDefault(); void submit() }}>
          <div className="flex items-start gap-2">
            <div className="mr-auto min-w-0">
              <p className="font-semibold">
                {editing
                  ? t('torque.editing', { n: ofMode(mode).findIndex((r) => r.id === editing.id) + 1 }) + ' · ' + (wrench ? t('torque.headsTitle') : t('torque.spindlesTitle'))
                  : wrench ? t('torque.newHead') : t('torque.newSpindle')}
                {multi && <span className="font-normal text-muted"> · {groupName(group)}</span>}
              </p>
              {!editing && (
                <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm text-muted">
                  {(wrench ? t('torque.stepsHeads') : t('torque.stepsSpindles')).split('|').map((step) => <li key={step}>{step}</li>)}
                </ol>
              )}
            </div>
            <Button type="button" className="shrink-0" onClick={closeForm}>{editing ? t('common.cancel') : t('torque.done')}</Button>
          </div>
          {!wrench && !editing && <SpindleImport existing={ofMode('machine').map((r) => r.spindle)} onImport={importRows} />}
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
            {/* No head picker (1.21) and no separate SN field (1.27): the first field is the spindle's SN.
                Rows saved before with a controller SN keep it; editing one still shows it so it can be cleared. */}
            {editing?.controllerSn && (
              <label className="col-span-1 text-sm sm:col-span-3"><span className="text-muted">{t('torque.controllerSn')}</span>
                <input className="input mt-1 w-full font-mono" value={draft.controllerSn} maxLength={40} onChange={(e) => set('controllerSn', e.target.value)} />
              </label>
            )}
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
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="size-5 accent-[var(--ok-green)]" checked={draft.ok} onChange={(e) => set('ok', e.target.checked)} />
            {t('torque.ok')}
            <span className="font-normal text-muted">· {t('torque.okHint')}</span>
          </label>
          <label className="block text-sm"><span className="text-muted">{t('torque.note')}</span>
            <input className="input mt-1 w-full" value={draft.note} maxLength={300} onChange={(e) => set('note', e.target.value)} />
          </label>
          <datalist id={`torque-serials-${job.id}`}>{serials?.map((s) => <option key={s} value={s} />)}</datalist>
          {warnings.length > 0 && <p className="flex items-center gap-1 text-sm text-warn" role="status"><AlertIcon size={15} />{warnings.map((k) => t(`torque.warn.${k}`)).join(' · ')}</p>}
          {!wrench && limitText(draftLimits) && <p className="text-xs text-muted">{t('torque.limits')}: {limitText(draftLimits)} {t('torque.unit')}</p>}
          {error && <p className="text-sm text-alert" role="alert">{t(`torque.error.${error}`)}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" mutates disabled={saving} icon={editing ? undefined : PlusIcon}>{editing ? t('torque.save') : t('torque.add')}</Button>
            <span className="text-xs text-muted">{t('torque.decimalHint')}</span>
          </div>
        </form>
      )}

      {multi
        ? groups.flatMap((g) => (['wrench', 'machine'] as const).map((m) => { const list = ofMode(m, g.id); return list.length > 0 && table(m, list, g.id) }))
        : <>
          {kindRows('wrench').length > 0 && table('wrench', kindRows('wrench'))}
          {kindRows('machine').length > 0 && table('machine', kindRows('machine'))}
        </>}

      {(rows.length > 0 || formOpen || !!job.torqueTestNote) && (
        <label className="block text-sm">
          <span className="text-muted">{t('torque.conditions')}</span>
          <input className="input mt-1 w-full" key={job.torqueTestNote ?? ''} defaultValue={job.torqueTestNote ?? ''} placeholder={t('torque.conditionsHint')} maxLength={200} disabled={readOnly}
            onBlur={(e) => { const v = e.target.value.trim() || undefined; if (v !== job.torqueTestNote) void repos.jobs.update(job.id, { torqueTestNote: v }) }} />
        </label>
      )}

      <ConfirmDialog open={!!del} danger title={t('torque.deleteTitle')} message={t('torque.deleteMessage', { spindle: del?.spindle || '—' })} confirmLabel={t('common.delete')}
        onCancel={() => setDel(null)} onConfirm={async () => {
          if (del) { await repos.torque.remove(del.id); if (editing?.id === del.id) closeForm() }
          setDel(null)
        }} />
    </section>
  )
}
