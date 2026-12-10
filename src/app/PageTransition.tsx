import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigationType } from 'react-router'

export type PageMotion = 'page-fwd' | 'page-back' | 'page-fade' | 'page-zoom'

// Order of the admin sections, as in the side rail / tab strip. Moving to a section further
// down slides the page in from the right, moving up slides it in from the left.
const SECTIONS = ['/admin', '/admin/health', '/admin/jobs', '/admin/timesheet', '/admin/people',
  '/admin/stats', '/admin/catalogs', '/admin/reports', '/admin/settings']
// Detail pages that live outside their section's path.
const ALIASES: Record<string, string> = { '/admin/items': '/admin/jobs', '/admin/models': '/admin/catalogs' }

const depth = (path: string) => path.split('/').filter(Boolean).length
const area = (path: string) => (path.startsWith('/admin') ? 'admin' : 'work')

function sectionIndex(path: string): number {
  const base = '/' + path.split('/').filter(Boolean).slice(0, 2).join('/')
  return SECTIONS.indexOf(ALIASES[base] ?? base)
}

/**
 * Which entrance a page gets when going from one path to another: browser back and going up
 * slide in from the left, opening a detail slides in from the right, switching between
 * Work and Admin zooms in softly.
 */
export function pageMotion(from: string, to: string, back = false): PageMotion {
  if (area(from) !== area(to)) return 'page-zoom'
  if (back) return 'page-back'
  const a = sectionIndex(from), b = sectionIndex(to)
  if (a !== b && a >= 0 && b >= 0) return b > a ? 'page-fwd' : 'page-back'
  const da = depth(from), db = depth(to)
  return db > da ? 'page-fwd' : db < da ? 'page-back' : 'page-fade'
}

/**
 * Re-mounts its children with an entrance animation each time `id` changes (CSS in index.css,
 * turned off by the system's "reduce motion" setting). The animation only uses opacity and
 * transform and leaves no transform behind, so sticky bars and dialogs inside behave as before.
 * `skipFirst` leaves the first mount still, for a nested area whose parent already animates.
 */
export function PageTransition({ id, skipFirst = false, children }: { id: string; skipFirst?: boolean; children: ReactNode }) {
  const path = useLocation().pathname
  const back = useNavigationType() === 'POP'
  // Adjusting state while rendering (React's pattern for "derive from the previous value"):
  // the new motion is known before the new page paints, so it never flashes in still.
  const [shown, setShown] = useState({ id, path, motion: (skipFirst ? '' : 'page-fade') as PageMotion | '' })
  if (shown.id !== id) setShown({ id, path, motion: pageMotion(shown.path, path, back) })
  else if (shown.path !== path) setShown({ ...shown, path })
  return <Stage key={id} motion={shown.id === id ? shown.motion : ''}>{children}</Stage>
}

// Long enough for the last staggered block (0.3 s delay + 0.42 s) to finish.
const SETTLE_MS = 800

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
