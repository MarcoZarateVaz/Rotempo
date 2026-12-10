import { describe, expect, it } from 'vitest'
import { pageMotion } from '../../src/app/PageTransition'

describe('page transitions', () => {
  it('zooms when switching between Work and Admin', () => {
    expect(pageMotion('/work', '/admin')).toBe('page-zoom')
    expect(pageMotion('/admin/jobs', '/work', true)).toBe('page-zoom')
  })
  it('slides by the order of the admin sections', () => {
    expect(pageMotion('/admin', '/admin/jobs')).toBe('page-fwd')
    expect(pageMotion('/admin/settings', '/admin/people')).toBe('page-back')
  })
  it('slides in from the right for a detail and from the left going up or back', () => {
    expect(pageMotion('/admin/jobs', '/admin/jobs/abc')).toBe('page-fwd')
    expect(pageMotion('/admin/jobs/abc/edit', '/admin/jobs/abc')).toBe('page-back')
    expect(pageMotion('/admin/jobs', '/admin/jobs/abc', true)).toBe('page-back')
    expect(pageMotion('/work', '/work/new')).toBe('page-fwd')
  })
  it('treats item and model pages as part of Jobs and Catalogs', () => {
    expect(pageMotion('/admin/jobs/abc', '/admin/items/x')).toBe('page-fade')
    expect(pageMotion('/admin/catalogs', '/admin/models/m')).toBe('page-fwd')
  })
})
