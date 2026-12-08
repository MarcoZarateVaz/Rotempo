/**
 * Technical sheet logic (arrival vs. departure). Pure functions: no specs,
 * tolerances or torque values are built in; everything comes from the user.
 */
export type TorqueUnit = 'lbf_in' | 'N_m'
export const LBF_IN_TO_NM = 0.112984829 // exact unit conversion factor (physics, not a spec)

export const convertTorque = (v: number, from: TorqueUnit, to: TorqueUnit) =>
  from === to ? v : from === 'lbf_in' ? v * LBF_IN_TO_NM : v / LBF_IN_TO_NM

export function average(values: number[]): number | null {
  const v = values.filter((x) => Number.isFinite(x))
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

export type FieldType = 'number' | 'text' | 'select' | 'torque'

export interface SheetFieldDef {
  key: string
  type: FieldType
  /** Built-in fields have a translation key; custom ones a label. */
  builtinKey?: string
  label?: string
  options?: string[]
  unit?: string
  /** Max allowed difference arrival→departure for numbers before highlighting (user-set). */
  tolerance?: number
  /** Never copied by "copy arrival settings" (e.g. measured torque). */
  noCopy?: boolean
}

export type SheetValues = Record<string, string | number | undefined>

export interface SheetData {
  values: SheetValues
  /** Measured torque readings */
  torqueReadings: number[]
  torqueUnit: TorqueUnit
}

/** Fields shipped with the app. Options are editable per type/model. */
export const BUILTIN_FIELDS: SheetFieldDef[] = [
  { key: 'adjustedTorque', builtinKey: 'adjustedTorque', type: 'text' },
  { key: 'measuredTorque', builtinKey: 'measuredTorque', type: 'torque', noCopy: true },
  { key: 'bigSpringColor', builtinKey: 'bigSpringColor', type: 'select', options: [] },
  { key: 'smallSpringLines', builtinKey: 'smallSpringLines', type: 'select', options: ['3', '4', '5', '6'] },
  { key: 'damage', builtinKey: 'damage', type: 'text' },
  { key: 'replacedParts', builtinKey: 'replacedParts', type: 'text' },
  { key: 'observations', builtinKey: 'observations', type: 'text' },
]

/** "Copy arrival settings": copies values except fields marked noCopy (measured torque is never copied). */
export function copyArrival(arrival: SheetData, fields: SheetFieldDef[]): SheetData {
  const skip = new Set(fields.filter((f) => f.noCopy).map((f) => f.key))
  const values: SheetValues = {}
  for (const [k, v] of Object.entries(arrival.values)) if (!skip.has(k)) values[k] = v
  return { values, torqueReadings: [], torqueUnit: arrival.torqueUnit }
}

export const fieldValue = (d: SheetData | undefined, f: SheetFieldDef): string | number | undefined => {
  if (!d) return undefined
  if (f.type === 'torque') {
    const a = average(d.torqueReadings)
    return a === null ? undefined : a
  }
  return d.values[f.key]
}

export interface Difference {
  key: string
  arrival?: string | number
  departure?: string | number
  /** numeric difference (departure − arrival), when both numeric */
  delta?: number
  outOfTolerance: boolean
}

const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined)
const empty = (v: unknown) => v === undefined || v === null || v === ''

/**
 * Compares arrival vs departure. A field "differs" when both are filled and
 * not equal; numeric fields with a tolerance only count when |delta| > tolerance.
 * Torque is compared in the arrival unit.
 */
export function compareSheets(arrival: SheetData | undefined, departure: SheetData | undefined, fields: SheetFieldDef[]): Difference[] {
  if (!arrival || !departure) return []
  const out: Difference[] = []
  for (const f of fields) {
    let a = fieldValue(arrival, f)
    let d = fieldValue(departure, f)
    if (f.type === 'torque' && typeof d === 'number' && departure.torqueUnit !== arrival.torqueUnit) d = convertTorque(d, departure.torqueUnit, arrival.torqueUnit)
    if (empty(a) || empty(d)) continue
    const na = num(a)
    const nd = num(d)
    if (na !== undefined && nd !== undefined) {
      const delta = nd - na
      const outOfTolerance = f.tolerance !== undefined ? Math.abs(delta) > f.tolerance : Math.abs(delta) > 1e-9
      if (outOfTolerance || Math.abs(delta) > 1e-9) out.push({ key: f.key, arrival: na, departure: nd, delta, outOfTolerance })
      a = na
      d = nd
      continue
    }
    if (String(a).trim().toLowerCase() !== String(d).trim().toLowerCase()) out.push({ key: f.key, arrival: a, departure: d, outOfTolerance: true })
  }
  return out
}

/** Reference spec captured by the user for a model (optionally a customer). */
export interface Spec {
  fieldKey: string
  min?: number
  max?: number
  /** Expected text value (e.g. spring colour) */
  expected?: string
  unit?: TorqueUnit | string
}

export function checkSpec(value: string | number | undefined, spec: Spec, valueUnit?: TorqueUnit): 'ok' | 'low' | 'high' | 'mismatch' | 'none' {
  if (empty(value)) return 'none'
  if (spec.expected !== undefined && spec.expected !== '') return String(value).trim().toLowerCase() === spec.expected.trim().toLowerCase() ? 'ok' : 'mismatch'
  let n = num(value)
  if (n === undefined) return 'none'
  if (valueUnit && (spec.unit === 'lbf_in' || spec.unit === 'N_m') && spec.unit !== valueUnit) n = convertTorque(n, valueUnit, spec.unit)
  if (spec.min !== undefined && n < spec.min) return 'low'
  if (spec.max !== undefined && n > spec.max) return 'high'
  return 'ok'
}

/** Picks the most specific spec: customer+model beats model-only. */
export function pickSpec<T extends Spec & { customerId?: string }>(specs: T[], fieldKey: string, customerId?: string): T | undefined {
  const forField = specs.filter((s) => s.fieldKey === fieldKey)
  return forField.find((s) => customerId && s.customerId === customerId) ?? forField.find((s) => !s.customerId)
}
