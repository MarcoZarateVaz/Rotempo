import { useRef, type PointerEvent } from 'react'
import { dragCrop, type Crop, type CropHandle, type Shape } from '../../domain/photos'
import { ShapesOverlay } from './ShapesOverlay'

/** How far from a corner or side a fingertip still takes it, in screen pixels. */
const TOUCH_PX = 30
/** Handles by their place on the crop (shares of it). Corners first: they win over the sides next to them. */
const HANDLES: [CropHandle, number, number][] = [['nw', 0, 0], ['ne', 1, 0], ['sw', 0, 1], ['se', 1, 1], ['n', 0.5, 0], ['s', 0.5, 1], ['w', 0, 0.5], ['e', 1, 0.5]]

/** The whole photo with the part to keep in a frame: its corners and sides are dragged, and inside it moves whole. */
export function CropFrame({ url, width, height, shapes, crop, onChange }: {
  url: string
  width: number
  height: number
  /** Placed on the whole photo. */
  shapes: Shape[]
  crop: Crop
  onChange: (c: Crop) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; handle: CropHandle; from: Crop; x: number; y: number } | null>(null)
  const down = (e: PointerEvent) => {
    if (drag.current || e.button > 0) return
    const r = box.current!.getBoundingClientRect()
    const [px, py] = [e.clientX - r.left, e.clientY - r.top]
    const [l, t, w, h] = [crop.x * r.width, crop.y * r.height, crop.w * r.width, crop.h * r.height]
    const inside = px > l && px < l + w && py > t && py < t + h
    // On a small crop the handles leave its middle free, so that it can still be moved.
    const tol = inside ? Math.min(TOUCH_PX, w / 3, h / 3) : TOUCH_PX
    const near = HANDLES.map(([handle, x, y], i) => ({
      handle, corner: i < 4,
      // A side is taken anywhere along it.
      d: Math.hypot(handle === 'n' || handle === 's' ? Math.max(l - px, 0, px - l - w) : px - l - w * x, handle === 'e' || handle === 'w' ? Math.max(t - py, 0, py - t - h) : py - t - h * y),
    })).filter((k) => k.d <= tol).sort((a, b) => Number(b.corner) - Number(a.corner) || a.d - b.d)[0]
    if (!near && !inside) return
    box.current?.setPointerCapture?.(e.pointerId)
    drag.current = { id: e.pointerId, handle: near?.handle ?? 'all', from: crop, x: e.clientX, y: e.clientY }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const r = box.current!.getBoundingClientRect()
    onChange(dragCrop(d.from, d.handle, (e.clientX - d.x) / r.width, (e.clientY - d.y) / r.height))
  }
  const up = (e: PointerEvent) => { if (drag.current?.id === e.pointerId) drag.current = null }
  return (
    // The room around the photo lets a finger take a corner that is at its edge.
    <div className="grid h-full w-full touch-none select-none place-items-center p-5" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div ref={box} data-testid="editor-crop-photo" className="relative bg-surface-3 shadow-2xl"
        style={{ aspectRatio: `${width}/${height}`, width: `min(100cqw - 2.5rem, (100cqh - 2.5rem) * ${width / height})` }}>
        <div className="absolute inset-0 overflow-hidden">
          <img src={url} alt="" className="h-full w-full" draggable={false} />
          <ShapesOverlay shapes={shapes} width={width} height={height} />
          <span aria-hidden data-testid="editor-crop-area" className="pointer-events-none absolute border border-white shadow-[0_0_0_9999px_rgba(0,0,0,.6)]"
            style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }} />
        </div>
        {HANDLES.map(([handle, x, y]) => (
          <span key={handle} aria-hidden className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-black/60 bg-white ${handle.length === 2 ? 'h-5 w-5' : handle === 'n' || handle === 's' ? 'h-2.5 w-8' : 'h-8 w-2.5'}`}
            style={{ left: `${(crop.x + crop.w * x) * 100}%`, top: `${(crop.y + crop.h * y) * 100}%` }} />
        ))}
      </div>
    </div>
  )
}
