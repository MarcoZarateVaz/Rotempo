import type { RotempoDB } from '../db'
import type { Photo } from '../../domain/types'
import { compressImage, thumbnail } from '../../domain/photos'
import { newId, now } from '../ids'

export type PhotoLinks = Pick<Photo, 'jobId' | 'jobItemId' | 'jobStageId' | 'modelId' | 'laserMarkId' | 'measureId'>

export const createPhotoRepo = (db: RotempoDB) => ({
  /** Stores a photo compressed to the configured size; optionally keeps the original. */
  async add(file: Blob, links: PhotoLinks, opts: { maxDim: number; quality: number; keepOriginal: boolean; tags?: Photo['tags']; caption?: string; shapes?: Photo['shapes'] }): Promise<Photo> {
    const { blob, width, height } = await compressImage(file, { maxDim: opts.maxDim, quality: opts.quality })
    const t = now()
    const photo: Photo = {
      id: newId(), createdAt: t, updatedAt: t, blob, width, height, thumb: await thumbnail(blob),
      original: opts.keepOriginal ? file : undefined, tags: opts.tags ?? [], shapes: opts.shapes ?? [], caption: opts.caption?.trim() || undefined, ...links,
    }
    await db.photos.add(photo)
    return photo
  },
  async update(id: string, patch: Partial<Pick<Photo, 'tags' | 'shapes' | 'caption'>>) {
    const p = await db.photos.get(id)
    if (p) await db.photos.put({ ...p, ...patch, updatedAt: now() })
  },
  async remove(id: string) {
    const p = await db.photos.get(id)
    // Photos are large: really delete the blobs, keep a tombstone for sync/merge.
    if (p) await db.photos.put({ ...p, blob: new Blob(), thumb: new Blob(), original: undefined, deletedAt: now(), updatedAt: now() })
  },
})
