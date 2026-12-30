import type { PartUsed, TimeEntry, WorkSchedule } from './types'
import { addDays, startOfWeek } from './time'
import { effectiveMs, waitingMs } from './worktime'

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
