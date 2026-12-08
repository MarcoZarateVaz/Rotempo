import { useTranslation } from 'react-i18next'
import { PrinterIcon } from '../../ui/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import type { JobItem } from '../../domain/types'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { QrLabel } from './QrLabel'

/** QR label for the piece, printable on its own. */
export function ItemQr({ item }: { item: JobItem }) {
  const { t } = useTranslation()
  const names = useNames()
  const job = useLiveQuery(() => db.jobs.get(item.jobId), [item.jobId])
  if (!job) return null
  return (
    <section className="card">
      <h2 className="mb-2 font-semibold">{t('qr.title')}</h2>
      <div className="print-area max-w-xs">
        <QrLabel info={{ itemId: item.id, serial: item.serialNumber, order: job.orderNumber, title: names.jobTitle(job), position: item.position }} />
      </div>
      <p className="mt-2 text-sm text-muted">{t('qr.help')}</p>
      <Button className="mt-2" icon={PrinterIcon} onClick={() => window.print()}>{t('qr.print')}</Button>
    </section>
  )
}
