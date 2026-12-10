/** Photo helpers: compression keeps marks and numbers readable (configurable size and quality). */
export interface CompressOptions {
  maxDim: number
  quality: number
}

export function fitWithin(w: number, h: number, maxDim: number): { width: number; height: number } {
  if (w <= maxDim && h <= maxDim) return { width: w, height: h }
  const r = w >= h ? maxDim / w : maxDim / h
  return { width: Math.round(w * r), height: Math.round(h * r) }
}

/** Compresses an image in the browser (canvas → JPEG). Returns the blob and its size. */
export async function compressImage(file: Blob, o: CompressOptions): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(file)
  const { width, height } = fitWithin(bmp.width, bmp.height, o.maxDim)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, width, height)
  bmp.close()
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', o.quality))
  return { blob, width, height }
}

export async function thumbnail(file: Blob, size = 320): Promise<Blob> {
  return (await compressImage(file, { maxDim: size, quality: 0.7 })).blob
}

/** Longest comment on a photo (keeps the PDF tidy). */
export const PHOTO_COMMENT_MAX = 500

export type PhotoTag = 'before' | 'after' | 'damage' | 'marking' | 'evidence'
export const PHOTO_TAGS: PhotoTag[] = ['before', 'after', 'damage', 'marking', 'evidence']

/** Vector annotations drawn over a photo, in relative coordinates (0..1). */
export type Shape =
  | { kind: 'arrow'; x1: number; y1: number; x2: number; y2: number; color: string }
  | { kind: 'circle'; cx: number; cy: number; r: number; color: string }
  | { kind: 'text'; x: number; y: number; text: string; color: string }
