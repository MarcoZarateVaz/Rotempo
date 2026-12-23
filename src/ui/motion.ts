import { useState } from 'react'

/** The phone's "reduce motion" setting: with it on, nothing in the app moves (the CSS checks it too). */
export const calm = () => typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches

/** How many times a value has changed since the component appeared: 0 at first, so nothing plays on arrival. */
export function useChanges(value: unknown): number {
  const [s, set] = useState({ value, n: 0 })
  if (s.value !== value) set({ value, n: s.n + 1 })
  return s.value === value ? s.n : s.n + 1
}

/** Cross-fades the whole screen while `change` runs (light and dark), where the browser can. */
export function crossFade(change: () => Promise<unknown> | void) {
  const doc = document as Document & { startViewTransition?: (f: () => Promise<unknown> | void) => { finished: Promise<unknown>; ready: Promise<unknown> } }
  if (calm() || !doc.startViewTransition) { void change(); return }
  const v = doc.startViewTransition(change)
  v.ready.catch(() => undefined)
  v.finished.catch(() => undefined)
}
