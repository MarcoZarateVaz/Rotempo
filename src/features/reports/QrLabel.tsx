import { useEffect, useState } from 'react'
import { itemLink, qrDataUrl } from './qr'

export interface LabelInfo { itemId: string; serial?: string; order?: string; title: string; position?: string }

/** One printable label: QR plus readable serial / order / model. */
export function QrLabel({ info }: { info: LabelInfo }) {
  const [src, setSrc] = useState<string>()
  useEffect(() => { void qrDataUrl(itemLink(info.itemId)).then(setSrc) }, [info.itemId])
  return (
    <div className="qr-label flex items-center gap-3 rounded-lg border border-border bg-white p-2 text-black">
      {src && <img src={src} alt="QR" className="h-24 w-24" />}
      <div className="min-w-0 text-sm leading-tight">
        <p className="text-base font-bold">{info.serial || '—'}</p>
        {info.order && <p>{info.order}</p>}
        <p className="truncate">{info.title}</p>
        {info.position && <p>{info.position}</p>}
      </div>
    </div>
  )
}
