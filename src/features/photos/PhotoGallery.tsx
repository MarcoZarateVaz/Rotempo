import { useState } from 'react'
import { CommentIcon, PencilIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { Photo } from '../../domain/types'
import { PHOTO_COMMENT_MAX, type PhotoTag } from '../../domain/photos'
import type { PhotoLinks } from '../../data/repositories/photoRepo'
import { useSettings } from '../../stores/settingsStore'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { downloadBytes } from '../../ui/files'
import { useFormat } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { ShapesOverlay } from './ShapesOverlay'
import { Annotator } from './Annotator'
import { PhotoPicker } from './PhotoPicker'

/** Gallery for any link (job, piece, stage, model) with zoom. Tags and their filter were taken out in 1.40. */
export function PhotoGallery({ links, title, defaultTags, bare }: { links: PhotoLinks; title?: string; defaultTags?: PhotoTag[]; /** Inside a section that already is a card. */ bare?: boolean }) {
  const { t } = useTranslation()
  const [openId, setOpenId] = useState<string | null>(null)
  const [key, val] = Object.entries(links).find(([, v]) => v) ?? []
  const photos = useLiveQuery(async () => {
    if (!key || !val) return []
    const rows = await db.photos.where(key).equals(val as string).toArray()
    return rows.filter((p) => !p.deletedAt && (links.measureId || !p.measureId) && Object.entries(links).every(([k, v]) => !v || (p as unknown as Record<string, unknown>)[k] === v)).sort((a, b) => a.createdAt - b.createdAt)
  }, [key, val, JSON.stringify(links)])
  const shown = photos ?? []
  const open = photos?.find((p) => p.id === openId)
  return (
    <section className={bare ? 'space-y-3' : 'card space-y-3'}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-semibold">{title ?? t('photos.title')} ({photos?.length ?? 0})</h2>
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
        {photo.caption && <span data-commented className="absolute bottom-1 right-1 rounded bg-black/70 p-1 text-white" aria-hidden><CommentIcon size={12} /></span>}
        {photo.shapes.length > 0 && <span data-annotated className="absolute right-1 top-1 rounded bg-black/70 p-1 text-white" aria-hidden><PencilIcon size={12} /></span>}
      </button>
    </li>
  )
}

export function Lightbox({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const url = useBlobUrl(photo.blob)
  const names = useNames()
  const stage = useLiveQuery(() => (photo.jobStageId ? db.jobStages.get(photo.jobStageId) : undefined), [photo.jobStageId])
  const [annotate, setAnnotate] = useState(false)
  const { photoMaxDim, photoQuality } = useSettings((s) => s.settings)
  const [del, setDel] = useState(false)
  return (
    <Modal open wide title={t('photos.photo')} onClose={onClose}
      footer={<>
        <Button mutates icon={PencilIcon} onClick={() => setAnnotate(true)}>{t('photos.edit')}</Button>
        {photo.original && <Button onClick={() => downloadBytes(photo.original!, `foto-original-${photo.id.slice(0, 8)}.jpg`)}>{t('photos.downloadOriginal')}</Button>}
        <Button mutates className="!text-alert" onClick={() => setDel(true)}>{t('common.delete')}</Button>
        <Button variant="primary" onClick={onClose}>{t('common.close')}</Button>
      </>}>
      <div className="relative mx-auto" style={{ aspectRatio: `${photo.width}/${photo.height}`, width: `min(100%, ${(65 * photo.width) / photo.height}vh)` }}>
        {url && <img src={url} alt={photo.caption ?? ''} className="h-full w-full" />}
        <ShapesOverlay shapes={photo.shapes} width={photo.width} height={photo.height} />
      </div>
      <p className="mt-2 text-sm text-muted">{stage ? `${names.stage(stage.stageTemplateId)} · ` : ''}{f.dateTime(photo.createdAt)} · {photo.width}×{photo.height}{photo.original ? ` · ${t('photos.hasOriginal')}` : ''}</p>
      <PhotoComment photo={photo} />
      {annotate && <Annotator {...(photo.full ?? { blob: photo.blob, width: photo.width, height: photo.height })} shapes={photo.shapes} crop={photo.crop} open onClose={() => setAnnotate(false)}
        onSave={async (edit) => { await repos.photos.edit(photo.id, edit, { maxDim: photoMaxDim, quality: photoQuality }); setAnnotate(false) }} />}
      <ConfirmDialog open={del} danger title={t('photos.deleteTitle')} message={t('photos.deleteMessage')} confirmLabel={t('common.delete')}
        onCancel={() => setDel(false)} onConfirm={async () => { await repos.photos.remove(photo.id); setDel(false); onClose() }} />
    </Modal>
  )
}


/** Optional comment on a photo: add, edit or delete it. It prints under the photo in the PDF. */
function PhotoComment({ photo }: { photo: Photo }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)
  const [del, setDel] = useState(false)
  const save = async () => {
    await repos.photos.update(photo.id, { caption: draft?.trim() || undefined })
    setDraft(null)
  }
  return (
    <section className="mt-3 space-y-2" aria-label={t('photos.comment')}>
      <h3 className="flex items-center gap-2 text-sm font-semibold"><CommentIcon size={16} aria-hidden />{t('photos.comment')}</h3>
      {draft !== null ? (
        <>
          <textarea className="input min-h-24" value={draft} maxLength={PHOTO_COMMENT_MAX} autoFocus aria-label={t('photos.comment')}
            placeholder={t('photos.commentHint')} onChange={(e) => setDraft(e.target.value)} />
          <p className="text-xs text-muted">{t('photos.commentCount', { n: draft.length, max: PHOTO_COMMENT_MAX })}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" mutates onClick={() => void save()}>{t('common.save')}</Button>
            <Button onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
          </div>
        </>
      ) : photo.caption ? (
        <>
          <p className="whitespace-pre-wrap break-words rounded-lg bg-surface-3 p-3">{photo.caption}</p>
          <div className="flex flex-wrap gap-2">
            <Button mutates icon={PencilIcon} onClick={() => setDraft(photo.caption ?? '')}>{t('photos.editComment')}</Button>
            <Button mutates className="!text-alert" onClick={() => setDel(true)}>{t('photos.deleteComment')}</Button>
          </div>
        </>
      ) : (
        <Button mutates icon={CommentIcon} onClick={() => setDraft('')}>{t('photos.addComment')}</Button>
      )}
      <ConfirmDialog open={del} danger title={t('photos.deleteComment')} message={t('photos.deleteCommentMessage')} confirmLabel={t('common.delete')}
        onCancel={() => setDel(false)} onConfirm={async () => { await repos.photos.update(photo.id, { caption: undefined }); setDel(false) }} />
    </section>
  )
}
