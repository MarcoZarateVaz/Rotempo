import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { DownloadIcon, ShareIcon, SpinnerIcon } from '../../ui/icons'
import type { Job } from '../../domain/types'
import type { Language } from '../../i18n'
import { buildOrderPdfFile, downloadFile, orderJobIds } from './exportJobPdf'
import { usePdfShare } from './usePdfShare'

/**
 * "PDF of the whole order" (1.33): shown only when other jobs share this job's work order,
 * e.g. 13 spindles and 13 heads entered as two jobs with the same order. English, with photos, like the job's PDF.
 */
/** On the report page it follows the chosen language and photos option. */
export function OrderPdfButtons({ job, lang, includePhotos, onDone }: { job: Job; lang?: Language; includePhotos?: boolean; onDone?: () => void }) {
  const { t } = useTranslation()
  const settings = useSettings((s) => s.settings)
  const ids = useLiveQuery(() => orderJobIds(db, job.orderNumber), [job.orderNumber])
  const [downloading, setDownloading] = useState(false)
  const [failed, setFailed] = useState(false)
  const order = job.orderNumber?.trim() ?? ''
  const share = usePdfShare(order)
  if (!order || !ids || ids.length < 2) return null
  const build = () => buildOrderPdfFile(order, { settings, title: order, lang, includePhotos })
  const busy = downloading || share.busy
  return (
    <div className="flex basis-full flex-wrap items-center gap-2 rounded-lg border border-border p-2" role="group" aria-label={t('pdf.orderPdf', { count: ids.length })}>
      <span className="text-sm font-semibold">{t('pdf.orderPdf', { count: ids.length })}</span>
      <Button disabled={busy} icon={downloading ? SpinnerIcon : DownloadIcon} onClick={() => {
        setDownloading(true); setFailed(false)
        build().then(downloadFile).then(onDone).catch((e: unknown) => { console.error(e); setFailed(true) }).finally(() => setDownloading(false))
      }}>{t('pdf.download')}</Button>
      <Button variant={share.ready ? 'primary' : 'secondary'} disabled={busy} icon={share.busy ? SpinnerIcon : ShareIcon} onClick={() => share.run(build, onDone)}>
        {share.ready ? t('pdf.shareNow') : t('pdf.share')}
      </Button>
      {(failed || share.failed) && <span role="alert" className="text-sm text-alert">{t('pdf.error')}</span>}
    </div>
  )
}
