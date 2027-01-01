/**
 * Technical sheet logic (arrival vs. departure). Pure functions: no specs,
 * tolerances or torque values are built in; everything comes from the user.
 */
export type TorqueUnit = 'lbf_in' | 'N_m'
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
  { key: 'measuredTorque', builtinKey: 'measuredTorque', type: 'torque' },
  { key: 'bigSpringColor', builtinKey: 'bigSpringColor', type: 'select', options: [] },
  { key: 'smallSpringLines', builtinKey: 'smallSpringLines', type: 'select', options: ['3', '4', '5', '6'] },
  { key: 'damage', builtinKey: 'damage', type: 'text' },
  { key: 'replacedParts', builtinKey: 'replacedParts', type: 'text' },
  { key: 'observations', builtinKey: 'observations', type: 'text' },
]

export const fieldValue = (d: SheetData | undefined, f: SheetFieldDef): string | number | undefined => {
  if (!d) return undefined
  if (f.type === 'torque') {
    const a = average(d.torqueReadings)
    return a === null ? undefined : a
  }
  return d.values[f.key]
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
