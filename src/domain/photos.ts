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

/**
 * Vector annotations drawn over a photo, in relative coordinates (0..1 of width and height).
 * The photo's pixels are never changed: shapes are drawn on top in the app and burned in for the PDF.
 * `w` is the line width as a share of the photo's long side and `size` the text height
 * (both optional: shapes from before 1.20 use the old defaults).
 */
export type Shape =
  | { kind: 'arrow'; x1: number; y1: number; x2: number; y2: number; color: string; w?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; color: string; w?: number }
  | { kind: 'ellipse'; x1: number; y1: number; x2: number; y2: number; color: string; w?: number }
  | { kind: 'rect'; x1: number; y1: number; x2: number; y2: number; color: string; w?: number }
  | { kind: 'pen'; pts: number[]; color: string; w?: number }
  | { kind: 'text'; x: number; y: number; text: string; color: string; size?: number }

/** Line widths (share of the long side) for the thin / medium / thick choices. */
export const SHAPE_WIDTHS = [0.004, 0.007, 0.012] as const
/** Text heights matching each width choice. */
export const TEXT_SIZES = [0.03, 0.045, 0.065] as const
export const DEFAULT_SHAPE_W = 0.006
export const DEFAULT_TEXT_SIZE = 0.035
/** Longest text on a photo. */
export const SHAPE_TEXT_MAX = 80
/** Colors offered in the editor: yellow, red, green, blue, white, black. */
export const SHAPE_COLORS = ['#FFC21A', '#FF3B3B', '#3CCB7F', '#3D8BFF', '#FFFFFF', '#111111'] as const

/** Arrowhead triangle (pixel coords) for a line ending at (x2, y2), and where the shaft should stop. */
export function arrowHead(x1: number, y1: number, x2: number, y2: number, sw: number) {
  const a = Math.atan2(y2 - y1, x2 - x1)
  const len = Math.hypot(x2 - x1, y2 - y1)
  const h = Math.min(sw * 4.5, len * 0.6)
  const spread = 0.45
  const pts: [number, number][] = [
    [x2, y2],
    [x2 - h * Math.cos(a - spread), y2 - h * Math.sin(a - spread)],
    [x2 - h * Math.cos(a + spread), y2 - h * Math.sin(a + spread)],
  ]
  const back = h * Math.cos(spread) * 0.8
  return { pts, shaftEnd: [x2 - back * Math.cos(a), y2 - back * Math.sin(a)] as [number, number] }
}

/** Smooth path through freehand points (pixel coords), as SVG path data. */
export function penPath(pts: number[], width: number, height: number): string {
  const n = pts.length / 2
  if (n === 0) return ''
  const P = (i: number) => [pts[i * 2]! * width, pts[i * 2 + 1]! * height] as const
  const [x0, y0] = P(0)
  if (n === 1) return `M${x0},${y0} L${x0 + 0.01},${y0}`
  let d = `M${x0},${y0}`
  for (let i = 1; i < n - 1; i++) {
    const [x, y] = P(i)
    const [nx, ny] = P(i + 1)
    d += ` Q${x},${y} ${(x + nx) / 2},${(y + ny) / 2}`
  }
  const [xl, yl] = P(n - 1)
  return d + ` L${xl},${yl}`
}

/** True when the shape has a sensible size (a tap without dragging draws nothing). */
export function shapeIsVisible(s: Shape): boolean {
  switch (s.kind) {
    case 'pen': return s.pts.length >= 4 // a tap leaves one point: no stray dot
    case 'text': return s.text.trim().length > 0
    case 'circle': return s.r > 0.005
    default: return Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 0.01
  }
}
