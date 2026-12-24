import { DEFAULT_SHAPE_W, DEFAULT_TEXT_SIZE, WHOLE, dimLayout, markLook, markPath, type Crop, type Shape } from '../../domain/photos'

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

/** Burns annotations into a JPEG (for reports and downloads), of the part `crop` leaves if given. The stored photo is not changed. */
export async function renderAnnotated(blob: Blob, shapes: Shape[], width: number, height: number, crop: Crop = WHOLE): Promise<Blob> {
  const bmp = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bmp, crop.x * bmp.width, crop.y * bmp.height, crop.w * bmp.width, crop.h * bmp.height, 0, 0, width, height)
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
    const { d, sw: line, solid } = markPath(s, width, height)
    const path = new Path2D(d)
    const full = (s.w ?? DEFAULT_SHAPE_W) * L
    const look = markLook(s)
    for (const e of look.edge) {
      ctx.save()
      ctx.globalAlpha = e.alpha
      ctx.translate(0, full * e.down)
      ctx.strokeStyle = ctx.fillStyle = outline(s.color)
      ctx.lineWidth = line + full * e.add
      ctx.stroke(path)
      ctx.restore()
    }
    if (s.kind === 'dim') {
      const { sw, line: [from, to], strokes, solid: ends, label: b } = dimLayout(s, width, height, measureText)
      ctx.lineWidth = sw
      ctx.beginPath()
      ctx.moveTo(...from); ctx.lineTo(...to); ctx.stroke()
      ctx.stroke(new Path2D(strokes))
      ctx.fill(new Path2D(ends))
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
    ctx.lineWidth = line
    ctx.globalAlpha = look.alpha
    if (solid) ctx.fill(path)
    ctx.stroke(path)
    ctx.globalAlpha = 1
  }
  ctx.restore()
}
