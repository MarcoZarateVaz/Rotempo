import { useEffect, useLayoutEffect, useRef } from 'react'
import { calm, useChanges } from './motion'

interface Box { x: number; y: number; w: number; h: number }
/** Where each mark was, kept while its page changes: the tabs of Hours and Shop health are drawn again on every page. */
const last = new Map<string, { box: Box; left?: number }>()
const ON = '[aria-current="page"],[aria-pressed="true"],[aria-selected="true"]'

/**
 * The highlight of the chosen tab or option: it slides from the old one to the new one (1.51).
 * Goes inside the `relative` box that holds the options, which need `relative` too so that they stay above it.
 */
export function SlidingMark({ id, className }: { id: string; className: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current, box = el?.parentElement
    if (!el || !box) return
    const place = (slide: boolean) => {
      const on = box.querySelector<HTMLElement>(ON)
      el.hidden = !on
      if (!on) return
      const a = box.getBoundingClientRect(), b = on.getBoundingClientRect()
      const now: Box = { x: b.left - a.left - box.clientLeft + box.scrollLeft, y: b.top - a.top - box.clientTop + box.scrollTop, w: b.width, h: b.height }
      const was = last.get(id)
      last.set(id, { box: now })
      const at = (r: Box) => ({ transform: `translate(${r.x}px, ${r.y}px)`, width: `${r.w}px`, height: `${r.h}px` })
      Object.assign(el.style, at(now))
      const recent = was && (was.left === undefined || performance.now() - was.left < 1500)
      const moved = was && Math.abs(was.box.x - now.x) + Math.abs(was.box.y - now.y) > 1
      if (slide && recent && moved && !calm()) el.animate?.([at(was.box), at(now)], { duration: 320, easing: 'cubic-bezier(0.3, 1.25, 0.5, 1)' })
    }
    place(true)
    // Turning the phone, or the letters arriving: follow without sliding.
    if (typeof ResizeObserver !== 'function') return
    const seen = new ResizeObserver(() => place(false))
    seen.observe(box)
    return () => seen.disconnect()
  })
  useEffect(() => () => { const l = last.get(id); if (l) last.set(id, { ...l, left: performance.now() }) }, [id])
  return <span ref={ref} aria-hidden className={`pointer-events-none absolute left-0 top-0 ${className}`} />
}

/** A ring that opens once from a round or big button when its state changes: the punch went in. */
export function PunchRing({ on }: { on: boolean }) {
  const n = useChanges(on)
  return n > 0 ? <span key={n} aria-hidden className="punch-ring" /> : null
}
