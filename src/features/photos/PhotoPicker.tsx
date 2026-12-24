import { useRef, useState } from 'react'
import { CameraIcon, CommentIcon, ImageIcon, PencilIcon, TrashIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import type { PhotoLinks } from '../../data/repositories/photoRepo'
import { PHOTO_COMMENT_MAX, compressImage, type Crop, type PhotoTag, type Shape } from '../../domain/photos'
import { useSettings } from '../../stores/settingsStore'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { Annotator } from './Annotator'
import { ShapesOverlay } from './ShapesOverlay'
import { CameraCapture } from './CameraCapture'
import { canUseInAppCamera } from './camera'

/** `view`: the picture of the part left by `crop`. The marks are placed on it. */
interface Cropped { crop?: Crop; view?: Blob }
export interface TakenPhoto extends Cropped { file: File; caption: string; shapes: Shape[] }
interface Pending extends Cropped { key: number; file: File; comment: string; shapes: Shape[] }

/**
 * Camera or gallery input. Photos are shown before they are saved: confirm them, each with
 * an optional comment, marks (arrows, circles, pen, text) and a crop, take or pick them again, or
 * drop one from a gallery selection.
 * The camera opens inside the app (see CameraCapture); the phone's camera app is the fallback.
 * Photos are compressed and stored only on this device.
 */
export function PhotoPicker({ links, defaultTags = [], big, onAdded, direct, onTake }: {
  links: PhotoLinks
  defaultTags?: PhotoTag[]
  big?: boolean
  onAdded?: () => void
  /** Starts in the camera, with the gallery inside it, and leaves when it is closed (see TakePhoto). */
  direct?: { title: string; onClose: () => void }
  /** Takes one photo and hands it over instead of storing it. */
  onTake?: (photo: TakenPhoto) => void | Promise<void>
}) {
  const { t } = useTranslation()
  const { photoMaxDim, photoQuality, photoKeepOriginal } = useSettings((s) => s.settings)
  const cam = useRef<HTMLInputElement>(null)
  const gal = useRef<HTMLInputElement>(null)
  const seq = useRef(0)
  // 1.40 (S11): no tag buttons any more; the stage says when a photo was taken. Callers' default tags still apply.
  const tags = defaultTags
  const [busy, setBusy] = useState(false)
  const [from, setFrom] = useState<'camera' | 'gallery'>('camera')
  const [items, setItems] = useState<Pending[]>([])
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [camOpen, setCamOpen] = useState(!!direct)
  const edited = items.find((x) => x.key === editing)
  const reset = () => {
    if (cam.current) cam.current.value = ''
    if (gal.current) gal.current.value = ''
  }
  const picked = (files: FileList | File[] | null, source: 'camera' | 'gallery') => {
    if (!files?.length) return
    setError('')
    setCamOpen(false)
    setFrom(source)
    setItems(Array.from(files).slice(0, onTake ? 1 : undefined).map((file) => ({ key: seq.current++, file, comment: '', shapes: [] })))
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
        if (onTake) await onTake({ file: it.file, caption: it.comment, shapes: it.shapes, crop: it.crop, view: it.view })
        else await repos.photos.add(it.file, links, { maxDim: photoMaxDim, quality: photoQuality, keepOriginal: photoKeepOriginal, tags, caption: it.comment, shapes: it.shapes, crop: it.crop })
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
    // Under the gallery waits the camera, in case nothing is picked.
    if (direct) setCamOpen(true)
    if (from === 'gallery') gal.current?.click()
    else if (!direct) openCamera()
  }
  const cancel = () => { if (busy) return; setItems([]); direct?.onClose() }
  const many = items.length > 1
  return (
    <div className="space-y-2">
      {!direct && <div className="flex flex-wrap gap-2">
        <Button big={big} mutates variant="primary" icon={CameraIcon} disabled={busy} onClick={openCamera}>{t('photos.camera')}</Button>
        <Button big={big} mutates icon={ImageIcon} disabled={busy} onClick={() => gal.current?.click()}>{t('photos.gallery')}</Button>
      </div>}
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" aria-label={t('photos.camera')} data-testid="photo-camera-input" onChange={(e) => picked(e.target.files, 'camera')} />
      <input ref={gal} type="file" accept="image/*" multiple={!onTake} className="hidden" aria-label={t('photos.gallery')} data-testid="photo-gallery-input" onChange={(e) => picked(e.target.files, 'gallery')} />
      {camOpen && <CameraCapture title={direct?.title} onClose={() => { setCamOpen(false); direct?.onClose() }} onGallery={direct && (() => gal.current?.click())}
        onCapture={(file) => { setCamOpen(false); picked([file], 'camera') }}
        onUsePhoneCamera={() => { if (!direct) setCamOpen(false); cam.current?.click() }} />}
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
              <Preview file={it.view ?? it.file} shapes={it.shapes} small={many} />
              <Button mutates icon={PencilIcon} disabled={busy} className="w-full" data-testid="photo-mark"
                onClick={() => setEditing(it.key)}>
                {it.shapes.length || it.crop ? t('photos.edit') : t('photos.markPhoto')}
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
          <Annotator key={edited.key} blob={edited.file} shapes={edited.shapes} crop={edited.crop} open onClose={() => setEditing(null)}
            onSave={async ({ shapes, crop }) => {
              const view = crop && (await compressImage(edited.file, { maxDim: photoMaxDim, quality: photoQuality, crop })).blob
              setItems((s) => s.map((x) => (x.key === edited.key ? { ...x, shapes, crop, view } : x)))
              setEditing(null)
            }} />
        )}
      </Modal>
    </div>
  )
}

/**
 * A "Photo" button's dialog (1.50): straight to the camera, one tap less. Where the camera can't open inside the app,
 * it asks: the phone's camera or the gallery.
 */
export function TakePhoto({ links, title, onClose }: { links: PhotoLinks; title: string; onClose: () => void }) {
  const { t } = useTranslation()
  const [direct] = useState(canUseInAppCamera)
  if (direct) return <PhotoPicker links={links} onAdded={onClose} direct={{ title, onClose }} />
  return (
    <Modal open title={title} onClose={onClose} footer={<Button big onClick={onClose}>{t('common.close')}</Button>}>
      <PhotoPicker big links={links} onAdded={onClose} />
    </Modal>
  )
}

function Preview({ file, shapes, small }: { file: Blob; shapes: Shape[]; small?: boolean }) {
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
