import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigationType } from 'react-router'

import { pageMotion, type PageMotion } from './pageMotion'

/**
 * Re-mounts its children with an entrance animation each time `id` changes (CSS in index.css,
 * turned off by the system's "reduce motion" setting). The animation only uses opacity and
 * transform and leaves no transform behind, so sticky bars and dialogs inside behave as before.
 * `skipFirst` leaves the first mount still, for a nested area whose parent already animates.
 */
export function PageTransition({ id, skipFirst = false, children }: { id: string; skipFirst?: boolean; children: ReactNode }) {
  const path = useLocation().pathname
  const pop = useNavigationType() === 'POP'
  // React Router numbers history entries (history.state.idx): on a browser Back/Forward the
  // index tells which way the user went, so Forward still slides in from the right.
  const idx = (window.history.state as { idx?: number } | null)?.idx
  // Adjusting state while rendering (React's pattern for "derive from the previous value"):
  // the new motion is known before the new page paints, so it never flashes in still.
  const [shown, setShown] = useState({ id, path, idx, motion: (skipFirst ? '' : 'page-fade') as PageMotion | '' })
  if (shown.id !== id) {
    const back = pop && (idx === undefined || shown.idx === undefined || idx < shown.idx)
    setShown({ id, path, idx, motion: pageMotion(shown.path, path, back) })
  } else if (shown.path !== path || shown.idx !== idx) setShown({ ...shown, path, idx })
  return <Stage key={id} motion={shown.id === id ? shown.motion : ''}>{children}</Stage>
}

// Long enough for the last staggered block (0.44 s delay + 0.42 s) to finish.
const SETTLE_MS = 900

function Stage({ motion, children }: { motion: PageMotion | ''; children: ReactNode }) {
  // Once the entrance is over the hook for the staggered blocks goes away, so a block that
  // appears later (a notice, a dialog) shows up at once instead of rising in.
  const [settled, setSettled] = useState(!motion)
  useEffect(() => {
    if (!motion) return
    const timer = setTimeout(() => setSettled(true), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [motion])
  return <div className={motion || undefined} data-page-motion={settled ? undefined : motion}>{children}</div>
}
