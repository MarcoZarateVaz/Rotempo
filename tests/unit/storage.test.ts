import { describe, expect, it } from 'vitest'
import { formatBytes, isLowSpace } from '../../src/domain/storage'

describe('storage helpers', () => {
  it('formats bytes per locale', () => {
    expect(formatBytes(0, 'en-US')).toMatch(/^0\s?byte/)
    expect(formatBytes(1536, 'en-US')).toBe('1.5 kB')
    expect(formatBytes(5 * 1024 ** 3, 'it-IT')).toMatch(/^5\s?GB$/)
    expect(formatBytes(2.5 * 1024 ** 2, 'es-MX')).toMatch(/^2\.5\s?MB$/)
  })
  it('flags low space at 80 %', () => {
    expect(isLowSpace({ usage: 79, quota: 100 })).toBe(false)
    expect(isLowSpace({ usage: 80, quota: 100 })).toBe(true)
    expect(isLowSpace({ usage: 1, quota: 0 })).toBe(false)
  })
})
