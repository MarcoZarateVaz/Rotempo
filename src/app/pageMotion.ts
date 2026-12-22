import type { DeviceRole } from '../domain/types'

export type PageMotion = 'page-fwd' | 'page-back' | 'page-fade'

// Order of the sections, as in the menu ("More" and what opens from it come last). Moving to a
// section further right slides the page in from the right, moving left slides it in from the left.
const SECTIONS = ['/work', '/admin/jobs', '/admin/timesheet', '/admin', '/admin/health', '/admin/stats',
  '/admin/more', '/admin/people', '/admin/catalogs', '/admin/reports', '/admin/settings']
// Detail pages that live outside their section's path.
const ALIASES: Record<string, string> = { '/admin/items': '/admin/jobs', '/admin/models': '/admin/catalogs', '/admin/names': '/admin/settings' }

const depth = (path: string) => path.split('/').filter(Boolean).length
export const isAdminPath = (path: string) => path === '/admin' || path.startsWith('/admin/')

function sectionOf(path: string): string {
  if (!isAdminPath(path)) return '/work'
  const base = '/' + path.split('/').filter(Boolean).slice(0, 2).join('/')
  return ALIASES[base] ?? base
}

/** The menu (1.50): one bar for the whole app, with only what each phone uses. */
export type MenuTab = 'myTime' | 'board' | 'jobs' | 'hours' | 'shop' | 'more' | 'settings'
export const MENU_TO: Record<MenuTab, string> = {
  myTime: '/work', board: '/work', jobs: '/admin/jobs', hours: '/admin/timesheet', shop: '/admin', more: '/admin/more', settings: '/admin/settings',
}

export function menuFor(role?: DeviceRole): MenuTab[] {
  if (role === 'tech') return ['myTime', 'jobs', 'hours', 'settings']
  if (role === 'lead') return ['jobs', 'hours', 'shop', 'more']
  return ['board', 'jobs', 'hours', 'shop', 'more'] // a shared board from before 1.40
}

/** Which tab is lit for a path: the pages without a tab of their own belong to "More". */
export function menuTab(path: string, role?: DeviceRole): MenuTab {
  const s = sectionOf(path)
  if (s === '/work') return role === 'tech' ? 'myTime' : role === 'lead' ? 'more' : 'board'
  if (s === '/admin/jobs') return 'jobs'
  if (s === '/admin/timesheet') return 'hours'
  if (s === '/admin' || s === '/admin/health' || s === '/admin/stats') return 'shop'
  return role === 'tech' ? 'settings' : 'more'
}

/**
 * Which entrance a page gets when going from one path to another: browser back and going up
 * slide in from the left, opening a detail slides in from the right.
 */
export function pageMotion(from: string, to: string, back = false): PageMotion {
  if (back) return 'page-back'
  const a = SECTIONS.indexOf(sectionOf(from)), b = SECTIONS.indexOf(sectionOf(to))
  if (a !== b && a >= 0 && b >= 0) return b > a ? 'page-fwd' : 'page-back'
  const da = depth(from), db = depth(to)
  return db > da ? 'page-fwd' : db < da ? 'page-back' : 'page-fade'
}
