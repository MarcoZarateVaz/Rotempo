import { describe, expect, it } from 'vitest'
import { dimLayout, dimPart, hitShape, moveDimEnd, moveShape, shapeBounds, shapeIsVisible, thicknessOf, withThickness, type Dim, type Shape } from '../../src/domain/photos'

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

describe('dimensions', () => {
  const dim = (o: Partial<Dim> = {}): Dim => ({ kind: 'dim', x1: 0.2, y1: 0.5, x2: 0.8, y2: 0.5, text: '51.4', color: '#FFC21A', ...o })

  it('puts the value right in the middle of the line', () => {
    const { label } = dimLayout(dim({ y2: 0.7 }), W, H, measure)
    expect(label!.cx).toBeCloseTo(500)
    expect(label!.cy).toBeCloseTo(300)
  })

  it('starts and ends on the points measured, in every style', () => {
    const near = (p: number[], q: number[]) => { expect(p[0]).toBeCloseTo(q[0]!, 6); expect(p[1]).toBeCloseTo(q[1]!, 6) }
    const [a, b] = [[0.2 * W, 0.5 * H], [0.8 * W, 0.5 * H]]
    const bars = dimLayout(dim({ style: 'bars' }), W, H, measure)
    near(bars.line[0], a!)
    near(bars.line[1], b!)
    // Bars square to the line, half to each side of the point.
    const [p, q] = bars.strokes.split('M')[1]!.split(' L').map((v) => v.split(',').map(Number))
    near([(p![0]! + q![0]!) / 2, (p![1]! + q![1]!) / 2], a!)
    expect(p![0]).toBeCloseTo(q![0]!, 6)
    near(dimLayout(dim({ style: 'dots' }), W, H, measure).line[0], a!)
    // Guides leave from the points; the line runs beside, on the photo and away from its middle.
    for (const [y, side] of [[0.7, 1], [0.3, -1], [0.99, -1]] as const) {
      const g = dimLayout(dim({ style: 'guides', y1: y, y2: y }), W, H, measure)
      near(g.strokes.split('M')[1]!.split(' L')[0]!.split(',').map(Number), [a![0]!, y * H])
      expect(Math.sign(g.line[0][1] - y * H)).toBe(side)
      expect(g.label!.y).toBeGreaterThanOrEqual(0)
      expect(g.label!.y + g.label!.h).toBeLessThanOrEqual(H)
      // Tapping the line, apart from the points, picks it.
      expect(hitShape([dim({ style: 'guides', y1: y, y2: y })], W * 0.35, g.line[0][1], W, H, 10, measure)).toBe(0)
    }
  })

  it('on a line too short for the value, puts it beside the middle and on the photo', () => {
    for (const s of [dim({ x1: 0.5, x2: 0.54 }), dim({ x1: 0.95, y1: 0.5, x2: 0.95, y2: 0.56 }), dim({ x1: 0.5, y1: 0.01, x2: 0.54, y2: 0.01 })]) {
      const b = dimLayout(s, W, H, measure).label!
      expect(b.x).toBeGreaterThanOrEqual(0)
      expect(b.x + b.w).toBeLessThanOrEqual(W)
      expect(b.y).toBeGreaterThanOrEqual(0)
      // The middle of the line stays in sight.
      const [mx, my] = [((s.x1 + s.x2) / 2) * W, ((s.y1 + s.y2) / 2) * H]
      expect(mx > b.x && mx < b.x + b.w && my > b.y && my < b.y + b.h).toBe(false)
    }
  })

  it('moves one end and leaves the other, without leaving the photo', () => {
    expect(moveDimEnd(dim(), 'start', 0.1, -0.1)).toMatchObject({ x1: expect.closeTo(0.3), y1: expect.closeTo(0.4), x2: 0.8, y2: 0.5 })
    expect(moveDimEnd(dim(), 'end', 0.9, 0)).toMatchObject({ x1: 0.2, x2: 1 })
  })

  it('a tap takes the value, the nearest end or nothing, and picks the dimension along its line', () => {
    expect(dimPart(dim(), 500, 250, W, H, 20, measure)).toBe('label')
    expect(dimPart(dim(), 210, 255, W, H, 20, measure)).toBe('start')
    expect(dimPart(dim(), 805, 255, W, H, 20, measure)).toBe('end')
    expect(dimPart(dim(), 350, 250, W, H, 20, measure)).toBe(null)
    expect(hitShape([dim()], 350, 255, W, H, 10, measure)).toBe(0)
    expect(hitShape([dim()], 350, 300, W, H, 10, measure)).toBe(-1)
  })
})

it('any thickness from 1 to 100 % is read back from the mark, and each one is thicker than the one before', () => {
  const marks: Shape[] = [
    { kind: 'arrow', x1: 0, y1: 0, x2: 1, y2: 1, color: '#fff' },
    { kind: 'pen', pts: [0, 0, 1, 1], color: '#fff', tip: 'glow' },
    { kind: 'text', x: 0, y: 0, text: 'a', color: '#fff' },
  ]
  for (const m of marks) {
    let last = 0
    for (let pct = 1; pct <= 100; pct++) {
      const s = withThickness(m, pct)
      const v = (s.kind === 'text' ? s.size : s.w)!
      expect(v).toBeGreaterThan(last)
      expect(thicknessOf(s)).toBe(pct)
      last = v
    }
  }
})
