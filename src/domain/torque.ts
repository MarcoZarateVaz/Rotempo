/**
 * Spindle torque readings taken on the test machine (one row per spindle,
 * values in N·m as the machine shows them). Pure helpers: no limits are built in.
 */
export const TORQUE_VALUE_KEYS = ['min', 'mean', 'max', 'oscil', 'dev'] as const
export type TorqueValueKey = (typeof TORQUE_VALUE_KEYS)[number]
/** Keys the form edits: the machine values plus the single torque-wrench reading. */
export const TORQUE_ALL_KEYS = [...TORQUE_VALUE_KEYS, 'value'] as const
export type TorqueAnyKey = (typeof TORQUE_ALL_KEYS)[number]
/**
 * How a job's torque is taken:
 *  - 'machine': spindle test machine, Min/Mean/Max/Oscil/Dev in N·m;
 *  - 'wrench': one reading per piece in lb·ft (heads), with an optional target written by the user.
 */
export type TorqueMode = 'machine' | 'wrench'
/** Default quick choices for the test torque of heads, lb·ft; changed in Settings (any other value can be typed). */
export const TORQUE_TARGET_PRESETS: readonly number[] = [10, 16, 25]
export const MAX_TORQUE_PRESETS = 6

/** Adds a quick choice: positive, not repeated, kept in order, at most MAX_TORQUE_PRESETS. */
export function addPreset(list: readonly number[], v: number | undefined): number[] {
  if (v === undefined || !(v > 0) || list.includes(v) || list.length >= MAX_TORQUE_PRESETS) return [...list]
  return [...list, v].sort((a, b) => a - b)
}
/** How a row was taken; rows saved before 1.15.0's mixed jobs carry no mode and are told apart by their values. */
export const rowMode = (m: { mode?: TorqueMode; value?: number; target?: number }): TorqueMode =>
  m.mode ?? (m.value !== undefined || m.target !== undefined ? 'wrench' : 'machine')

/** Heads default to the torque wrench, everything else to the test machine. The user can switch. */
export const defaultTorqueMode = (jobTypeBuiltinKey?: string): TorqueMode => (jobTypeBuiltinKey === 'head' ? 'wrench' : 'machine')
export type TorqueHead = 'A' | 'B'

/** Reads a typed number; accepts a decimal comma. Empty or invalid → undefined. */
export function parseReading(s: string): number | undefined {
  const v = s.trim().replace(',', '.')
  // Plain decimals only: Number() would also take "0x1A", "1e3" or "Infinity".
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(v)) return undefined
  const n = Number(v)
  return n === 0 ? 0 : n // "-0" is stored and shown as 0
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

/** Limits set on the spindle test machine (Heads parameters screen, heads A and B), N·m. Shown for reference only. */
export const TORQUE_LIMIT_DEFAULT = 0.55
export const TORQUE_DEV_LIMIT_DEFAULT = 0.07
export interface TorqueLimits { limit?: number; dev?: number }

/** Limits in Settings: undefined = the machine's defaults, null = turned off. */
export const limitsFromSettings = (s: { torqueLimit?: number | null; torqueDevLimit?: number | null }): TorqueLimits => ({
  limit: s.torqueLimit === null ? undefined : s.torqueLimit ?? TORQUE_LIMIT_DEFAULT,
  dev: s.torqueDevLimit === null ? undefined : s.torqueDevLimit ?? TORQUE_DEV_LIMIT_DEFAULT,
})

/**
 * The limits saved with a row (a missing one was off). Rows from before 1.19 saved none, so none are shown for them:
 * today's limits are not presented as the ones they were measured with.
 */
export const limitsOf = (r: { limit?: number; devLimit?: number; limitsSaved?: boolean }): TorqueLimits =>
  r.limitsSaved ? { limit: r.limit, dev: r.devLimit } : {}

/** The different limit sets used by a list of rows, in order of first use (usually just one). */
export function limitSets(rows: Array<{ limit?: number; devLimit?: number; limitsSaved?: boolean }>): TorqueLimits[] {
  const out: TorqueLimits[] = []
  for (const r of rows) {
    const l = limitsOf(r)
    if (l.limit === undefined && l.dev === undefined) continue
    if (!out.some((o) => o.limit === l.limit && o.dev === l.dev)) out.push(l)
  }
  return out
}

/** Shows a reading with three decimals as the machine does (four when it was typed with four). */
export const formatReading = (n: number | undefined, locale: string) =>
  n === undefined ? '' : new Intl.NumberFormat(locale, { minimumFractionDigits: 3, maximumFractionDigits: 4 }).format(n)
