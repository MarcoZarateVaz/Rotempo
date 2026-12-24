import { DEFAULT_SHAPE_W, DEFAULT_TEXT_SIZE, dimLayout, markLook, markPath, type Shape } from '../../domain/photos'
import { measureText, SHAPE_FONT as FONT, textOutline as outline } from './renderShapes'

/** Renders annotations (relative coords) as SVG on top of an image. */
export function ShapesOverlay({ shapes, width, height }: { shapes: Shape[]; width: number; height: number }) {
  const L = Math.max(width, height)
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden data-shapes={shapes.length}>
      {shapes.map((s, i) => {
        if (s.kind === 'text') {
          const fs = (s.size ?? DEFAULT_TEXT_SIZE) * L
          return (
            <text key={i} x={s.x * width} y={s.y * height} fill={s.color} stroke={outline(s.color)} strokeWidth={fs * 0.14} strokeLinejoin="round" paintOrder="stroke"
              fontSize={fs} fontWeight={700} fontFamily={FONT} dominantBaseline="middle">{s.text}</text>
          )
        }
        const { d, sw: line, solid } = markPath(s, width, height)
        const full = (s.w ?? DEFAULT_SHAPE_W) * L
        const look = markLook(s)
        const edge = look.edge.map((e, k) => (
          <path key={k} d={d} transform={e.down ? `translate(0 ${full * e.down})` : undefined} fill={solid ? outline(s.color) : 'none'} stroke={outline(s.color)} strokeWidth={line + full * e.add}
            strokeLinecap="round" strokeLinejoin="round" opacity={e.alpha} />
        ))
        if (s.kind === 'dim') {
          const { sw, line: [from, to], strokes, solid: ends, label: b } = dimLayout(s, width, height, measureText)
          return (
            <g key={i} data-dim={s.text} data-style={s.style ?? 'arrows'}>
              {edge}
              <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={s.color} strokeWidth={sw} strokeLinecap="round" />
              {strokes && <path d={strokes} stroke={s.color} strokeWidth={sw} strokeLinecap="round" />}
              {ends && <path d={ends} fill={s.color} />}
              {b && <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.h * 0.25} fill={outline(s.color)} />}
              {b && <text x={b.cx} y={b.cy} fill={s.color} fontSize={b.fs} fontWeight={700} fontFamily={FONT} textAnchor="middle" dominantBaseline="middle">{s.text}</text>}
            </g>
          )
        }
        const common = { stroke: s.color, strokeWidth: line, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
        return (
          <g key={i} data-mark={s.kind} opacity={look.alpha}>
            {edge}
            {s.kind === 'rect'
              ? <rect x={Math.min(s.x1, s.x2) * width} y={Math.min(s.y1, s.y2) * height} width={Math.abs(s.x2 - s.x1) * width} height={Math.abs(s.y2 - s.y1) * height} {...common} />
              : <path d={d} {...common} fill={solid ? s.color : 'none'} />}
          </g>
        )
      })}
    </svg>
  )
}
