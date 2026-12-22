export type PageMotion = 'page-fwd' | 'page-back' | 'page-fade' | 'page-zoom'

// Order of the admin sections, as in the side rail / tab strip. Moving to a section further
// down slides the page in from the right, moving up slides it in from the left.
const SECTIONS = ['/admin', '/admin/health', '/admin/jobs', '/admin/timesheet', '/admin/people',
  '/admin/stats', '/admin/catalogs', '/admin/reports', '/admin/settings']
// Detail pages that live outside their section's path.
const ALIASES: Record<string, string> = { '/admin/items': '/admin/jobs', '/admin/models': '/admin/catalogs', '/admin/names': '/admin/settings' }

const depth = (path: string) => path.split('/').filter(Boolean).length
export const isAdminPath = (path: string) => path === '/admin' || path.startsWith('/admin/')
const area = (path: string) => (isAdminPath(path) ? 'admin' : 'work')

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
