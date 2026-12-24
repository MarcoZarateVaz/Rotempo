import { describe, expect, it } from 'vitest'
import { WHOLE, dimLayout, dragCrop, shapesToCrop, type Crop, type Dim, type Shape } from '../../src/domain/photos'
import { zoomTo } from '../../src/features/photos/useZoom'

const right: Crop = { x: 0.5, y: 0, w: 0.5, h: 1 }

describe('photo crop', () => {
  it('drags a corner, a side or all of it, on the photo and never too small', () => {
    expect(dragCrop(WHOLE, 'nw', 0.2, 0.1)).toEqual({ x: 0.2, y: 0.1, w: 0.8, h: 0.9 })
    expect(dragCrop(WHOLE, 'e', -0.4, 0.3)).toEqual({ x: 0, y: 0, w: 0.6, h: 1 })
    expect(dragCrop(right, 'all', 0.3, 0.3)).toEqual(right)
    expect(dragCrop(right, 'w', 0.9, 0).w).toBeCloseTo(0.08)
    expect(dragCrop(right, 'w', -0.9, 0)).toEqual(WHOLE)
  })

  it('keeps every mark on its spot and size of the picture, there and back', () => {
    const shapes: Shape[] = [
      { kind: 'pen', pts: [0.6, 0.2, 0.7, 0.4], color: '#fff', w: 0.01 },
      { kind: 'text', x: 0.75, y: 0.2, text: 'a', color: '#fff', size: 0.04 },
      { kind: 'circle', cx: 0.1, cy: 0.2, r: 0.1, color: '#fff', w: 0.01 },
      { kind: 'dim', x1: 0.5, y1: 0.2, x2: 1, y2: 0.4, text: '51.4', color: '#fff', w: 0.01, size: 0.04 },
    ]
    // 1000×400: the right half is 500×400, so its long side is half as long.
    const cut = shapesToCrop(shapes, WHOLE, right, 1000, 400)
    expect(cut[1]).toMatchObject({ x: 0.5, y: 0.2, size: 0.08 })
    expect(cut[2]).toMatchObject({ cx: -0.8, r: 0.2 }) // left outside, but kept
    expect(cut[3]).toMatchObject({ x1: 0, x2: 1, w: 0.02 })
    const again = shapesToCrop(cut, right, WHOLE, 1000, 400)
    expect(again[0]).toMatchObject({ w: 0.01, pts: [0.6, 0.2, 0.7, 0.4].map((v) => expect.closeTo(v)) })
    expect(again[2]).toMatchObject({ cx: expect.closeTo(0.1), r: 0.1 })
  })

  it('a dimension left outside does not leave its number at the edge', () => {
    const d: Dim = { kind: 'dim', x1: -0.6, y1: 0.5, x2: -0.1, y2: 0.5, text: '51.4', color: '#fff' }
    const m = (t: string, fs: number) => t.length * fs * 0.6
    expect(dimLayout(d, 500, 400, m).label).toBeNull()
    expect(dimLayout({ ...d, x2: 0.3 }, 500, 400, m).label).not.toBeNull()
  })
})

describe('zoom', () => {
  it('keeps the point under the fingers, and never shows past the photo', () => {
    const v = zoomTo({ z: 1, x: 0, y: 0 }, 2, { x: 0.25, y: 0.5 })
    expect(v).toEqual({ z: 2, x: -0.25, y: -0.5 })
    expect(zoomTo(v, 2, { x: 0.5, y: 0.5 }, { x: 5, y: -5 })).toEqual({ z: 2, x: 0, y: -1 })
    expect(zoomTo(v, 0.2, { x: 0.5, y: 0.5 })).toMatchObject({ z: 1 })
    expect(zoomTo(v, 99, { x: 0.5, y: 0.5 }).z).toBe(6)
  })
})
