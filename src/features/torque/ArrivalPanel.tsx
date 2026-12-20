import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { newId, now } from '../../data/ids'
import { audit } from '../../data/audit'
import type { Job, JobItem } from '../../domain/types'
import { GaugeIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'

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
 * really gives, before the repair (lb·ft). Stored on the job's pieces (JobItem), one row per piece.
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
  const save = (i: number, patch: Partial<Pick<JobItem, 'serialNumber' | 'arrivalSet' | 'arrivalReal'>>) => {
    queue = queue.then(() => write(i, patch)).catch((e) => console.error(e))
    return queue
  }
  const write = async (i: number, patch: Partial<Pick<JobItem, 'serialNumber' | 'arrivalSet' | 'arrivalReal'>>) => {
    const t0 = now()
    // Read the pieces again: a row typed a moment ago may not be in `data` yet.
    const items = (await db.jobItems.where('jobId').equals(job.id).toArray()).filter((x) => !x.deletedAt).sort((a, b) => a.createdAt - b.createdAt)
    const cur = items[i]
    if (cur) {
      const next = { ...cur, ...patch, updatedAt: t0 }
      if (JSON.stringify([cur.serialNumber, cur.arrivalSet, cur.arrivalReal]) === JSON.stringify([next.serialNumber, next.arrivalSet, next.arrivalReal])) return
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
  return (
    <section className="card space-y-3" aria-labelledby="arrival-h">
      <h2 id="arrival-h" className="flex items-center gap-2 font-semibold"><GaugeIcon size={18} className="text-muted" />{t('arrival.title')}</h2>
      <p className="text-sm text-muted">{t('arrival.help')}</p>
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
          ]
        })}
      </div>
    </section>
  )
}
