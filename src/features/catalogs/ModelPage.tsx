import { useRef } from 'react'
import { FileIcon, FilePlainIcon, ImageIcon, PlusIcon, StarIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { newId, now } from '../../data/ids'
import type { ModelAttachment } from '../../domain/types'
import { compressImage } from '../../domain/photos'
import { useNames } from '../../ui/useNames'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { downloadBytes } from '../../ui/files'

/** Model catalog page: main photo and documents/diagrams/PDFs. */
export function ModelPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const names = useNames()
  const model = useLiveQuery(() => db.models.get(id), [id])
  const company = useSettings((s) => s.settings.dataMode === 'company')
  if (!model) return null
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{names.jobType(model.jobTypeId)} · {model.name}</h1>
      {company ? (
        <>
          <Attachments modelId={model.id} />
        </>
      ) : <p className="text-muted">{t('models.companyOnly')}</p>}
    </div>
  )
}

function Attachments({ modelId }: { modelId: string }) {
  const { t } = useTranslation()
  const { photoMaxDim, photoQuality } = useSettings((s) => s.settings)
  const input = useRef<HTMLInputElement>(null)
  const items = useLiveQuery(async () => (await db.modelAttachments.where('modelId').equals(modelId).toArray()).filter((a) => !a.deletedAt), [modelId])
  const main = items?.find((a) => a.isMain && a.kind === 'photo') ?? items?.find((a) => a.kind === 'photo')
  const mainUrl = useBlobUrl(main?.blob)
  const add = async (files: FileList | null) => {
    for (const file of Array.from(files ?? [])) {
      const isImg = file.type.startsWith('image/')
      const blob = isImg ? (await compressImage(file, { maxDim: photoMaxDim, quality: photoQuality })).blob : file
      const t0 = now()
      await db.modelAttachments.add({ id: newId(), createdAt: t0, updatedAt: t0, modelId, name: file.name, mime: isImg ? 'image/jpeg' : file.type, blob, kind: isImg ? 'photo' : 'document', isMain: isImg && !main })
    }
    if (input.current) input.current.value = ''
  }
  const setMain = async (a: ModelAttachment) => {
    await db.transaction('rw', db.modelAttachments, async () => {
      for (const x of items ?? []) if (x.isMain) await db.modelAttachments.put({ ...x, isMain: false, updatedAt: now() })
      await db.modelAttachments.put({ ...a, isMain: true, updatedAt: now() })
    })
  }
  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">{t('models.attachments')}</h2>
      <div className="flex flex-wrap gap-4">
        <div className="flex h-48 w-48 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface">
          {mainUrl ? <img src={mainUrl} alt={t('models.mainPhoto')} className="h-full w-full object-contain" /> : <span className="text-sm text-muted">{t('models.noPhoto')}</span>}
        </div>
        <ul className="min-w-60 flex-1 divide-y divide-border">
          {items?.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              {a.kind === 'photo' ? <ImageIcon size={18} className="shrink-0 text-muted" /> : a.mime === 'application/pdf' ? <FileIcon size={18} className="shrink-0 text-alert" /> : <FilePlainIcon size={18} className="shrink-0 text-muted" />}
              <span className="flex-1 truncate">{a.name}</span>
              {a.kind === 'photo' && !a.isMain && <Button variant="ghost" mutates onClick={() => void setMain(a)}>{t('models.setMain')}</Button>}
              {a.isMain && <span className="chip chip-ok"><StarIcon size={12} />{t('models.mainPhoto')}</span>}
              <Button variant="ghost" onClick={() => downloadBytes(a.blob, a.name, a.mime)}>{t('models.open')}</Button>
              <Button variant="ghost" mutates className="!text-alert" onClick={() => void db.modelAttachments.put({ ...a, blob: new Blob(), deletedAt: now(), updatedAt: now() })}>{t('common.delete')}</Button>
            </li>
          ))}
        </ul>
      </div>
      <Button mutates icon={PlusIcon} onClick={() => input.current?.click()}>{t('models.addFiles')}</Button>
      <input ref={input} type="file" multiple accept="image/*,application/pdf,.dwg,.dxf,.doc,.docx,.xls,.xlsx,.txt" className="hidden" aria-label={t('models.addFiles')} onChange={(e) => void add(e.target.files)} />
    </section>
  )
}
