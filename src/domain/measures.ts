import type { Measure } from './types'

type Values = Measure['values']

export const byCreated = (a: { createdAt: number; id: string }, b: { createdAt: number; id: string }) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)

/** Grippers to show: the job's quantity, or more when more were measured (the quantity was lowered later). */
export const pieceCount = (quantity: number, measures: Array<Pick<Measure, 'values'>>) =>
  Math.max(quantity, ...measures.map((m) => m.values.findLastIndex((v) => v != null) + 1))

/** Grippers with every measurement taken. */
export const piecesDone = (rows: number, measures: Array<Pick<Measure, 'values'>>) =>
  Array.from({ length: rows }, (_, i) => i).filter((i) => measures.length > 0 && measures.every((m) => m.values[i] != null)).length

/**
 * The same measurement taken on two phones, gripper by gripper. Where both measured the same gripper and got
 * different numbers, `keep` says whose stays; without it they can't be joined (undefined).
 */
export function joinValues(mine: Values, theirs: Values, keep?: 'mine' | 'theirs'): Values | undefined {
  const out: Values = []
  for (let i = 0; i < Math.max(mine.length, theirs.length); i++) {
    const a = mine[i] ?? null, b = theirs[i] ?? null
    if (a !== null && b !== null && a !== b && !keep) return undefined
    out.push(keep === 'theirs' ? b ?? a : a ?? b)
  }
  return out
}

/** What was typed, in mm (comma or point). Empty = null; undefined = not a measurement. */
export function parseMm(text: string): number | null | undefined {
  const s = text.trim().replace(/\s*mm$/i, '').replace(',', '.')
  if (!s) return null
  return /^\d*\.?\d+$|^\d+\.$/.test(s) ? Number(s) : undefined
}
