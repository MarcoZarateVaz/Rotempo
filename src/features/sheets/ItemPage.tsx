import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import { resolveFields } from '../../data/repositories/sheetRepo'
import { fieldValue } from '../../domain/sheets'
import { useNames } from '../../ui/useNames'
import { useFormat } from '../../ui/hooks'
import { useSettings } from '../../stores/settingsStore'
import { SheetEditor, useFieldLabel } from './SheetEditor'
import { LaserSection } from './LaserSection'
import { PhotoGallery } from '../photos/PhotoGallery'
import { StatusBadge } from '../../ui/StatusBadge'
import { ItemQr } from '../reports/ItemQr'

/** Piece page: technical sheet, laser marking, photos and serial-number history. */
export function ItemPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const names = useNames()
  const f = useFormat()
  const label = useFieldLabel()
  const company = useSettings((s) => s.settings.dataMode === 'company')
  const data = useLiveQuery(async () => {
    const item = await db.jobItems.get(id)
    if (!item) return null
    const job = await db.jobs.get(item.jobId)
    if (!job) return null
    return {
      item, job,
      fields: await resolveFields(db, job.jobTypeId, job.modelId),
      arrival: await repos.sheets.get(item.id, 'arrival'),
      departure: await repos.sheets.get(item.id, 'departure'),
      specs: job.modelId ? (await db.referenceSpecs.where('modelId').equals(job.modelId).toArray()).filter((s) => !s.deletedAt) : [],
      previous: await repos.sheets.previousConfig(job, item.id),
      history: item.serialNumber ? (await repos.sheets.serialHistory(item.serialNumber)).filter((h) => h.item.id !== item.id) : [],
    }
  }, [id])
  if (data === undefined) return null
  if (!data || !company) return <p>{t('jobs.notFound')}</p>
  const { item, job, fields, previous, history } = data

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <p className="text-sm text-muted"><Link className="underline" to={`/admin/jobs/${job.id}`}>{names.jobTitle(job)}{job.orderNumber ? ` · ${job.orderNumber}` : ''}</Link></p>
          <h1 className="text-2xl font-bold">{item.serialNumber || item.position || t('sheets.piece')}</h1>
          <p className="text-muted">{[names.customer(job.customerId), item.position ? `${t('jobs.position')}: ${item.position}` : ''].filter(Boolean).join(' · ')}</p>
          <div className="mt-2"><StatusBadge job={job} /></div>
        </div>
        <ItemQr item={item} />
      </div>

      {previous && (
        <details className="card">
          <summary className="cursor-pointer font-semibold">{t('sheets.previous', { date: f.date(previous.sheet.updatedAt), serial: previous.item.serialNumber ?? '—' })}</summary>
          <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            {fields.map((fd) => {
              const v = fieldValue(previous.sheet, fd)
              return v === undefined || v === '' ? null : (
                <div key={fd.key} className="flex gap-2"><dt className="text-muted">{label(fd)}:</dt><dd>{typeof v === 'number' ? `${f.number(v)}${fd.type === 'torque' ? ' ' + t(`sheets.unit.${previous.sheet.torqueUnit}`) : ''}` : v}</dd></div>
              )
            })}
          </dl>
        </details>
      )}

      <SheetEditor item={item} customerId={job.customerId} fields={fields} arrival={data.arrival} departure={data.departure} specs={data.specs} />
      <LaserSection item={item} modelId={job.modelId} />
      <PhotoGallery links={{ jobItemId: item.id }} />

      <section className="card">
        <h2 className="mb-2 font-semibold">{t('sheets.history', { serial: item.serialNumber ?? '—' })}</h2>
        {!history.length && <p className="text-muted">{t('sheets.noHistory')}</p>}
        <ul className="divide-y divide-border">
          {history.map((h) => (
            <li key={h.item.id} className="py-2">
              <Link className="font-medium underline" to={`/admin/items/${h.item.id}`}>{f.date(h.job.receivedAt)} · {names.jobTitle(h.job)}{h.job.orderNumber ? ` · ${h.job.orderNumber}` : ''}</Link>
              <p className="text-sm text-muted">
                {[h.departure?.values.adjustedTorque ? `${label(fields.find((x) => x.key === 'adjustedTorque')!)}: ${h.departure.values.adjustedTorque}` : '',
                  h.arrival?.values.damage ? `${t('sheets.field.damage')}: ${h.arrival.values.damage}` : '',
                  h.marks.length ? t('sheets.marksCount', { count: h.marks.length }) : ''].filter(Boolean).join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
