import { useState } from 'react'
import { BackIcon, DownloadIcon, PrinterIcon, SpinnerIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import i18n, { LANGUAGES, LOCALE_TAG, type Language } from '../../i18n'
import { db } from '../../data/db'
import { useSettings } from '../../stores/settingsStore'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { downloadBytes } from '../../ui/files'
import { buildJobPdf, pdfFileName } from './jobPdf'
import { QrLabel } from './QrLabel'

/** Per-order PDF report (in any of the 3 languages) and printable QR labels for its pieces. */
export function JobReportPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const settings = useSettings((s) => s.settings)
  const names = useNames()
  const [lang, setLang] = useState<Language>(settings.language)
  const [photos, setPhotos] = useState(true)
  const [busy, setBusy] = useState<'' | 'download' | 'print'>('')
  const [error, setError] = useState('')
  const data = useLiveQuery(async () => ({ job: await db.jobs.get(id), items: (await db.jobItems.where('jobId').equals(id).toArray()).filter((i) => !i.deletedAt) }), [id])
  if (!data) return null
  const { job, items } = data
  if (!job) return <p>{t('jobs.notFound')}</p>
  const generate = async (mode: 'download' | 'print') => {
    // Printing opens the PDF in its own tab (the browser's viewer prints it); the tab is
    // opened before the PDF is built so pop-up blockers allow it.
    const tab = mode === 'print' ? window.open('', '_blank') : null
    setBusy(mode)
    setError('')
    try {
      const blob = await buildJobPdf(db, id, { t: i18n.getFixedT(lang) as never, locale: LOCALE_TAG[lang], includePhotos: photos, settings })
      if (mode === 'download') downloadBytes(blob, pdfFileName(job, names.jobTitle(job), lang))
      else {
        const url = URL.createObjectURL(blob)
        if (tab) tab.location.href = url
        else window.open(url, '_blank')
        setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000)
      }
    } catch (e) {
      console.error(e)
      tab?.close()
      setError(t('pdf.error'))
    } finally {
      setBusy('')
    }
  }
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
          <Button variant="primary" big icon={busy === 'download' ? SpinnerIcon : DownloadIcon} disabled={!!busy} onClick={() => void generate('download')}>{busy === 'download' ? t('pdf.generating') : t('pdf.download')}</Button>
          <Button big icon={busy === 'print' ? SpinnerIcon : PrinterIcon} disabled={!!busy} onClick={() => void generate('print')}>{busy === 'print' ? t('pdf.generating') : t('pdf.print')}</Button>
        </div>
        <p className="text-xs text-muted">{t('pdf.printHelp')}</p>
        {error && <p role="alert" className="text-alert">{error}</p>}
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
