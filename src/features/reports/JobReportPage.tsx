import { useState } from 'react'
import { BackIcon, DownloadIcon, PrinterIcon, ShareIcon, SpinnerIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { LANGUAGES, type Language } from '../../i18n'
import { db } from '../../data/db'
import { useSettings } from '../../stores/settingsStore'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { DEFAULT_PDF_LANGUAGE, buildJobPdfFile, downloadFile } from './exportJobPdf'
import { usePdfShare } from './usePdfShare'
import { QrLabel } from './QrLabel'
import { OrderPdfButtons } from './OrderPdfButtons'

/** Per-order PDF report (in any of the 3 languages) and printable QR labels for its pieces. */
export function JobReportPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const settings = useSettings((s) => s.settings)
  const names = useNames()
  const [lang, setLang] = useState<Language>(DEFAULT_PDF_LANGUAGE)
  const [photos, setPhotos] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState('')
  const job0 = useLiveQuery(() => db.jobs.get(id), [id])
  const share = usePdfShare(job0 ? names.jobTitle(job0) : '')
  const data = useLiveQuery(async () => ({ job: await db.jobs.get(id), items: (await db.jobItems.where('jobId').equals(id).toArray()).filter((i) => !i.deletedAt) }), [id])
  if (!data) return null
  const { job, items } = data
  if (!job) return <p>{t('jobs.notFound')}</p>
  const opts = { lang, includePhotos: photos, settings, title: names.jobTitle(job) }
  const download = async () => {
    setDownloading(true)
    setError('')
    try {
      downloadFile(await buildJobPdfFile(id, opts))
    } catch (e) {
      console.error(e)
      setError(t('pdf.error'))
    } finally {
      setDownloading(false)
    }
  }
  const busy = downloading || share.busy
  return (
    <div className="space-y-4">
      <Link to={`/admin/jobs/${id}`} className="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted hover:text-text"><BackIcon size={16} className="transition-transform group-hover:-translate-x-0.5" />{names.jobTitle(job)}</Link>
      <h1 className="text-2xl font-bold">{t('reports.pdf')}</h1>
      <section className="card space-y-3">
        <label className="block max-w-xs"><span className="label">{t('pdf.language')}</span>
          <select className="input mt-1" value={lang} onChange={(e) => setLang(e.target.value as Language)}>
            {LANGUAGES.map((l) => <option key={l} value={l}>{t(`lang.${l}`)}</option>)}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={photos} onChange={(e) => setPhotos(e.target.checked)} />{t('pdf.includePhotos')}</label>
        <p className="text-sm text-muted">{t('pdf.help')}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" big icon={downloading ? SpinnerIcon : DownloadIcon} disabled={busy} onClick={() => void download()}>{downloading ? t('pdf.generating') : t('pdf.download')}</Button>
          <Button variant={share.ready ? 'primary' : 'secondary'} big icon={share.busy ? SpinnerIcon : ShareIcon} disabled={busy}
            onClick={() => share.run(() => buildJobPdfFile(id, opts))}>{share.busy ? t('pdf.generating') : share.ready ? t('pdf.shareNow') : t('pdf.share')}</Button>
        </div>
        <OrderPdfButtons job={job} lang={lang} includePhotos={photos} />
        <p className="text-xs text-muted">{t('pdf.shareHelp')}</p>
        {(error || share.failed) && <p role="alert" className="text-alert">{error || t('pdf.error')}</p>}
      </section>
      {items.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">{t('qr.labels')}</h2>
          <div className="print-area grid gap-2 sm:grid-cols-2 print:grid-cols-2">
            {items.map((it) => <QrLabel key={it.id} info={{ itemId: it.id, serial: it.serialNumber, order: job.orderNumber, title: names.jobTitle(job), position: it.position }} />)}
          </div>
          <Button className="mt-3" icon={PrinterIcon} onClick={() => window.print()}>{t('qr.printAll')}</Button>
        </section>
      )}
    </div>
  )
}
