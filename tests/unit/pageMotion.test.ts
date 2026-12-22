import { describe, expect, it } from 'vitest'
import { menuFor, menuTab, pageMotion } from '../../src/app/pageMotion'

describe('page transitions', () => {
  it('slides by the order of the menu', () => {
    expect(pageMotion('/work', '/admin/jobs')).toBe('page-fwd')
    expect(pageMotion('/admin/jobs', '/work')).toBe('page-back')
    expect(pageMotion('/admin', '/admin/jobs')).toBe('page-back')
    expect(pageMotion('/admin/more', '/admin/people')).toBe('page-fwd')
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

describe('the menu', () => {
  it('shows each phone only what it uses', () => {
    expect(menuFor('tech')).toEqual(['myTime', 'jobs', 'hours', 'settings'])
    expect(menuFor('lead')).toEqual(['jobs', 'hours', 'shop', 'more'])
    expect(menuFor()).toContain('board')
  })
  it('lights the tab of the page, or "More" when the page has none', () => {
    expect(menuTab('/admin/jobs/abc', 'lead')).toBe('jobs')
    expect(menuTab('/admin/timesheet/team', 'lead')).toBe('hours')
    expect(menuTab('/admin/stats', 'lead')).toBe('shop')
    expect(menuTab('/admin/models/m', 'lead')).toBe('more')
    expect(menuTab('/work', 'lead')).toBe('more')
    expect(menuTab('/work/control', 'tech')).toBe('myTime')
    expect(menuTab('/admin/names', 'tech')).toBe('settings')
  })
})
