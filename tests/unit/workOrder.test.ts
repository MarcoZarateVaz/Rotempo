import { describe, expect, it } from 'vitest'
import { isWorkOrderDigits, normalizeOrder, orderKey, woDigits } from '../../src/domain/workOrder'

describe('work order numbers', () => {
  it('keeps only up to 6 digits from what is typed', () => {
    expect(woDigits('wo-10 4172')).toBe('104172')
    expect(woDigits('1041729')).toBe('104172')
    expect(isWorkOrderDigits('104172')).toBe(true)
    expect(isWorkOrderDigits('10417')).toBe(false)
  })
  it('writes every spelling of a WO the same way, and leaves old free text alone', () => {
    for (const s of ['WO-104172', 'wo 104172', 'WO104172', '104172', ' w.o. 104172 ']) expect(normalizeOrder(s)).toBe('WO-104172')
    expect(normalizeOrder('ORD-2291')).toBe('ORD-2291')
    expect(normalizeOrder('  ')).toBeUndefined()
    expect(orderKey('wo-104172')).toBe(orderKey('104172'))
  })
})
