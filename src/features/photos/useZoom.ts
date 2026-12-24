import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'

/** The photo is `z` times the frame, with its corner at (x, y), in shares of the frame. */
export interface View { z: number; x: number; y: number }
type At = { x: number; y: number }

export const ZOOM_MAX = 6
export const ZOOM_STEP = 1.5
const START: View = { z: 1, x: 0, y: 0 }

/** Zoomed to `z` so that the point of the photo under `from` ends under `to` (shares of the frame). The photo always fills the frame. */
export function zoomTo(v: View, z: number, from: At, to: At = from): View {
  const next = Math.min(ZOOM_MAX, Math.max(1, z))
  const edge = (p: number) => Math.min(0, Math.max(1 - next, p))
  return { z: next, x: edge(to.x - ((from.x - v.x) / v.z) * next), y: edge(to.y - ((from.y - v.y) / v.z) * next) }
}

/** Zoom of the photo editor: two fingers, the mouse wheel or the buttons; and one finger to move around it when it holds no mark. */
export function useZoom(frame: RefObject<HTMLDivElement | null>, on: boolean) {
  const [view, setView] = useState(START)
  const fingers = useRef(new Map<number, At>())
  const pinch = useRef<{ view: View; mid: At; dist: number } | null>(null)
  const pan = useRef<{ id: number; view: View; from: At } | null>(null)

  const at = (e: { clientX: number; clientY: number }): At => {
    const r = frame.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }
  /** Middle of the two fingers, and how far apart they are in screen pixels. */
  const pair = () => {
    const [a, b] = [...fingers.current.values()] as [At, At]
    const r = frame.current!.getBoundingClientRect()
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist: Math.max(1, Math.hypot((a.x - b.x) * r.width, (a.y - b.y) * r.height)) }
  }

  useEffect(() => {
    // Leaving the photo (to crop it) with a finger on it: its release is not seen.
    if (!on) { fingers.current.clear(); pinch.current = null; pan.current = null; return }
    const el = frame.current
    if (!el) return
    // React's wheel listener is passive: the dialog would scroll at the same time.
    const wheel = (e: WheelEvent) => { e.preventDefault(); const p = at(e); setView((v) => zoomTo(v, v.z * Math.exp(-e.deltaY / 400), p)) }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on])

  return {
    view,
    max: ZOOM_MAX,
    reset: () => setView(START),
    by: (k: number) => setView((v) => zoomTo(v, v.z * k, { x: 0.5, y: 0.5 })),
    /** A finger down. True when it belongs to a zoom, and so draws nothing. */
    press: (e: PointerEvent): boolean => {
      if (fingers.current.size >= 2) return true
      fingers.current.set(e.pointerId, at(e))
      if (fingers.current.size < 2) return false
      pan.current = null
      pinch.current = { view, ...pair() }
      return true
    },
    /** One finger moves the photo from here on. */
    grab: (e: PointerEvent) => { if (view.z > 1) pan.current = { id: e.pointerId, view, from: at(e) } },
    /** True while a finger moves or zooms the photo. */
    follow: (e: PointerEvent): boolean => {
      if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, at(e))
      if (pinch.current) {
        const { view: v, mid, dist } = pinch.current
        const now = pair()
        setView(zoomTo(v, (v.z * now.dist) / dist, mid, now.mid))
        return true
      }
      if (pan.current?.id === e.pointerId) {
        setView(zoomTo(pan.current.view, pan.current.view.z, pan.current.from, at(e)))
        return true
      }
      return false
    },
    release: (e: PointerEvent) => {
      if (!fingers.current.delete(e.pointerId)) return
      pinch.current = null
      if (pan.current?.id === e.pointerId) pan.current = null
    },
  }
}
