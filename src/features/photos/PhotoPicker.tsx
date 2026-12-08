import { useRef, useState } from 'react'
import { CameraIcon, ImageIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import type { PhotoLinks } from '../../data/repositories/photoRepo'
import { PHOTO_TAGS, type PhotoTag } from '../../domain/photos'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'

/** Camera or gallery input. Photos are compressed and stored only on this device. */
export function PhotoPicker({ links, defaultTags = [], big, onAdded }: { links: PhotoLinks; defaultTags?: PhotoTag[]; big?: boolean; onAdded?: () => void }) {
  const { t } = useTranslation()
  const { photoMaxDim, photoQuality, photoKeepOriginal } = useSettings((s) => s.settings)
  const cam = useRef<HTMLInputElement>(null)
  const gal = useRef<HTMLInputElement>(null)
  const [tags, setTags] = useState<PhotoTag[]>(defaultTags)
  const [busy, setBusy] = useState(false)
  const add = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      for (const f of Array.from(files)) await repos.photos.add(f, links, { maxDim: photoMaxDim, quality: photoQuality, keepOriginal: photoKeepOriginal, tags })
      onAdded?.()
    } finally {
      setBusy(false)
      if (cam.current) cam.current.value = ''
      if (gal.current) gal.current.value = ''
    }
  }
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
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" aria-label={t('photos.camera')} onChange={(e) => void add(e.target.files)} />
      <input ref={gal} type="file" accept="image/*" multiple className="hidden" aria-label={t('photos.gallery')} data-testid="photo-gallery-input" onChange={(e) => void add(e.target.files)} />
    </div>
  )
}
