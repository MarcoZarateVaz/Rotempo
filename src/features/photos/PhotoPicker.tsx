import { useRef, useState } from 'react'
import { CameraIcon, CommentIcon, ImageIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import type { PhotoLinks } from '../../data/repositories/photoRepo'
import { PHOTO_COMMENT_MAX, PHOTO_TAGS, type PhotoTag } from '../../domain/photos'
import { useSettings } from '../../stores/settingsStore'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'

/**
 * Camera or gallery input. A photo just taken (or a single one picked from the gallery) is
 * shown first: confirm it, with an optional comment, or take it again. Several photos picked
 * at once are saved straight away. Photos are compressed and stored only on this device.
 */
export function PhotoPicker({ links, defaultTags = [], big, onAdded }: { links: PhotoLinks; defaultTags?: PhotoTag[]; big?: boolean; onAdded?: () => void }) {
  const { t } = useTranslation()
  const { photoMaxDim, photoQuality, photoKeepOriginal } = useSettings((s) => s.settings)
  const cam = useRef<HTMLInputElement>(null)
  const gal = useRef<HTMLInputElement>(null)
  const [tags, setTags] = useState<PhotoTag[]>(defaultTags)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<{ file: File; from: 'camera' | 'gallery' } | null>(null)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const reset = () => {
    if (cam.current) cam.current.value = ''
    if (gal.current) gal.current.value = ''
  }
  /** Saves the photos; on failure (an image the browser cannot read, storage full) says so. */
  const save = async (files: File[], caption?: string): Promise<boolean> => {
    setBusy(true)
    setError('')
    try {
      for (const f of files) await repos.photos.add(f, links, { maxDim: photoMaxDim, quality: photoQuality, keepOriginal: photoKeepOriginal, tags, caption })
      onAdded?.()
      return true
    } catch (e) {
      console.error(e)
      setError(t('photos.saveError'))
      return false
    } finally {
      setBusy(false)
      reset()
    }
  }
  const picked = (files: FileList | null, from: 'camera' | 'gallery') => {
    if (!files?.length) return
    if (files.length > 1) return void save(Array.from(files))
    setComment('')
    setError('')
    setPreview({ file: files[0]!, from })
  }
  const confirm = async () => {
    if (!preview) return
    // The preview stays open until the photo is stored, so a failed save is never lost silently.
    if (await save([preview.file], comment)) setPreview(null)
  }
  const retake = () => {
    const from = preview?.from
    setPreview(null)
    reset()
    ;(from === 'gallery' ? gal : cam).current?.click()
  }
  const cancel = () => { setPreview(null); reset() }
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
        <Button big={big} mutates variant="primary" icon={CameraIcon} disabled={busy} onClick={() => cam.current?.click()}>{t('photos.camera')}</Button>
        <Button big={big} mutates icon={ImageIcon} disabled={busy} onClick={() => gal.current?.click()}>{t('photos.gallery')}</Button>
        {busy && <span role="status" className="self-center text-sm">{t('common.working')}</span>}
      </div>
      {error && !preview && <p role="alert" className="text-sm text-alert">{error}</p>}
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" aria-label={t('photos.camera')} data-testid="photo-camera-input" onChange={(e) => picked(e.target.files, 'camera')} />
      <input ref={gal} type="file" accept="image/*" multiple className="hidden" aria-label={t('photos.gallery')} data-testid="photo-gallery-input" onChange={(e) => picked(e.target.files, 'gallery')} />
      <Modal open={!!preview} title={t('photos.previewTitle')} onClose={cancel}
        footer={<>
          <Button onClick={cancel}>{t('common.cancel')}</Button>
          <Button icon={preview?.from === 'gallery' ? ImageIcon : CameraIcon} onClick={retake}>{preview?.from === 'gallery' ? t('photos.pickAnother') : t('photos.retake')}</Button>
          <Button variant="primary" mutates disabled={busy} onClick={() => void confirm()}>{busy ? t('common.working') : t('photos.confirm')}</Button>
        </>}>
        {preview && <Preview file={preview.file} />}
        <label className="label mt-3 flex items-center gap-2"><CommentIcon size={16} aria-hidden />{t('photos.commentOptional')}</label>
        <textarea className="input mt-1 min-h-20" value={comment} maxLength={PHOTO_COMMENT_MAX} aria-label={t('photos.comment')}
          placeholder={t('photos.commentHint')} onChange={(e) => setComment(e.target.value)} />
        <p className="text-xs text-muted">{t('photos.commentCount', { n: comment.length, max: PHOTO_COMMENT_MAX })}</p>
        {error && <p role="alert" className="mt-2 text-sm text-alert">{error}</p>}
      </Modal>
    </div>
  )
}

function Preview({ file }: { file: File }) {
  const { t } = useTranslation()
  const url = useBlobUrl(file)
  return (
    <div className="flex justify-center rounded-lg bg-surface-3">
      {url && <img src={url} alt={t('photos.previewTitle')} className="max-h-[50vh] w-auto object-contain" />}
    </div>
  )
}
