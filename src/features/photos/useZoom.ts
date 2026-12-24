import { useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'

/** The photo is `z` times the size it fits whole at, with its corner at (x, y), in shares of the frame. */
export interface View { z: number; x: number; y: number }
type At = { x: number; y: number }
/** Size of the whole photo when it just fits, in shares of the frame. */
export interface Fit { w: number; h: number }

export const ZOOM_MAX = 6
export const ZOOM_STEP = 1.5
const START: View = { z: 1, x: 0, y: 0 }

export function fitIn(frameW: number, frameH: number, aspect: number): Fit {
  if (!frameW || !frameH) return { w: 1, h: 1 }
  const k = aspect / (frameW / frameH)
  return k > 1 ? { w: 1, h: 1 / k } : { w: k, h: 1 }
}

/** Centered while it fits, and with no gap beside it once it is bigger than the frame. */
function settle(v: View, fit: Fit): View {
  const edge = (p: number, size: number) => (size <= 1 ? (1 - size) / 2 : Math.min(0, Math.max(1 - size, p)))
  return { z: v.z, x: edge(v.x, v.z * fit.w), y: edge(v.y, v.z * fit.h) }
}

/** Zoomed to `z` so that the point of the photo under `from` ends under `to` (shares of the frame). */
export function zoomTo(v: View, z: number, from: At, to: At = from, fit: Fit = { w: 1, h: 1 }): View {
  const next = Math.min(ZOOM_MAX, Math.max(1, z))
  const k = next / v.z
  return settle({ z: next, x: to.x - (from.x - v.x) * k, y: to.y - (from.y - v.y) * k }, fit)
}

/** Zoom of the photo editor: two fingers, the mouse wheel or the buttons; and one finger to move around it when it holds no mark. */
export function useZoom(frame: RefObject<HTMLDivElement | null>, on: boolean, aspect: number) {
  const [raw, setView] = useState(START)
  const [room, setRoom] = useState({ w: 0, h: 0 })
  const fit = fitIn(room.w, room.h, aspect)
  const view = settle(raw, fit)
  const now = useRef({ fit, view })
  useLayoutEffect(() => { now.current = { fit, view } })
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

  useLayoutEffect(() => {
    // Leaving the photo (to crop it) with a finger on it: its release is not seen.
    if (!on) { fingers.current.clear(); pinch.current = null; pan.current = null; return }
    const el = frame.current
    if (!el) return
    // React's wheel listener is passive: the dialog would scroll at the same time.
    const wheel = (e: WheelEvent) => { e.preventDefault(); const { view: v, fit: f } = now.current; setView(zoomTo(v, v.z * Math.exp(-e.deltaY / 400), at(e), undefined, f)) }
    el.addEventListener('wheel', wheel, { passive: false })
    const measure = () => setRoom({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const sizes = new ResizeObserver(measure)
    sizes.observe(el)
    return () => { el.removeEventListener('wheel', wheel); sizes.disconnect() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on])

  return {
    view,
    /** The photo in the frame, in shares of it. */
    photo: { x: view.x, y: view.y, w: view.z * fit.w, h: view.z * fit.h },
    max: ZOOM_MAX,
    reset: () => setView(START),
    by: (k: number) => setView(zoomTo(view, view.z * k, { x: 0.5, y: 0.5 }, undefined, fit)),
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
        const p = pair()
        setView(zoomTo(v, (v.z * p.dist) / dist, mid, p.mid, fit))
        return true
      }
      if (pan.current?.id === e.pointerId) {
        setView(zoomTo(pan.current.view, pan.current.view.z, pan.current.from, at(e), fit))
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
