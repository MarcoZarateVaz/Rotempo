import { arrowHead, DEFAULT_SHAPE_W, DEFAULT_TEXT_SIZE, dimLayout, penPath, type Shape } from '../../domain/photos'

export const SHAPE_FONT = 'Inter Variable, Inter, Helvetica, Arial, sans-serif'
const FONT = SHAPE_FONT

/** Dark outline for light text, light outline for dark text, so it reads on any photo. */
export const textOutline = (c: string) => (c.toUpperCase() === '#111111' ? '#FFFFFF' : '#000000')
const outline = textOutline

let measureCtx: CanvasRenderingContext2D | null = null
/** Width of a text in the font marks are drawn with. */
export function measureText(text: string, fontPx: number): number {
  measureCtx ??= document.createElement('canvas').getContext('2d')
  if (!measureCtx) return text.length * fontPx * 0.6
  measureCtx.font = `700 ${fontPx}px ${SHAPE_FONT}`
  return measureCtx.measureText(text).width
}

/** Burns annotations into a JPEG (for reports). The stored photo is not changed. */
export async function renderAnnotated(blob: Blob, shapes: Shape[], width: number, height: number): Promise<Blob> {
  const bmp = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bmp, 0, 0, width, height)
  bmp.close?.()
  drawShapes(ctx, shapes, width, height)
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.9))
}

/** Same drawing as ShapesOverlay, on a canvas. */
export function drawShapes(ctx: CanvasRenderingContext2D, shapes: Shape[], width: number, height: number) {
  const L = Math.max(width, height)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const s of shapes) {
    ctx.strokeStyle = s.color
    ctx.fillStyle = s.color
    if (s.kind === 'text') {
      const fs = (s.size ?? DEFAULT_TEXT_SIZE) * L
      ctx.font = `700 ${fs}px ${FONT}`
      ctx.textBaseline = 'middle'
      ctx.lineWidth = fs * 0.14
      ctx.strokeStyle = outline(s.color)
      ctx.strokeText(s.text, s.x * width, s.y * height)
      ctx.fillText(s.text, s.x * width, s.y * height)
      continue
    }
    if (s.kind === 'dim') {
      const { sw, start, end, label: b } = dimLayout(s, width, height, measureText)
      ctx.lineWidth = sw
      ctx.beginPath()
      ctx.moveTo(...start.shaftEnd); ctx.lineTo(...end.shaftEnd); ctx.stroke()
      for (const { pts } of [start, end]) {
        ctx.beginPath()
        ctx.moveTo(...pts[0]!); ctx.lineTo(...pts[1]!); ctx.lineTo(...pts[2]!); ctx.closePath()
        ctx.fill()
      }
      if (b) {
        ctx.fillStyle = outline(s.color)
        ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, b.h * 0.25); ctx.fill()
        ctx.fillStyle = s.color
        ctx.font = `700 ${b.fs}px ${FONT}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(s.text, b.cx, b.cy)
        ctx.textAlign = 'start'
      }
      continue
    }
    const sw = (s.w ?? DEFAULT_SHAPE_W) * L
    ctx.lineWidth = sw
    ctx.beginPath()
    switch (s.kind) {
      case 'arrow': {
        const [x1, y1, x2, y2] = [s.x1 * width, s.y1 * height, s.x2 * width, s.y2 * height]
        const { pts, shaftEnd } = arrowHead(x1, y1, x2, y2, sw)
        ctx.moveTo(x1, y1); ctx.lineTo(shaftEnd[0], shaftEnd[1]); ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(pts[0]![0], pts[0]![1]); ctx.lineTo(pts[1]![0], pts[1]![1]); ctx.lineTo(pts[2]![0], pts[2]![1]); ctx.closePath()
        ctx.lineWidth = sw * 0.5
        ctx.fill(); ctx.stroke()
        break
      }
      case 'circle':
        ctx.arc(s.cx * width, s.cy * height, s.r * L, 0, Math.PI * 2); ctx.stroke()
        break
      case 'ellipse':
        ctx.ellipse(((s.x1 + s.x2) / 2) * width, ((s.y1 + s.y2) / 2) * height, (Math.abs(s.x2 - s.x1) / 2) * width, (Math.abs(s.y2 - s.y1) / 2) * height, 0, 0, Math.PI * 2); ctx.stroke()
        break
      case 'rect':
        ctx.strokeRect(Math.min(s.x1, s.x2) * width, Math.min(s.y1, s.y2) * height, Math.abs(s.x2 - s.x1) * width, Math.abs(s.y2 - s.y1) * height)
        break
      case 'pen':
        ctx.stroke(new Path2D(penPath(s.pts, width, height)))
        break
    }
  }
  ctx.restore()
}
