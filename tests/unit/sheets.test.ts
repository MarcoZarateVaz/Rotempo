import { describe, expect, it } from 'vitest'
import { average, BUILTIN_FIELDS, checkSpec, compareSheets, convertTorque, copyArrival, pickSpec, type SheetData } from '../../src/domain/sheets'
import { fitWithin } from '../../src/domain/photos'

const sheet = (values: SheetData['values'], torqueReadings: number[] = [], torqueUnit: SheetData['torqueUnit'] = 'lbf_in'): SheetData => ({ values, torqueReadings, torqueUnit })

describe('technical sheet', () => {
  it('averages torque readings', () => {
    expect(average([10, 12, 14])).toBe(12)
    expect(average([])).toBeNull()
  })
  it('converts lbf·in and N·m both ways', () => {
    expect(convertTorque(100, 'lbf_in', 'N_m')).toBeCloseTo(11.2985, 3)
    expect(convertTorque(convertTorque(37, 'N_m', 'lbf_in'), 'lbf_in', 'N_m')).toBeCloseTo(37, 9)
  })
  it('copies arrival settings but never the measured torque', () => {
    const a = sheet({ adjustedTorque: 'pos 3', bigSpringColor: 'azul' }, [10, 11])
    const d = copyArrival(a, BUILTIN_FIELDS)
    expect(d.values).toEqual({ adjustedTorque: 'pos 3', bigSpringColor: 'azul' })
    expect(d.torqueReadings).toEqual([])
  })
  it('highlights differences respecting the user tolerance', () => {
    const fields = BUILTIN_FIELDS.map((f) => (f.key === 'measuredTorque' ? { ...f, tolerance: 0.5 } : f))
    const a = sheet({ adjustedTorque: 'pos 3', bigSpringColor: 'Azul' }, [10, 10])
    const within = compareSheets(a, sheet({ adjustedTorque: 'pos 3', bigSpringColor: 'azul' }, [10.4]), fields)
    expect(within.find((x) => x.key === 'measuredTorque')?.outOfTolerance).toBe(false)
    expect(within.find((x) => x.key === 'bigSpringColor')).toBeUndefined() // case-insensitive
    const out = compareSheets(a, sheet({ adjustedTorque: 'pos 4' }, [11]), fields)
    expect(out.find((x) => x.key === 'adjustedTorque')?.outOfTolerance).toBe(true)
    expect(out.find((x) => x.key === 'measuredTorque')).toMatchObject({ delta: 1, outOfTolerance: true })
  })
  it('compares torque across units', () => {
    const diffs = compareSheets(sheet({}, [100], 'lbf_in'), sheet({}, [convertTorque(100, 'lbf_in', 'N_m')], 'N_m'), BUILTIN_FIELDS)
    expect(diffs.find((x) => x.key === 'measuredTorque')).toBeUndefined()
  })
  it('checks user-entered reference specs', () => {
    expect(checkSpec(5, { fieldKey: 'x', min: 4, max: 6 })).toBe('ok')
    expect(checkSpec(3, { fieldKey: 'x', min: 4 })).toBe('low')
    expect(checkSpec(7, { fieldKey: 'x', max: 6 })).toBe('high')
    expect(checkSpec('Rojo', { fieldKey: 'c', expected: 'rojo' })).toBe('ok')
    expect(checkSpec('Azul', { fieldKey: 'c', expected: 'rojo' })).toBe('mismatch')
    expect(checkSpec(undefined, { fieldKey: 'x', min: 1 })).toBe('none')
    // 100 lbf·in ≈ 11.3 N·m against a N·m spec
    expect(checkSpec(100, { fieldKey: 't', min: 11, max: 12, unit: 'N_m' }, 'lbf_in')).toBe('ok')
  })
  it('prefers the customer-specific spec', () => {
    const specs = [{ fieldKey: 't', min: 1 }, { fieldKey: 't', min: 2, customerId: 'C' }]
    expect(pickSpec(specs, 't', 'C')?.min).toBe(2)
    expect(pickSpec(specs, 't', 'D')?.min).toBe(1)
  })
  it('fits photos within the max size keeping aspect ratio', () => {
    expect(fitWithin(4000, 3000, 2560)).toEqual({ width: 2560, height: 1920 })
    expect(fitWithin(800, 600, 2560)).toEqual({ width: 800, height: 600 })
  })
})
