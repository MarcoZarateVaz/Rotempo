import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { DownloadIcon, ShareIcon, SpinnerIcon } from '../../ui/icons'
import type { RotempoDB } from '../../data/db'
import { buildJobPdfFile, downloadFile } from './exportJobPdf'
import { usePdfShare } from './usePdfShare'

/**
 * Download / Share the job's PDF report in one tap (English, with photos), at any
 * stage of the job. `compact` shows icon-only buttons for the punch board cards.
 */
export function JobPdfButtons({ jobId, title, compact, db, onDone }: { jobId: string; title: string; compact?: boolean; db?: RotempoDB; /** The PDF was downloaded or shared. */ onDone?: () => void }) {
  const { t } = useTranslation()
  const settings = useSettings((s) => s.settings)
  const [downloading, setDownloading] = useState(false)
  const [failed, setFailed] = useState(false)
  const share = usePdfShare(title)
  const download = () => {
    setDownloading(true)
    setFailed(false)
    buildJobPdfFile(jobId, { settings, title, db })
      .then(downloadFile)
      .then(onDone)
      .catch((e: unknown) => { console.error(e); setFailed(true) })
      .finally(() => setDownloading(false))
  }
  const busy = downloading || share.busy
  const cls = compact ? 'min-h-14 px-3' : ''
  const shareLabel = share.ready ? t('pdf.shareNow') : t('pdf.share')
  return (
    <>
      <Button variant={compact ? 'ghost' : 'secondary'} className={cls} disabled={busy} icon={downloading ? SpinnerIcon : DownloadIcon}
        onClick={download} aria-label={compact ? `${t('pdf.download')}: ${title}` : undefined} title={t('pdf.download')}>
        {!compact && t('pdf.download')}
      </Button>
      <Button variant={share.ready ? 'primary' : compact ? 'ghost' : 'secondary'} className={cls} disabled={busy} icon={share.busy ? SpinnerIcon : ShareIcon}
        onClick={() => share.run(() => buildJobPdfFile(jobId, { settings, title, db }), onDone)}
        aria-label={compact ? `${shareLabel}: ${title}` : undefined} title={shareLabel}>
        {(!compact || share.ready) && shareLabel}
      </Button>
      {(failed || share.failed) && <span role="alert" className="text-sm text-alert">{t('pdf.error')}</span>}
    </>
  )
}
