import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { newId, now } from '../../data/ids'
import { audit } from '../../data/audit'
import type { Job, JobItem } from '../../domain/types'
import { GaugeIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'
import { Collapsible } from '../../ui/Collapsible'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { SPRINGS, springByKey } from '../../domain/springs'

let queue: Promise<unknown> = Promise.resolve()

/** A head type: the built-in one, or one the user created and named "Cabezal…" / "Head…". */
export const isHeadType = (type?: { builtinKey?: string; name?: string }) =>
  !!type && (type.builtinKey === 'head' || (!type.builtinKey && /cabezal|head|testa/i.test(type.name ?? '')))

const parse = (v: string) => {
  const n = Number(v.trim().replace(',', '.'))
  return v.trim() && Number.isFinite(n) ? n : undefined
}

/**
 * "How they arrived" (1.40, Joker): for each head, by serial number, the torque it came set at and the torque it
 * really gives, before the repair (lb·ft), plus the colour of spring 1 and how many lines spring 2 has. Stored on the job's pieces (JobItem), one row per piece.
 */
export function ArrivalPanel({ job }: { job: Job }) {
  const { t } = useTranslation()
  const f = useFormat()
  const data = useLiveQuery(async () => ({
    type: await db.jobTypes.get(job.jobTypeId),
    items: (await db.jobItems.where('jobId').equals(job.id).toArray()).filter((i) => !i.deletedAt).sort((a, b) => a.createdAt - b.createdAt),
  }), [job.id, job.jobTypeId])
  if (!data || !isHeadType(data.type)) return null
  const rows = Math.max(job.quantity, data.items.length)
  // Saves run one after another, so two boxes left in a row never overwrite each other.
  const save = (i: number, patch: Partial<Pick<JobItem, 'serialNumber' | 'arrivalSet' | 'arrivalReal' | 'spring1Color' | 'spring2Lines'>>) => {
    queue = queue.then(() => write(i, patch)).catch((e) => console.error(e))
    return queue
  }
  const write = async (i: number, patch: Partial<Pick<JobItem, 'serialNumber' | 'arrivalSet' | 'arrivalReal' | 'spring1Color' | 'spring2Lines'>>) => {
    const t0 = now()
    // Read the pieces again: a row typed a moment ago may not be in `data` yet.
    const items = (await db.jobItems.where('jobId').equals(job.id).toArray()).filter((x) => !x.deletedAt).sort((a, b) => a.createdAt - b.createdAt)
    const cur = items[i]
    if (cur) {
      const next = { ...cur, ...patch, updatedAt: t0 }
      if ((Object.keys(patch) as (keyof typeof patch)[]).every((k) => cur[k] === next[k])) return
      await db.jobItems.update(cur.id, { ...patch, updatedAt: t0 })
      await audit(db, 'jobItem', cur.id, 'update', cur, next)
    } else {
      // Missing rows are created in order, so row i is always the i-th piece.
      let created: JobItem | undefined
      for (let k = items.length; k <= i; k++) {
        created = { id: newId(), createdAt: t0 + k, updatedAt: t0, jobId: job.id, ...(k === i ? patch : {}) }
        await db.jobItems.add(created)
      }
      if (created) await audit(db, 'jobItem', created.id, 'create', undefined, created)
    }
  }
  const num = (v?: number) => (v === undefined ? '' : f.number(v))
  const filled = data.items.filter((i) => i.serialNumber || i.arrivalSet !== undefined || i.arrivalReal !== undefined || i.spring1Color || i.spring2Lines !== undefined).length
  // Opens and closes like Stages (1.40, Joker), and sits right under them on the job page (1.50).
  return (
    <Collapsible id="job.arrival" icon={GaugeIcon} title={t('arrival.title')} warn={filled < rows}
      summary={filled < rows ? t('arrival.missing', { n: rows - filled, total: rows }) : t('checklists.progress', { done: filled, total: rows })}>
      <p className="mb-3 text-sm text-muted">{t('arrival.help')}</p>
      <div className="grid grid-cols-[1.5rem_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] items-end gap-2 text-sm">
        <span />
        <span className="label">{t('jobs.serial')}</span>
        <span className="label">{t('arrival.set')}</span>
        <span className="label">{t('arrival.real')}</span>
        {Array.from({ length: rows }, (_, i) => {
          const it = data.items[i]
          return [
            <span key={`n${i}`} className="pb-3 text-muted">{i + 1}</span>,
            <input key={`s${i}`} className="input" aria-label={`${t('jobs.serial')} ${i + 1}`} defaultValue={it?.serialNumber ?? ''}
              onBlur={(e) => void save(i, { serialNumber: e.target.value.trim() || undefined })} />,
            <input key={`a${i}`} className="input" inputMode="decimal" aria-label={`${t('arrival.set')} ${i + 1}`} defaultValue={num(it?.arrivalSet)}
              onBlur={(e) => void save(i, { arrivalSet: parse(e.target.value) })} />,
            <input key={`r${i}`} className="input" inputMode="decimal" aria-label={`${t('arrival.real')} ${i + 1}`} defaultValue={num(it?.arrivalReal)}
              onBlur={(e) => void save(i, { arrivalReal: parse(e.target.value) })} />,
            // Second line of the piece: the springs as they arrived.
            <span key={`n2${i}`} />,
            <div key={`c${i}`} className="col-span-2 mb-2"><span className="text-xs text-muted">{t('arrival.spring1')}</span>
              <SpringPicker label={`${t('arrival.spring1')} ${i + 1}`} value={it?.spring1Color} onPick={(v) => void save(i, { spring1Color: v })} />
            </div>,
            <div key={`l${i}`} className="mb-2"><span className="text-xs text-muted">{t('arrival.spring2')}</span>
              <LinesPicker label={`${t('arrival.spring2')} ${i + 1}`} value={it?.spring2Lines} onPick={(v) => void save(i, { spring2Lines: v })} />
            </div>,
          ]
        })}
      </div>
    </Collapsible>
  )
}

/** Colour of spring 1, from the shop's chart: a swatch with the colour and its kilos (1.40, Joker). */
function SpringPicker({ label, value, onPick }: { label: string; value?: string; onPick: (v: string | undefined) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const cur = springByKey(value)
  const pick = (v: string | undefined) => { onPick(v); setOpen(false) }
  return (
    <>
      <button type="button" className="input mt-1 flex items-center gap-2 text-left" aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {cur ? <>
          <Swatch hex={cur.hex} />
          <span className="min-w-0 flex-1 truncate font-semibold">{t(`springs.${cur.key}`)}</span>
          <span className="font-mono text-sm font-bold">{cur.kg} kg</span>
        </> : value
          ? <span className="min-w-0 flex-1 truncate" title={t('springs.typed')}>{value}</span>
          : <span className="flex-1 text-muted">{t('springs.pick')}</span>}
      </button>
      <Modal open={open} title={t('springs.pickTitle')} onClose={() => setOpen(false)}
        footer={<>{value && <Button onClick={() => pick(undefined)}>{t('springs.clear')}</Button>}<Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button></>}>
        <p className="mb-3 text-sm text-muted">{t('springs.chartHelp')}</p>
        <div className="grid gap-1.5" role="list">
          {SPRINGS.map((s) => (
            <button key={s.key} type="button" role="listitem" aria-pressed={s.key === value} onClick={() => pick(s.key)}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${s.key === value ? 'border-accent bg-accent/10' : 'border-border hover:bg-surface'}`}>
              <Swatch hex={s.hex} big />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t(`springs.${s.key}`)}</span>
                <span className="block font-mono text-xs text-muted">{s.part}</span>
              </span>
              <span className="font-mono text-lg font-bold">{s.kg} kg</span>
            </button>
          ))}
        </div>
      </Modal>
    </>
  )
}

const Swatch = ({ hex, big }: { hex: string; big?: boolean }) => (
  <span aria-hidden className={`${big ? 'h-7 w-7' : 'h-5 w-5'} shrink-0 rounded-full border border-black/30 shadow-inner`} style={{ background: hex }} />
)

/** Usual notches on spring 2 (Joker: normally 3 to 7). Another number can still be typed. */
const LINES = [3, 4, 5, 6, 7]

function LinesPicker({ label, value, onPick }: { label: string; value?: number; onPick: (v: number | undefined) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [other, setOther] = useState('')
  const pick = (v: number | undefined) => { onPick(v); setOpen(false); setOther('') }
  const typed = parse(other)
  return (
    <>
      <button type="button" className="input mt-1 text-left" aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {value === undefined ? <span className="text-muted">{t('springs.pickLines')}</span> : <span className="font-mono font-bold">{value}</span>}
      </button>
      <Modal open={open} title={t('springs.linesTitle')} onClose={() => setOpen(false)}
        footer={<>{value !== undefined && <Button onClick={() => pick(undefined)}>{t('springs.clear')}</Button>}<Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button></>}>
        <div className="grid grid-cols-5 gap-2" role="list">
          {LINES.map((n) => (
            <button key={n} type="button" role="listitem" aria-pressed={n === value} onClick={() => pick(n)}
              className={`rounded-xl border py-4 font-mono text-2xl font-bold ${n === value ? 'border-accent bg-accent/10' : 'border-border hover:bg-surface'}`}>{n}</button>
          ))}
        </div>
        <form className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (typed !== undefined) pick(Math.max(0, Math.round(typed))) }}>
          <label className="label flex-1">{t('springs.otherLines')}
            <input className="input mt-1" inputMode="numeric" value={other} onChange={(e) => setOther(e.target.value)} />
          </label>
          <Button type="submit" disabled={typed === undefined}>{t('common.save')}</Button>
        </form>
      </Modal>
    </>
  )
}
