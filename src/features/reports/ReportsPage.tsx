import { useState } from 'react'
import { ChartIcon, DownloadIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { db } from '../../data/db'
import { useSettings } from '../../stores/settingsStore'
import { fromLocalInput } from '../../domain/time'
import { Button } from '../../ui/Button'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { buildWorkbookTables, exportXlsx, loadReportData, makeCtx } from './reportData'
import { WeekdayHint } from '../../ui/WeekdayHint'

/** Excel export and report header settings (each job keeps its own change history). */
export function ReportsPage() {
  const { t } = useTranslation()
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('nav.reports')}</h1>
      <ExcelExport />
      <p className="text-sm text-muted">{t('reports.pdfHint')}</p>
      <ReportHeader />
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
        <label><span className="label">{t('common.from')}</span><input type="date" className="input mt-1" value={from} onChange={(e) => setFrom(e.target.value)} />
            <WeekdayHint value={from} /></label>
        <label><span className="label">{t('common.to')}</span><input type="date" className="input mt-1" value={to} onChange={(e) => setTo(e.target.value)} />
            <WeekdayHint value={to} /></label>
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
