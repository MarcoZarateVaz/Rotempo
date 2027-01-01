import { describe, expect, it } from 'vitest'
import { average } from '../../src/domain/sheets'
import { fitWithin } from '../../src/domain/photos'

describe('technical sheet', () => {
  it('averages torque readings', () => {
    expect(average([10, 12, 14])).toBe(12)
    expect(average([])).toBeNull()
  })
  it('fits photos within the max size keeping aspect ratio', () => {
    expect(fitWithin(4000, 3000, 2560)).toEqual({ width: 2560, height: 1920 })
    expect(fitWithin(800, 600, 2560)).toEqual({ width: 800, height: 600 })
  })
})
