import { arrowHead, DEFAULT_SHAPE_W, DEFAULT_TEXT_SIZE, penPath, type Shape } from '../../domain/photos'
import { SHAPE_FONT as FONT, textOutline as outline } from './renderShapes'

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
        const sw = (s.w ?? DEFAULT_SHAPE_W) * L
        const common = { stroke: s.color, strokeWidth: sw, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
        switch (s.kind) {
          case 'arrow': {
            const [x1, y1, x2, y2] = [s.x1 * width, s.y1 * height, s.x2 * width, s.y2 * height]
            const { pts, shaftEnd } = arrowHead(x1, y1, x2, y2, sw)
            return (
              <g key={i}>
                <line x1={x1} y1={y1} x2={shaftEnd[0]} y2={shaftEnd[1]} {...common} />
                <polygon points={pts.map((p) => p.join(',')).join(' ')} fill={s.color} stroke={s.color} strokeWidth={sw * 0.5} strokeLinejoin="round" />
              </g>
            )
          }
          case 'circle':
            return <circle key={i} cx={s.cx * width} cy={s.cy * height} r={s.r * L} {...common} />
          case 'ellipse':
            return <ellipse key={i} cx={((s.x1 + s.x2) / 2) * width} cy={((s.y1 + s.y2) / 2) * height} rx={(Math.abs(s.x2 - s.x1) / 2) * width} ry={(Math.abs(s.y2 - s.y1) / 2) * height} {...common} />
          case 'rect':
            return <rect key={i} x={Math.min(s.x1, s.x2) * width} y={Math.min(s.y1, s.y2) * height} width={Math.abs(s.x2 - s.x1) * width} height={Math.abs(s.y2 - s.y1) * height} {...common} />
          case 'pen':
            return <path key={i} d={penPath(s.pts, width, height)} {...common} />
        }
      })}
    </svg>
  )
}
