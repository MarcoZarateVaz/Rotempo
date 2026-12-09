import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { DownloadIcon, PrinterIcon, SpinnerIcon } from '../../ui/icons'
import { exportJobPdf } from './exportJobPdf'

/**
 * Download / Print the job's PDF report in one tap (English, with photos), at any
 * stage of the job. `compact` shows icon-only buttons for the punch board cards.
 */
export function JobPdfButtons({ jobId, title, compact }: { jobId: string; title: string; compact?: boolean }) {
  const { t } = useTranslation()
  const settings = useSettings((s) => s.settings)
  const [busy, setBusy] = useState<'' | 'download' | 'print'>('')
  const [error, setError] = useState(false)
  const run = (mode: 'download' | 'print') => {
    setBusy(mode)
    setError(false)
    exportJobPdf(jobId, mode, { settings, title })
      .catch((e: unknown) => { console.error(e); setError(true) })
      .finally(() => setBusy(''))
  }
  const cls = compact ? 'min-h-14 px-3' : ''
  return (
    <>
      <Button variant={compact ? 'ghost' : 'secondary'} className={cls} disabled={!!busy} icon={busy === 'download' ? SpinnerIcon : DownloadIcon}
        onClick={() => run('download')} aria-label={compact ? `${t('pdf.download')}: ${title}` : undefined} title={t('pdf.download')}>
        {!compact && t('pdf.download')}
      </Button>
      <Button variant={compact ? 'ghost' : 'secondary'} className={cls} disabled={!!busy} icon={busy === 'print' ? SpinnerIcon : PrinterIcon}
        onClick={() => run('print')} aria-label={compact ? `${t('pdf.print')}: ${title}` : undefined} title={t('pdf.print')}>
        {!compact && t('pdf.print')}
      </Button>
      {error && <span role="alert" className="text-sm text-alert">{t('pdf.error')}</span>}
    </>
  )
}
