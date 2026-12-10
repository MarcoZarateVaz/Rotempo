/**
 * Spindle torque readings taken on the test machine (one row per spindle,
 * values in N·m as the machine shows them). Pure helpers: no limits are built in.
 */
export const TORQUE_VALUE_KEYS = ['min', 'mean', 'max', 'oscil', 'dev'] as const
export type TorqueValueKey = (typeof TORQUE_VALUE_KEYS)[number]
export type TorqueHead = 'A' | 'B'

/** Reads a typed number; accepts a decimal comma. Empty or invalid → undefined. */
export function parseReading(s: string): number | undefined {
  const v = s.trim().replace(',', '.')
  if (v === '' || v === '-' || v === '.') return undefined
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

/** Next spindle number after the given one: "2706" → "2707", "SP-09" → "SP-10". Without digits, "". */
export function nextSpindle(prev: string | undefined): string {
  const m = prev?.trim().match(/^(.*?)(\d+)$/)
  if (!m) return ''
  const digits = m[2]!
  const next = String(BigInt(digits) + 1n).padStart(digits.length, '0')
  return `${m[1]}${next}`
}

/** Readings that look mistyped: min above mean, mean above max, or min above max. */
export function readingWarnings(r: Partial<Record<TorqueValueKey, number>>): Array<'minMean' | 'meanMax' | 'minMax'> {
  const out: Array<'minMean' | 'meanMax' | 'minMax'> = []
  const { min, mean, max } = r
  if (min !== undefined && mean !== undefined && min > mean) out.push('minMean')
  if (mean !== undefined && max !== undefined && mean > max) out.push('meanMax')
  if (!out.length && min !== undefined && max !== undefined && min > max) out.push('minMax')
  return out
}

/** Shows a reading with three decimals as the machine does (four when it was typed with four). */
export const formatReading = (n: number | undefined, locale: string) =>
  n === undefined ? '' : new Intl.NumberFormat(locale, { minimumFractionDigits: 3, maximumFractionDigits: 4 }).format(n)
