import type { RotempoDB } from '../db'
import type { Photo } from '../../domain/types'
import { compressImage, sameCrop, thumbnail, type Crop } from '../../domain/photos'
import { newId, now } from '../ids'

export type PhotoLinks = Pick<Photo, 'jobId' | 'jobItemId' | 'jobStageId' | 'modelId' | 'laserMarkId' | 'measureId'>

export const createPhotoRepo = (db: RotempoDB) => ({
  /** Stores a photo compressed to the configured size; optionally keeps the original. */
  async add(file: Blob, links: PhotoLinks, opts: { maxDim: number; quality: number; keepOriginal: boolean; tags?: Photo['tags']; caption?: string; shapes?: Photo['shapes']; crop?: Crop }): Promise<Photo> {
    const size = { maxDim: opts.maxDim, quality: opts.quality }
    const whole = await compressImage(file, size)
    // Cut from the file itself: the part keeps all the detail the camera gave.
    const { blob, width, height } = opts.crop ? await compressImage(file, { ...size, crop: opts.crop }) : whole
    const t = now()
    const photo: Photo = {
      id: newId(), createdAt: t, updatedAt: t, blob, width, height, thumb: await thumbnail(blob),
      original: opts.keepOriginal ? file : undefined, ...(opts.crop ? { crop: opts.crop, full: whole } : {}), tags: opts.tags ?? [], shapes: opts.shapes ?? [], caption: opts.caption?.trim() || undefined, ...links,
    }
    await db.photos.add(photo)
    return photo
  },
  async update(id: string, patch: Partial<Pick<Photo, 'tags' | 'caption'>>) {
    const p = await db.photos.get(id)
    if (p) await db.photos.put({ ...p, ...patch, updatedAt: now() })
  },
  /** Saves what the photo editor changed. The whole photo is kept when it is cropped, and `crop` undefined brings it back. */
  async edit(id: string, { shapes, crop }: { shapes: Photo['shapes']; crop?: Crop }, size: { maxDim: number; quality: number }) {
    const p = await db.photos.get(id)
    if (!p) return
    let picture: Partial<Photo> = {}
    if (!sameCrop(crop, p.crop)) {
      const full = p.full ?? { blob: p.blob, width: p.width, height: p.height }
      const part = crop ? await compressImage(p.original ?? full.blob, { ...size, crop }) : full
      picture = { ...part, thumb: await thumbnail(part.blob), crop, full: crop && full }
    }
    // Read again: the comment may have changed while the picture was made.
    const cur = await db.photos.get(id)
    if (cur && !cur.deletedAt) await db.photos.put({ ...cur, ...picture, shapes, updatedAt: now() })
  },
  async remove(id: string) {
    const p = await db.photos.get(id)
    // Photos are large: really delete the blobs, keep a tombstone for sync/merge.
    if (p) await db.photos.put({ ...p, blob: new Blob(), thumb: new Blob(), original: undefined, full: undefined, deletedAt: now(), updatedAt: now() })
  },
})
