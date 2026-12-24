/** Photo helpers: compression keeps marks and numbers readable (configurable size and quality). */
export interface CompressOptions {
  maxDim: number
  quality: number
  /** Only this part of the image. */
  crop?: Crop
}

/** A part of a photo, in shares (0..1) of the whole photo's width and height. */
export interface Crop { x: number; y: number; w: number; h: number }
export const WHOLE: Crop = { x: 0, y: 0, w: 1, h: 1 }
export const sameCrop = (a: Crop = WHOLE, b: Crop = WHOLE) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h

/** Size in pixels of a part of a photo width×height. */
export const cropSize = (c: Crop, width: number, height: number) => ({ width: Math.max(1, Math.round(c.w * width)), height: Math.max(1, Math.round(c.h * height)) })

/** Smallest side of a crop, as a share of the photo. */
export const CROP_MIN = 0.08

/** What is dragged of a crop: a corner or side by its compass point, or all of it. */
export type CropHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw' | 'all'

/** The crop after dragging `handle` by (dx, dy): it stays on the photo, and never gets too small to pick. */
export function dragCrop(c: Crop, handle: CropHandle, dx: number, dy: number): Crop {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
  if (handle === 'all') return { ...c, x: clamp(c.x + dx, 0, 1 - c.w), y: clamp(c.y + dy, 0, 1 - c.h) }
  let [l, t, r, b] = [c.x, c.y, c.x + c.w, c.y + c.h]
  if (handle.includes('w')) l = clamp(l + dx, 0, r - CROP_MIN)
  if (handle.includes('e')) r = clamp(r + dx, l + CROP_MIN, 1)
  if (handle.includes('n')) t = clamp(t + dy, 0, b - CROP_MIN)
  if (handle.includes('s')) b = clamp(b + dy, t + CROP_MIN, 1)
  return { x: l, y: t, w: r - l, h: b - t }
}

export function fitWithin(w: number, h: number, maxDim: number): { width: number; height: number } {
  if (w <= maxDim && h <= maxDim) return { width: w, height: h }
  const r = w >= h ? maxDim / w : maxDim / h
  return { width: Math.round(w * r), height: Math.round(h * r) }
}

/** Compresses an image, or a part of it, in the browser (canvas → JPEG). Returns the blob and its size. */
export async function compressImage(file: Blob, o: CompressOptions): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(file)
  const c = o.crop ?? WHOLE
  const part = cropSize(c, bmp.width, bmp.height)
  const { width, height } = fitWithin(part.width, part.height, o.maxDim)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, c.x * bmp.width, c.y * bmp.height, c.w * bmp.width, c.h * bmp.height, 0, 0, width, height)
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
  | { kind: 'pen'; pts: number[]; color: string; w?: number; tip?: PenTip }
  | { kind: 'text'; x: number; y: number; text: string; color: string; size?: number }
  | Dim

/**
 * How a dimension shows where it starts and ends (1.60): a bar across each end, guides from each point to a line set apart
 * from the piece, or dots. Without it, arrowheads, as those from before.
 */
export type DimStyle = 'bars' | 'guides' | 'dots'

/** A dimension: a line from one point to another and the measured value in the middle. */
export interface Dim { kind: 'dim'; style?: DimStyle; x1: number; y1: number; x2: number; y2: number; text: string; color: string; w?: number; size?: number }

/** What a stroke is drawn with (1.60); without it, the pencil. The highlighter lets the photo show through. */
export type PenTip = 'marker' | 'glow'
/** How much wider than the pencil each pen draws, for the same thickness picked. */
export const penScale = (tip?: PenTip) => (tip === 'glow' ? 4 : tip === 'marker' ? 2 : 1)
export const GLOW_ALPHA = 0.45

/** Gives the width of a text, in pixels, in the font marks are drawn with. */
export type MeasureText = (text: string, fontPx: number) => number

/**
 * Thickness picked in the editor, from 1 to 100 %, as a line width and as a text height (shares of the long side). Each
 * step grows by the same proportion, so the difference is seen alike among thin and thick lines. 50 % is the middle one.
 */
export const THICKNESS_START = 50
const WIDTHS = [0.0025, 0.02] as const
const HEIGHTS = [0.02, 0.1] as const
const grow = ([min, max]: readonly [number, number], pct: number) => min * (max / min) ** (pct / 100)
const pctOf = ([min, max]: readonly [number, number], v: number) => Math.min(100, Math.max(1, Math.round((100 * Math.log(v / min)) / Math.log(max / min))))
export const lineWidth = (pct: number, tip?: PenTip) => grow(WIDTHS, pct) * penScale(tip)
export const textHeight = (pct: number) => grow(HEIGHTS, pct)
/** The thickness a mark already has. */
export const thicknessOf = (s: Shape) => (s.kind === 'text'
  ? pctOf(HEIGHTS, s.size ?? DEFAULT_TEXT_SIZE)
  : pctOf(WIDTHS, (s.w ?? DEFAULT_SHAPE_W) / penScale(s.kind === 'pen' ? s.tip : undefined)))
/** The same mark, thicker or thinner. */
export function withThickness(s: Shape, pct: number): Shape {
  if (s.kind === 'text') return { ...s, size: textHeight(pct) }
  if (s.kind === 'dim') return { ...s, w: lineWidth(pct), size: textHeight(pct) }
  return { ...s, w: lineWidth(pct, s.kind === 'pen' ? s.tip : undefined) }
}
export const DEFAULT_SHAPE_W = 0.006
export const DEFAULT_TEXT_SIZE = 0.035
/** Longest text on a photo. */
export const SHAPE_TEXT_MAX = 80
/** Longest value on a dimension. */
export const DIM_TEXT_MAX = 20
/** Colors offered in the editor: yellow, red, green, blue, white, black. */
export const SHAPE_COLORS = ['#FFC21A', '#FF3B3B', '#3CCB7F', '#3D8BFF', '#FFFFFF', '#111111'] as const

/** Arrowhead triangle (pixel coords) for a line ending at (x2, y2), and where the shaft should stop. `share` caps the head's part of the line. */
export function arrowHead(x1: number, y1: number, x2: number, y2: number, sw: number, share = 0.6) {
  const a = Math.atan2(y2 - y1, x2 - x1)
  const len = Math.hypot(x2 - x1, y2 - y1)
  const h = Math.min(sw * 4.5, len * share)
  const spread = 0.45
  const pts: [number, number][] = [
    [x2, y2],
    [x2 - h * Math.cos(a - spread), y2 - h * Math.sin(a - spread)],
    [x2 - h * Math.cos(a + spread), y2 - h * Math.sin(a + spread)],
  ]
  const back = h * Math.cos(spread) * 0.8
  return { pts, shaftEnd: [x2 - back * Math.cos(a), y2 - back * Math.sin(a)] as [number, number] }
}

type Pt = [number, number]
const seg = (a: Pt, b: Pt) => `M${a.join(',')} L${b.join(',')}`

/**
 * Everything needed to draw a dimension, in pixels of a photo width×height: its line, the other strokes and the solid
 * parts, by its style. The value sits on the middle of the line, upright. When the line is so short that the value would
 * hide it, the value goes beside the middle instead, on a side where it fits.
 */
export function dimLayout(s: Dim, width: number, height: number, measure: MeasureText) {
  const L = Math.max(width, height)
  const sw = (s.w ?? DEFAULT_SHAPE_W) * L
  const fs = (s.size ?? DEFAULT_TEXT_SIZE) * L
  let [x1, y1, x2, y2] = [s.x1 * width, s.y1 * height, s.x2 * width, s.y2 * height]
  const len = Math.hypot(x2 - x1, y2 - y1)
  const [ux, uy] = len ? [(x2 - x1) / len, (y2 - y1) / len] : [1, 0]
  /** To the right of the line, or above it when it lies flat. */
  const up = Math.abs(uy) > Math.abs(ux) ? (uy < 0 ? 1 : -1) : (ux < 0 ? 1 : -1)
  const beside = ([x, y]: Pt, d: number): Pt => [x - uy * d, y + ux * d]
  const inside = ([x, y]: Pt) => x >= 0 && x <= width && y >= 0 && y <= height
  let ends: [Pt, Pt] = [[x1, y1], [x2, y2]]
  let line = ends
  let strokes = ''
  let solid = ''
  /** What the ends take to each side of the line, which a value beside it has to clear. */
  let reach = sw * 1.6
  let side = up
  if (s.style === 'bars') {
    const bar = Math.max(sw * 4.5, fs * 0.65)
    strokes = ends.map((p) => seg(beside(p, bar), beside(p, -bar))).join(' ')
    reach = bar
  } else if (s.style === 'dots') {
    const r = sw * 1.9
    solid = ends.map(([x, y]) => `M${x - r},${y} a${r},${r} 0 1,0 ${r * 2},0 a${r},${r} 0 1,0 ${-r * 2},0 Z`).join(' ')
  } else if (s.style === 'guides') {
    // The line runs clear of the piece, away from the middle of the photo while it fits there; a guide joins each end to its point.
    const off = Math.max(fs * 1.5, sw * 8)
    const over = sw * 2.5
    const mid: Pt = [(x1 + x2) / 2, (y1 + y2) / 2]
    const away = -uy * (mid[0] - width / 2) + ux * (mid[1] - height / 2)
    const fits = (k: number) => ends.every((p) => inside(beside(p, (off + fs * 0.7) * k)))
    side = Math.abs(away) < L * 0.02 ? up : Math.sign(away)
    if (!fits(side) && fits(-side)) side = -side
    line = ends.map((p) => beside(p, off * side)) as [Pt, Pt]
    strokes = ends.map((p) => seg(p, beside(p, (off + over) * side))).join(' ')
    reach = over
  } else {
    const heads = [arrowHead(x2, y2, x1, y1, sw, 0.3), arrowHead(x1, y1, x2, y2, sw, 0.3)]
    line = heads.map((h) => h.shaftEnd) as [Pt, Pt]
    solid = heads.map((h) => `M${h.pts.map((p) => p.join(',')).join(' L')} Z`).join(' ')
  }
  const drawn = { sw, line, strokes, solid }
  if (s.style === 'guides') { ends = line; [[x1, y1], [x2, y2]] = ends }
  // Left out of a cropped photo: its value must not come back at the edge.
  const outside = Math.max(x1, x2) < 0 || Math.min(x1, x2) > width || Math.max(y1, y2) < 0 || Math.min(y1, y2) > height
  if (!s.text || outside) return { ...drawn, label: null }
  const w = measure(s.text, fs) + fs * 0.7
  const h = fs * 1.35
  let [cx, cy] = [(x1 + x2) / 2, (y1 + y2) / 2]
  // How much of the line the value covers when centered on it.
  const covered = Math.min(ux ? w / Math.abs(ux) : Infinity, uy ? h / Math.abs(uy) : Infinity)
  if (covered + Math.min(sw * 4.5, len * 0.3) * 3 > len) {
    // Clear of the ends: half the box seen from the line, plus what they reach.
    const off = (w / 2) * Math.abs(uy) + (h / 2) * Math.abs(ux) + reach + sw
    const fits = (k: number) => {
      const [x, y] = beside([cx, cy], off * k)
      return x - w / 2 >= 0 && x + w / 2 <= width && y - h / 2 >= 0 && y + h / 2 <= height
    }
    if (!fits(side) && fits(-side)) side = -side
    ;[cx, cy] = beside([cx, cy], off * side)
  }
  // Near the edge the value stays whole on the photo.
  cx = w >= width ? width / 2 : Math.min(width - w / 2, Math.max(w / 2, cx))
  cy = Math.min(height - h / 2, Math.max(h / 2, cy))
  return { ...drawn, label: { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy, fs } }
}

/** What a tap at (px, py) takes of a dimension: its value, one of its ends (the nearest), or nothing. */
export function dimPart(s: Dim, px: number, py: number, width: number, height: number, tol: number, measure: MeasureText): 'label' | 'start' | 'end' | null {
  const { label: b } = dimLayout(s, width, height, measure)
  const d1 = Math.hypot(px - s.x1 * width, py - s.y1 * height)
  const d2 = Math.hypot(px - s.x2 * width, py - s.y2 * height)
  const d = Math.min(d1, d2)
  const end = d1 < d2 ? 'start' : 'end'
  if (d <= tol * 0.5) return end
  // The value is small for a fingertip: a little around it counts too.
  const pad = tol * 0.35
  if (b && px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad) return 'label'
  return d <= tol ? end : null
}

/** The dimension with one end shifted by (dx, dy), kept on the photo. The other end does not move. */
export function moveDimEnd(s: Dim, end: 'start' | 'end', dx: number, dy: number): Dim {
  const on = (v: number) => Math.min(1, Math.max(0, v))
  return end === 'start' ? { ...s, x1: on(s.x1 + dx), y1: on(s.y1 + dy) } : { ...s, x2: on(s.x2 + dx), y2: on(s.y2 + dy) }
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

/**
 * Outline of a mark (all but text) in pixels, as SVG path data for the app and the PDF alike. An arrow is a solid that
 * widens from its tail to its head (`solid`); the rest are lines of width `sw`.
 */
export function markPath(s: Exclude<Shape, { kind: 'text' }>, width: number, height: number): { d: string; sw: number; solid: boolean } {
  const sw = (s.w ?? DEFAULT_SHAPE_W) * Math.max(width, height)
  const poly = (pts: [number, number][]) => `M${pts.map((p) => p.join(',')).join(' L')} Z`
  const oval = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx},${cy} a${rx},${ry} 0 1,0 ${rx * 2},0 a${rx},${ry} 0 1,0 ${-rx * 2},0 Z`
  if (s.kind === 'pen') return { d: penPath(s.pts, width, height), sw, solid: false }
  if (s.kind === 'circle') { const r = s.r * Math.max(width, height); return { d: oval(s.cx * width, s.cy * height, r, r), sw, solid: false } }
  const [x1, y1, x2, y2] = [s.x1 * width, s.y1 * height, s.x2 * width, s.y2 * height]
  if (s.kind === 'ellipse') return { d: oval((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2), sw, solid: false }
  if (s.kind === 'rect') return { d: poly([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]), sw, solid: false }
  if (s.kind === 'dim') {
    const { line, strokes, solid } = dimLayout({ ...s, text: '' }, width, height, () => 0)
    return { d: `${seg(...line)} ${strokes} ${solid}`, sw, solid: false }
  }
  const { pts, shaftEnd } = arrowHead(x1, y1, x2, y2, sw)
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const [nx, ny] = [-(y2 - y1) / len, (x2 - x1) / len]
  const at = ([x, y]: [number, number], k: number): [number, number] => [x + nx * sw * k, y + ny * sw * k]
  // Tail, one side up to the head, around its tip, and back down the other side.
  return { d: poly([at([x1, y1], 0.12), at(shaftEnd, 0.5), pts[2]!, pts[0]!, pts[1]!, at(shaftEnd, -0.5), at([x1, y1], -0.12)]), sw: sw * 0.45, solid: true }
}

/** Under every mark, so that it stands out on any photo: a soft shadow and a thin edge. Widths are added to the mark's own. */
export const MARK_EDGE = [{ add: 1.1, down: 0.3, alpha: 0.22 }, { add: 0.5, down: 0, alpha: 0.55 }] as const

/** The edge under this mark and how solid it is: a highlighter has no edge. */
export const markLook = (s: Shape) => (s.kind === 'pen' && s.tip === 'glow' ? { edge: [], alpha: GLOW_ALPHA } : { edge: MARK_EDGE, alpha: 1 })

/** True when the shape has a sensible size (a tap without dragging draws nothing). */
export function shapeIsVisible(s: Shape): boolean {
  switch (s.kind) {
    case 'pen': return s.pts.length >= 4 // a tap leaves one point: no stray dot
    case 'text': return s.text.trim().length > 0
    case 'circle': return s.r > 0.005
    default: return Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 0.01
  }
}

/** The points that place a shape (relative coordinates): ends, corners, center or text anchor. */
function anchorPoints(s: Shape): { xs: number[]; ys: number[] } {
  switch (s.kind) {
    case 'pen': return { xs: s.pts.filter((_, i) => i % 2 === 0), ys: s.pts.filter((_, i) => i % 2 === 1) }
    case 'text': return { xs: [s.x], ys: [s.y] }
    case 'circle': return { xs: [s.cx], ys: [s.cy] }
    default: return { xs: [s.x1, s.x2], ys: [s.y1, s.y2] }
  }
}

/** Keeps a shift so that every point stays on the photo (0..1); a point already outside may not go further out. */
function clampShift(d: number, vals: number[]): number {
  if (!vals.length) return d
  const lo = Math.min(...vals), hi = Math.max(...vals)
  const min = Math.min(0, -lo), max = Math.max(0, 1 - hi)
  return Math.min(max, Math.max(min, d))
}

/**
 * The same shape moved by (dx, dy) in relative coordinates. The move stops at the photo's edge,
 * so a mark can't be dragged off the photo, where it could no longer be seen or picked.
 */
export function moveShape(s: Shape, rawDx: number, rawDy: number): Shape {
  const a = anchorPoints(s)
  const dx = clampShift(rawDx, a.xs)
  const dy = clampShift(rawDy, a.ys)
  switch (s.kind) {
    case 'pen': return { ...s, pts: s.pts.map((v, i) => v + (i % 2 ? dy : dx)) }
    case 'text': return { ...s, x: s.x + dx, y: s.y + dy }
    case 'circle': return { ...s, cx: s.cx + dx, cy: s.cy + dy }
    default: return { ...s, x1: s.x1 + dx, y1: s.y1 + dy, x2: s.x2 + dx, y2: s.y2 + dy }
  }
}

/**
 * Marks placed on one part of a photo width×height, placed on another part of it: they stay on the same spot of the
 * picture and keep their thickness against it. Those left outside are kept, so they are back if the photo is uncropped.
 */
export function shapesToCrop(shapes: Shape[], from: Crop, to: Crop, width: number, height: number): Shape[] {
  if (sameCrop(from, to)) return shapes
  const X = (v: number) => (from.x + v * from.w - to.x) / to.w
  const Y = (v: number) => (from.y + v * from.h - to.y) / to.h
  const long = (c: Crop) => Math.max(c.w * width, c.h * height)
  const k = long(from) / long(to)
  return shapes.map((s): Shape => {
    if (s.kind === 'text') return { ...s, x: X(s.x), y: Y(s.y), size: (s.size ?? DEFAULT_TEXT_SIZE) * k }
    const w = (s.w ?? DEFAULT_SHAPE_W) * k
    switch (s.kind) {
      case 'pen': return { ...s, w, pts: s.pts.map((v, i) => (i % 2 ? Y(v) : X(v))) }
      case 'circle': return { ...s, w, cx: X(s.cx), cy: Y(s.cy), r: s.r * k }
      case 'dim': return { ...s, w, size: (s.size ?? DEFAULT_TEXT_SIZE) * k, x1: X(s.x1), y1: Y(s.y1), x2: X(s.x2), y2: Y(s.y2) }
      default: return { ...s, w, x1: X(s.x1), y1: Y(s.y1), x2: X(s.x2), y2: Y(s.y2) }
    }
  })
}

/** Distance from point p to segment a-b (any units). */
export function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax
  const vy = by - ay
  const len2 = vx * vx + vy * vy
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / len2)) : 0
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy))
}

export interface Box { x: number; y: number; w: number; h: number }

/**
 * Bounding box of a shape in pixels of a photo width×height. Text needs its width measured
 * in the font it is drawn with: `measure(text, fontPx)` gives it.
 */
export function shapeBounds(s: Shape, width: number, height: number, measure: MeasureText): Box {
  const L = Math.max(width, height)
  if (s.kind === 'text') {
    const fs = (s.size ?? DEFAULT_TEXT_SIZE) * L
    return { x: s.x * width, y: s.y * height - fs * 0.6, w: measure(s.text, fs), h: fs * 1.2 }
  }
  const pad = ((s.w ?? DEFAULT_SHAPE_W) * L) / 2
  let x0: number, y0: number, x1: number, y1: number
  if (s.kind === 'pen') {
    const xs = s.pts.filter((_, i) => i % 2 === 0).map((v) => v * width)
    const ys = s.pts.filter((_, i) => i % 2 === 1).map((v) => v * height)
    ;[x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  } else if (s.kind === 'circle') {
    const r = s.r * L
    ;[x0, x1, y0, y1] = [s.cx * width - r, s.cx * width + r, s.cy * height - r, s.cy * height + r]
  } else {
    ;[x0, x1] = [Math.min(s.x1, s.x2) * width, Math.max(s.x1, s.x2) * width]
    ;[y0, y1] = [Math.min(s.y1, s.y2) * height, Math.max(s.y1, s.y2) * height]
  }
  if (s.kind === 'dim') {
    const { label: b } = dimLayout(s, width, height, measure)
    if (b) [x0, y0, x1, y1] = [Math.min(x0, b.x), Math.min(y0, b.y), Math.max(x1, b.x + b.w), Math.max(y1, b.y + b.h)]
  }
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 }
}

/**
 * Which shape a tap at (px, py) picks, in pixels of a photo width×height, with a tolerance
 * `tol` (a fingertip). Lines (pen, arrow, dimension) are hit near the line; boxes, circles and text
 * anywhere inside. When several are hit, the smallest wins, so a big box drawn around
 * a detail does not hide the marks inside it. Returns the index or -1.
 */
export function hitShape(shapes: Shape[], px: number, py: number, width: number, height: number, tol: number, measure: MeasureText): number {
  let best = -1
  let bestArea = Infinity
  const onLine = ([a, b]: [Pt, Pt]) => distToSegment(px, py, ...a, ...b) <= tol
  shapes.forEach((s, i) => {
    let hit = false
    if (s.kind === 'pen') {
      const P = (k: number) => [s.pts[k * 2]! * width, s.pts[k * 2 + 1]! * height] as const
      const n = s.pts.length / 2
      for (let k = 0; k < Math.max(1, n - 1) && !hit; k++) {
        const a = P(k)
        const b = P(Math.min(k + 1, n - 1))
        hit = distToSegment(px, py, a[0], a[1], b[0], b[1]) <= tol
      }
    } else if (s.kind === 'arrow' || s.kind === 'dim') {
      hit = distToSegment(px, py, s.x1 * width, s.y1 * height, s.x2 * width, s.y2 * height) <= tol
        || (s.kind === 'dim' && (dimPart(s, px, py, width, height, tol, measure) === 'label' || onLine(dimLayout(s, width, height, measure).line)))
    } else {
      const b = shapeBounds(s, width, height, measure)
      hit = px >= b.x - tol && px <= b.x + b.w + tol && py >= b.y - tol && py <= b.y + b.h + tol
    }
    if (!hit) return
    const b = shapeBounds(s, width, height, measure)
    const area = Math.max(1, b.w) * Math.max(1, b.h)
    if (area <= bestArea) { best = i; bestArea = area }
  })
  return best
}
