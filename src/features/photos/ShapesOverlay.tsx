import type { Shape } from '../../domain/photos'

/** Renders annotations (relative coords) as SVG on top of an image. */
export function ShapesOverlay({ shapes, width, height }: { shapes: Shape[]; width: number; height: number }) {
  const sw = Math.max(width, height) * 0.006
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        {['#FFC21A', '#FF3B3B', '#3CCB7F', '#FFFFFF'].map((c) => (
          <marker key={c} id={`ah-${c.slice(1)}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={c} />
          </marker>
        ))}
      </defs>
      {shapes.map((s, i) =>
        s.kind === 'arrow' ? (
          <line key={i} x1={s.x1 * width} y1={s.y1 * height} x2={s.x2 * width} y2={s.y2 * height} stroke={s.color} strokeWidth={sw} markerEnd={`url(#ah-${s.color.slice(1)})`} strokeLinecap="round" />
        ) : s.kind === 'circle' ? (
          <circle key={i} cx={s.cx * width} cy={s.cy * height} r={s.r * Math.max(width, height)} fill="none" stroke={s.color} strokeWidth={sw} />
        ) : (
          <text key={i} x={s.x * width} y={s.y * height} fill={s.color} stroke="#000" strokeWidth={sw / 3} paintOrder="stroke" fontSize={Math.max(width, height) * 0.035} fontWeight={700} fontFamily="Inter Variable, sans-serif">{s.text}</text>
        ),
      )}
    </svg>
  )
}

/** Burns annotations into a PNG (for reports). */
export async function renderAnnotated(blob: Blob, shapes: Shape[], width: number, height: number): Promise<Blob> {
  const bmp = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bmp, 0, 0, width, height)
  const sw = Math.max(width, height) * 0.006
  ctx.lineWidth = sw
  ctx.lineCap = 'round'
  for (const s of shapes) {
    ctx.strokeStyle = s.color
    ctx.fillStyle = s.color
    if (s.kind === 'arrow') {
      const [x1, y1, x2, y2] = [s.x1 * width, s.y1 * height, s.x2 * width, s.y2 * height]
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
      const a = Math.atan2(y2 - y1, x2 - x1)
      const h = sw * 4
      ctx.beginPath(); ctx.moveTo(x2, y2)
      ctx.lineTo(x2 - h * Math.cos(a - 0.5), y2 - h * Math.sin(a - 0.5))
      ctx.lineTo(x2 - h * Math.cos(a + 0.5), y2 - h * Math.sin(a + 0.5))
      ctx.closePath(); ctx.fill()
    } else if (s.kind === 'circle') {
      ctx.beginPath(); ctx.arc(s.cx * width, s.cy * height, s.r * Math.max(width, height), 0, Math.PI * 2); ctx.stroke()
    } else {
      ctx.font = `700 ${Math.max(width, height) * 0.035}px sans-serif`
      ctx.lineWidth = sw / 3
      ctx.strokeStyle = '#000'
      ctx.strokeText(s.text, s.x * width, s.y * height)
      ctx.fillText(s.text, s.x * width, s.y * height)
      ctx.lineWidth = sw
    }
  }
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.9))
}
