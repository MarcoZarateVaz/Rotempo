import { describe, expect, it } from 'vitest'
import { hitShape, moveShape, shapeBounds, shapeIsVisible, type Shape } from '../../src/domain/photos'

const measure = (text: string, fs: number) => text.length * fs * 0.6
const W = 1000
const H = 500

describe('photo marks', () => {
  it('a tap with the pen leaves no dot; a drag does', () => {
    expect(shapeIsVisible({ kind: 'pen', pts: [0.5, 0.5], color: '#fff' })).toBe(false)
    expect(shapeIsVisible({ kind: 'pen', pts: [0.5, 0.5, 0.52, 0.5], color: '#fff' })).toBe(true)
  })

  it('moves every kind of shape by the same offset', () => {
    const shapes: Shape[] = [
      { kind: 'pen', pts: [0.1, 0.2, 0.3, 0.4], color: '#fff' },
      { kind: 'text', x: 0.1, y: 0.2, text: 'a', color: '#fff' },
      { kind: 'circle', cx: 0.1, cy: 0.2, r: 0.1, color: '#fff' },
      { kind: 'arrow', x1: 0.1, y1: 0.2, x2: 0.3, y2: 0.4, color: '#fff' },
    ]
    const moved = shapes.map((s) => moveShape(s, 0.1, -0.1))
    expect(moved[0]).toMatchObject({ pts: [0.2, 0.1, 0.4, 0.3].map((v) => expect.closeTo(v)) })
    expect(moved[1]).toMatchObject({ x: expect.closeTo(0.2), y: expect.closeTo(0.1) })
    expect(moved[2]).toMatchObject({ cx: expect.closeTo(0.2), cy: expect.closeTo(0.1), r: 0.1 })
    expect(moved[3]).toMatchObject({ x1: expect.closeTo(0.2), y1: expect.closeTo(0.1), x2: expect.closeTo(0.4), y2: expect.closeTo(0.3) })
  })

  it('a mark dragged past the edge stops at the edge, so it stays on the photo and can be picked again', () => {
    const text: Shape = { kind: 'text', x: 0.5, y: 0.9, text: 'Golpe', color: '#fff' }
    expect(moveShape(text, 0.2, 0.5)).toMatchObject({ x: expect.closeTo(0.7), y: 1 })
    const box: Shape = { kind: 'rect', x1: 0.2, y1: 0.2, x2: 0.6, y2: 0.5, color: '#fff' }
    expect(moveShape(box, -0.9, 0.9)).toMatchObject({ x1: 0, x2: expect.closeTo(0.4), y1: expect.closeTo(0.7), y2: 1 })
    const pen: Shape = { kind: 'pen', pts: [0.1, 0.1, 0.3, 0.2], color: '#fff' }
    expect(moveShape(pen, 2, -2)).toMatchObject({ pts: [0.8, 0, 1, 0.1].map((v) => expect.closeTo(v)) })
    const moved = moveShape(text, 0.2, 0.5)
    expect(hitShape([moved], 0.71 * W, 1 * H, W, H, 10, measure)).toBe(0)
  })

  it('picks lines near the line, boxes inside, and the smallest when they overlap', () => {
    const big: Shape = { kind: 'rect', x1: 0, y1: 0, x2: 1, y2: 1, color: '#fff' }
    const arrow: Shape = { kind: 'arrow', x1: 0.1, y1: 0.1, x2: 0.5, y2: 0.1, color: '#fff' }
    const text: Shape = { kind: 'text', x: 0.6, y: 0.8, text: 'Desgaste', color: '#fff' }
    const shapes = [big, arrow, text]
    expect(hitShape(shapes, 300, 52, W, H, 10, measure)).toBe(1) // on the arrow
    expect(hitShape(shapes, 300, 200, W, H, 10, measure)).toBe(0) // only inside the big box
    expect(hitShape(shapes, 650, 400, W, H, 10, measure)).toBe(2) // on the text
    expect(hitShape([arrow], 300, 200, W, H, 10, measure)).toBe(-1)
    const b = shapeBounds(text, W, H, measure)
    expect(b.w).toBeCloseTo(8 * 0.035 * 1000 * 0.6)
  })
})
