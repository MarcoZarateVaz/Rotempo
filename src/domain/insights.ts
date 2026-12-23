import type { Job, PartUsed, ItemSheet, TimeEntry, WorkSchedule } from './types'
import { addDays, startOfWeek } from './time'
import { effectiveMs, waitingMs } from './worktime'

export const DUE_SOON_MS = 2 * 24 * 3600 * 1000

/**
 * 'overdue' past the promised date, 'soon' within two days, for jobs still open.
 * Since 1.40 the promised date is not used (Joker took it out): pass `{ useDue: true }` only where the old rule is wanted.
 */
export function dueState(job: Job, now: number, opts?: { useDue?: boolean }): 'overdue' | 'soon' | undefined {
  if (!opts?.useDue) return undefined
  if (!job.dueAt || job.status === 'done' || job.status === 'shipped') return undefined
  if (job.dueAt < now) return 'overdue'
  if (job.dueAt - now <= DUE_SOON_MS) return 'soon'
  return undefined
}

export interface Bar { key: string; value: number }

/** Work hours (ms) per week for the last `weeks` weeks, oldest first. Splits sessions that cross week boundaries. */
export function weeklyWork(entries: TimeEntry[], now: number, weeks = 8, schedule?: WorkSchedule): Bar[] {
  const end = addDays(startOfWeek(now), 7)
  const out: Bar[] = []
  for (let i = weeks; i >= 1; i--) {
    const from = addDays(end, -7 * i)
    const to = addDays(from, 7)
    let ms = 0
    for (const e of entries) {
      if (e.deletedAt || e.kind !== 'work') continue
      const s = Math.max(e.startAt, from)
      const f = Math.min(e.endAt ?? now, to)
      if (f > s) ms += effectiveMs({ startAt: s, endAt: f, overtime: e.overtime, shift: e.shift, personId: e.personId }, now, schedule)
    }
    out.push({ key: String(from), value: ms })
  }
  return out
}

/** Paused time (ms) by pause reason, excluding non-working pauses (meals etc.). Largest first. */
export function delayCauses(entries: TimeEntry[], now: number, isNonWorking: (reasonId: string) => boolean, from?: number, schedule?: WorkSchedule): Bar[] {
  const m = new Map<string, number>()
  for (const e of entries) {
    if (e.deletedAt || e.kind !== 'pause' || !e.pauseReasonId || isNonWorking(e.pauseReasonId)) continue
    if (from !== undefined && e.startAt < from) continue
    m.set(e.pauseReasonId, (m.get(e.pauseReasonId) ?? 0) + waitingMs(e, now, schedule))
  }
  return [...m].map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value)
}

export interface WarehouseSummary { total: number; wrong: number; waitMinutes: number; reasons: Bar[] }

/** Warehouse delivery errors: counts of wrong deliveries grouped by the reason text. */
export function warehouseErrors(parts: PartUsed[]): WarehouseSummary {
  const live = parts.filter((p) => !p.deletedAt)
  const wrong = live.filter((p) => !p.deliveredCorrect)
  const m = new Map<string, number>()
  for (const p of wrong) {
    const k = normalize(p.errorReason) || '—'
    m.set(k, (m.get(k) ?? 0) + 1)
  }
  return {
    total: live.length,
    wrong: wrong.length,
    waitMinutes: live.reduce((a, p) => a + (p.waitMinutes ?? 0), 0),
    reasons: [...m].map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value),
  }
}

const normalize = (s?: string) => (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

/**
 * Most frequent failures: what the user typed under "damage" and "replaced parts" on arrival
 * sheets, split by comma / semicolon / new line and counted case-insensitively.
 */
export function frequentFailures(sheets: ItemSheet[], keys = ['damage', 'replacedParts'], limit = 8): Bar[] {
  const m = new Map<string, { label: string; n: number }>()
  for (const s of sheets) {
    if (s.deletedAt) continue
    for (const k of keys) {
      const v = s.values[k]
      if (typeof v !== 'string') continue
      for (const part of v.split(/[,;\n]/)) {
        const n = normalize(part)
        if (!n) continue
        const cur = m.get(n) ?? { label: part.trim(), n: 0 }
        cur.n++
        m.set(n, cur)
      }
    }
  }
  return [...m.values()].map((x) => ({ key: x.label, value: x.n })).sort((a, b) => b.value - a.value).slice(0, limit)
}
