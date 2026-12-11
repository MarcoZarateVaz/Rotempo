import { useRef, useState } from 'react'
import { CameraIcon, CommentIcon, ImageIcon, PencilIcon, TrashIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import type { PhotoLinks } from '../../data/repositories/photoRepo'
import { PHOTO_COMMENT_MAX, PHOTO_TAGS, type PhotoTag, type Shape } from '../../domain/photos'
import { useSettings } from '../../stores/settingsStore'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { Annotator } from './Annotator'
import { ShapesOverlay } from './ShapesOverlay'
import { CameraCapture } from './CameraCapture'
import { canUseInAppCamera } from './camera'

interface Pending { key: number; file: File; comment: string; shapes: Shape[] }

/**
 * Camera or gallery input. Photos are shown before they are saved: confirm them, each with
 * an optional comment and marks (arrows, circles, pen, text), take or pick them again, or
 * drop one from a gallery selection.
 * The camera opens inside the app (see CameraCapture); the phone's camera app is the fallback.
 * Photos are compressed and stored only on this device.
 */
export function PhotoPicker({ links, defaultTags = [], big, onAdded }: { links: PhotoLinks; defaultTags?: PhotoTag[]; big?: boolean; onAdded?: () => void }) {
  const { t } = useTranslation()
  const { photoMaxDim, photoQuality, photoKeepOriginal } = useSettings((s) => s.settings)
  const cam = useRef<HTMLInputElement>(null)
  const gal = useRef<HTMLInputElement>(null)
  const seq = useRef(0)
  const [tags, setTags] = useState<PhotoTag[]>(defaultTags)
  const [busy, setBusy] = useState(false)
  const [from, setFrom] = useState<'camera' | 'gallery'>('camera')
  const [items, setItems] = useState<Pending[]>([])
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [camOpen, setCamOpen] = useState(false)
  const edited = items.find((x) => x.key === editing)
  const reset = () => {
    if (cam.current) cam.current.value = ''
    if (gal.current) gal.current.value = ''
  }
  const picked = (files: FileList | File[] | null, source: 'camera' | 'gallery') => {
    if (!files?.length) return
    setError('')
    setFrom(source)
    setItems(Array.from(files).map((file) => ({ key: seq.current++, file, comment: '', shapes: [] })))
    reset()
  }
  /**
   * Saves the photos in order. The preview stays open until all are stored: if one fails
   * (a file the browser cannot read, storage full) it says so, and the ones already saved
   * leave the list so a retry does not store them twice.
   */
  const confirm = async () => {
    setBusy(true)
    setError('')
    let left = items
    try {
      for (const it of items) {
        await repos.photos.add(it.file, links, { maxDim: photoMaxDim, quality: photoQuality, keepOriginal: photoKeepOriginal, tags, caption: it.comment, shapes: it.shapes })
        left = left.filter((x) => x.key !== it.key)
      }
      setItems([])
      onAdded?.()
    } catch (e) {
      console.error(e)
      setItems(left)
      setError(t('photos.saveError'))
    } finally {
      setBusy(false)
    }
  }
  const openCamera = () => (canUseInAppCamera() ? setCamOpen(true) : cam.current?.click())
  const again = () => {
    setItems([])
    if (from === 'gallery') gal.current?.click()
    else openCamera()
  }
  const cancel = () => { if (!busy) setItems([]) }
  const many = items.length > 1
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('photos.tags')}>
        {PHOTO_TAGS.map((tag) => (
          <label key={tag} className={`min-h-11 inline-flex cursor-pointer items-center rounded-full border-2 px-3 text-sm ${tags.includes(tag) ? 'border-accent bg-accent text-on-accent' : 'border-border'}`}>
            <input type="checkbox" className="sr-only" checked={tags.includes(tag)} onChange={(e) => setTags((s) => (e.target.checked ? [...s, tag] : s.filter((x) => x !== tag)))} />
            {t(`photos.tag.${tag}`)}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button big={big} mutates variant="primary" icon={CameraIcon} disabled={busy} onClick={openCamera}>{t('photos.camera')}</Button>
        <Button big={big} mutates icon={ImageIcon} disabled={busy} onClick={() => gal.current?.click()}>{t('photos.gallery')}</Button>
      </div>
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" aria-label={t('photos.camera')} data-testid="photo-camera-input" onChange={(e) => picked(e.target.files, 'camera')} />
      <input ref={gal} type="file" accept="image/*" multiple className="hidden" aria-label={t('photos.gallery')} data-testid="photo-gallery-input" onChange={(e) => picked(e.target.files, 'gallery')} />
      {camOpen && <CameraCapture onClose={() => setCamOpen(false)}
        onCapture={(file) => { setCamOpen(false); picked([file], 'camera') }}
        onUsePhoneCamera={() => { setCamOpen(false); cam.current?.click() }} />}
      <Modal open={items.length > 0} wide={many} title={many ? t('photos.previewTitleMany', { count: items.length }) : t('photos.previewTitle')} onClose={cancel}
        footer={<>
          <Button disabled={busy} onClick={cancel}>{t('common.cancel')}</Button>
          <Button icon={from === 'gallery' ? ImageIcon : CameraIcon} disabled={busy} onClick={again}>
            {from === 'gallery' ? (many ? t('photos.pickOthers') : t('photos.pickAnother')) : t('photos.retake')}
          </Button>
          <Button variant="primary" mutates disabled={busy} onClick={() => void confirm()}>
            {busy ? t('common.working') : many ? t('photos.confirmMany', { count: items.length }) : t('photos.confirm')}
          </Button>
        </>}>
        <ul className={many ? 'grid gap-4 sm:grid-cols-2' : ''}>
          {items.map((it, i) => (
            <li key={it.key} className="space-y-1" aria-label={t('photos.numbered', { n: i + 1 })}>
              <Preview file={it.file} shapes={it.shapes} small={many} />
              <Button mutates icon={PencilIcon} disabled={busy} className="w-full" data-testid="photo-mark"
                onClick={() => setEditing(it.key)}>
                {it.shapes.length ? t('photos.editMarks') : t('photos.markPhoto')}
              </Button>
              <div className="flex items-center gap-2">
                <label className="label flex flex-1 items-center gap-2" htmlFor={`pc-${it.key}`}>
                  <CommentIcon size={16} aria-hidden />{many ? t('photos.commentFor', { n: i + 1 }) : t('photos.commentOptional')}
                </label>
                {many && (
                  <Button variant="ghost" className="!min-h-9 !px-2 !text-alert" icon={TrashIcon} disabled={busy} aria-label={t('photos.removeFromSelection', { n: i + 1 })}
                    onClick={() => setItems((s) => s.filter((x) => x.key !== it.key))} />
                )}
              </div>
              <textarea id={`pc-${it.key}`} className="input min-h-20" value={it.comment} maxLength={PHOTO_COMMENT_MAX}
                aria-label={many ? t('photos.commentFor', { n: i + 1 }) : t('photos.comment')} placeholder={t('photos.commentHint')}
                onChange={(e) => { const v = e.target.value; setItems((s) => s.map((x) => (x.key === it.key ? { ...x, comment: v } : x))) }} />
              <p className="text-xs text-muted">{t('photos.commentCount', { n: it.comment.length, max: PHOTO_COMMENT_MAX })}</p>
            </li>
          ))}
        </ul>
        {error && <p role="alert" className="mt-2 text-sm text-alert">{error}</p>}
        {edited && (
          <Annotator key={edited.key} blob={edited.file} shapes={edited.shapes} open onClose={() => setEditing(null)}
            onSave={(shapes) => { setItems((s) => s.map((x) => (x.key === edited.key ? { ...x, shapes } : x))); setEditing(null) }} />
        )}
      </Modal>
    </div>
  )
}

function Preview({ file, shapes, small }: { file: File; shapes: Shape[]; small?: boolean }) {
  const { t } = useTranslation()
  const url = useBlobUrl(file)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  return (
    <div className="flex justify-center rounded-lg bg-surface-3">
      <div className="relative">
        {url && <img src={url} alt={t('photos.previewTitle')} className={`${small ? 'max-h-48' : 'max-h-[45vh]'} block w-auto object-contain`}
          onLoad={(e) => setSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} />}
        {size && shapes.length > 0 && <ShapesOverlay shapes={shapes} width={size.width} height={size.height} />}
      </div>
    </div>
  )
}
