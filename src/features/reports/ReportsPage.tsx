import { useState } from 'react'
import { ChartIcon, DownloadIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { useSettings } from '../../stores/settingsStore'
import { fromLocalInput } from '../../domain/time'
import { Button } from '../../ui/Button'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { useFormat } from '../../ui/hooks'
import { buildWorkbookTables, exportXlsx, loadReportData, makeCtx } from './reportData'

/** Excel export, report header settings and the global change history. */
export function ReportsPage() {
  const { t } = useTranslation()
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.reports')}</h1>
      <ExcelExport />
      <p className="text-sm text-muted">{t('reports.pdfHint')}</p>
      <ReportHeader />
      <GlobalHistory />
    </div>
  )
}

function ExcelExport() {
  const { t } = useTranslation()
  const company = useSettings((s) => s.settings.dataMode === 'company')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      const data = await loadReportData(db, { from: from ? fromLocalInput(`${from}T00:00`) : undefined, to: to ? fromLocalInput(`${to}T23:59`) : undefined })
      const tables = buildWorkbookTables(data, makeCtx(data, t as never, company))
      await exportXlsx(tables, `rotempo-${new Date().toISOString().slice(0, 10)}.xlsx`)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="card space-y-3">
      <h2 className="flex items-center gap-2 font-semibold"><ChartIcon size={18} className="text-muted" />{t('excel.title')}</h2>
      <p className="text-sm text-muted">{t('excel.help')}</p>
      <div className="flex flex-wrap gap-3">
        <label><span className="label">{t('common.from')}</span><input type="date" className="input mt-1" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label><span className="label">{t('common.to')}</span><input type="date" className="input mt-1" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <Button variant="primary" icon={DownloadIcon} disabled={busy} onClick={() => void run()}>{t('excel.download')}</Button>
    </section>
  )
}

function ReportHeader() {
  const { t } = useTranslation()
  const { settings, update } = useSettings()
  const logo = useBlobUrl(settings.reportLogo)
  if (settings.dataMode !== 'company') return null
  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">{t('reports.header')}</h2>
      <p className="text-sm text-muted">{t('reports.headerHelp')}</p>
      <label className="block max-w-md"><span className="label">{t('reports.companyName')}</span>
        <input className="input mt-1" defaultValue={settings.reportCompanyName ?? ''} onBlur={(e) => void update({ reportCompanyName: e.target.value.trim() || undefined })} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        {logo && <img src={logo} alt={t('reports.logo')} className="h-14 rounded border border-border bg-white p-1" />}
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-border bg-surface-2 px-4">
          {t('reports.chooseLogo')}
          <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void update({ reportLogo: f }) }} />
        </label>
        {logo && <Button variant="ghost" onClick={() => void update({ reportLogo: undefined })}>{t('common.delete')}</Button>}
      </div>
    </section>
  )
}

const PAGE = 50

function GlobalHistory() {
  const { t } = useTranslation()
  const f = useFormat()
  const [entity, setEntity] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const data = useLiveQuery(async () => {
    const all = await db.auditLog.orderBy('at').reverse().toArray()
    const entities = [...new Set(all.map((a) => a.entity))].sort()
    const rows = all.filter((a) => !entity || a.entity === entity)
    return { entities, total: rows.length, rows: rows.slice(0, limit) }
  }, [entity, limit])
  if (!data) return null
  const jobOf = (a: { entity: string; entityId: string; before?: unknown; after?: unknown }) =>
    a.entity === 'job' ? a.entityId : ((a.after ?? a.before) as { jobId?: string } | undefined)?.jobId
  const changed = (b: unknown, a: unknown) => {
    if (!b || !a) return ''
    const before = b as Record<string, unknown>
    const after = a as Record<string, unknown>
    return Object.keys(after).filter((k) => k !== 'updatedAt' && JSON.stringify(before[k]) !== JSON.stringify(after[k])).join(', ')
  }
  return (
    <section className="card">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-semibold">{t('reports.history')}</h2>
        <select className="input w-auto" aria-label={t('reports.filterEntity')} value={entity} onChange={(e) => { setEntity(e.target.value); setLimit(PAGE) }}>
          <option value="">{t('common.all')}</option>
          {data.entities.map((e) => <option key={e} value={e}>{t(`audit.entity.${e}`, { defaultValue: e })}</option>)}
        </select>
      </div>
      {!data.rows.length && <p className="text-muted">{t('reports.noHistory')}</p>}
      <ul className="divide-y divide-border text-sm">
        {data.rows.map((r) => {
          const jobId = jobOf(r)
          return (
            <li key={r.id} className="flex flex-wrap gap-2 py-1.5">
              <span className="tabular-nums text-muted">{f.dateTime(r.at)}</span>
              <span>{t(`audit.entity.${r.entity}`, { defaultValue: r.entity })}</span>
              <b>{t(`audit.action.${r.action}`)}</b>
              {r.action === 'update' && <span className="text-muted">{changed(r.before, r.after)}</span>}
              {jobId && <Link className="ml-auto underline" to={`/admin/jobs/${jobId}`}>{t('reports.openJob')}</Link>}
            </li>
          )
        })}
      </ul>
      {data.total > data.rows.length && <Button className="mt-2" onClick={() => setLimit((l) => l + PAGE)}>{t('reports.more', { count: data.total - data.rows.length })}</Button>}
    </section>
  )
}
