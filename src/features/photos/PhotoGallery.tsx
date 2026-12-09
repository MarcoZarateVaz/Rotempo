import { useState } from 'react'
import { PencilIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { Photo } from '../../domain/types'
import { PHOTO_TAGS, type PhotoTag } from '../../domain/photos'
import type { PhotoLinks } from '../../data/repositories/photoRepo'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { downloadBytes } from '../../ui/files'
import { useFormat } from '../../ui/hooks'
import { ShapesOverlay } from './ShapesOverlay'
import { Annotator } from './Annotator'
import { PhotoPicker } from './PhotoPicker'

/** Gallery for any link (job, piece, stage, model, laser mark) with tag filter and zoom. */
export function PhotoGallery({ links, title, defaultTags, noStage }: { links: PhotoLinks; title?: string; defaultTags?: PhotoTag[]; /** Only photos not tied to a stage. */ noStage?: boolean }) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<PhotoTag | ''>('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [key, val] = Object.entries(links).find(([, v]) => v) ?? []
  const photos = useLiveQuery(async () => {
    if (!key || !val) return []
    const rows = await db.photos.where(key).equals(val as string).toArray()
    return rows.filter((p) => !p.deletedAt && !(noStage && p.jobStageId) && Object.entries(links).every(([k, v]) => !v || (p as unknown as Record<string, unknown>)[k] === v)).sort((a, b) => a.createdAt - b.createdAt)
  }, [key, val, JSON.stringify(links), noStage])
  const shown = photos?.filter((p) => !filter || p.tags.includes(filter)) ?? []
  const open = photos?.find((p) => p.id === openId)
  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-semibold">{title ?? t('photos.title')} ({photos?.length ?? 0})</h2>
        <select className="input w-auto" value={filter} onChange={(e) => setFilter(e.target.value as PhotoTag | '')} aria-label={t('photos.filter')}>
          <option value="">{t('common.all')}</option>
          {PHOTO_TAGS.map((tag) => <option key={tag} value={tag}>{t(`photos.tag.${tag}`)}</option>)}
        </select>
      </div>
      <PhotoPicker links={links} defaultTags={defaultTags} />
      {shown.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {shown.map((p) => <Thumb key={p.id} photo={p} onOpen={() => setOpenId(p.id)} />)}
        </ul>
      )}
      {open && <Lightbox photo={open} onClose={() => setOpenId(null)} />}
    </section>
  )
}

function Thumb({ photo, onOpen }: { photo: Photo; onOpen: () => void }) {
  const { t } = useTranslation()
  const url = useBlobUrl(photo.thumb)
  return (
    <li>
      <button type="button" onClick={onOpen} className="group relative block aspect-square w-full overflow-hidden rounded-lg border border-border bg-surface-3 transition-colors hover:border-border-strong">
        {url && <img src={url} alt={photo.caption || photo.tags.map((x) => t(`photos.tag.${x}`)).join(', ') || t('photos.photo')} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none" />}
        {photo.tags[0] && <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-xs text-white">{t(`photos.tag.${photo.tags[0]}`)}</span>}
        {photo.shapes.length > 0 && <span data-annotated className="absolute right-1 top-1 rounded bg-black/70 p-1 text-white" aria-hidden><PencilIcon size={12} /></span>}
      </button>
    </li>
  )
}

function Lightbox({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const url = useBlobUrl(photo.blob)
  const [annotate, setAnnotate] = useState(false)
  const [del, setDel] = useState(false)
  return (
    <Modal open wide title={t('photos.photo')} onClose={onClose}
      footer={<>
        <Button mutates icon={PencilIcon} onClick={() => setAnnotate(true)}>{t('photos.annotate')}</Button>
        {photo.original && <Button onClick={() => downloadBytes(photo.original!, `foto-original-${photo.id.slice(0, 8)}.jpg`)}>{t('photos.downloadOriginal')}</Button>}
        <Button mutates className="!text-alert" onClick={() => setDel(true)}>{t('common.delete')}</Button>
        <Button variant="primary" onClick={onClose}>{t('common.close')}</Button>
      </>}>
      <div className="relative mx-auto" style={{ aspectRatio: `${photo.width}/${photo.height}`, maxHeight: '65vh' }}>
        {url && <img src={url} alt={photo.caption ?? ''} className="h-full w-full object-contain" />}
        <ShapesOverlay shapes={photo.shapes} width={photo.width} height={photo.height} />
      </div>
      <p className="mt-2 text-sm text-muted">{f.dateTime(photo.createdAt)} · {photo.width}×{photo.height}{photo.original ? ` · ${t('photos.hasOriginal')}` : ''}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {PHOTO_TAGS.map((tag) => (
          <label key={tag} className={`min-h-11 inline-flex cursor-pointer items-center rounded-full border-2 px-3 text-sm ${photo.tags.includes(tag) ? 'border-accent bg-accent text-on-accent' : 'border-border'}`}>
            <input type="checkbox" className="sr-only" checked={photo.tags.includes(tag)}
              onChange={(e) => void repos.photos.update(photo.id, { tags: e.target.checked ? [...photo.tags, tag] : photo.tags.filter((x) => x !== tag) })} />
            {t(`photos.tag.${tag}`)}
          </label>
        ))}
      </div>
      <label className="label mt-2">{t('photos.caption')}
        <input className="input mt-1" defaultValue={photo.caption ?? ''} onBlur={(e) => void repos.photos.update(photo.id, { caption: e.target.value || undefined })} />
      </label>
      {annotate && <Annotator photo={photo} open onClose={() => setAnnotate(false)} onSave={(shapes) => { void repos.photos.update(photo.id, { shapes }); setAnnotate(false) }} />}
      <ConfirmDialog open={del} danger title={t('photos.deleteTitle')} message={t('photos.deleteMessage')} confirmLabel={t('common.delete')}
        onCancel={() => setDel(false)} onConfirm={async () => { await repos.photos.remove(photo.id); setDel(false); onClose() }} />
    </Modal>
  )
}
