import { describe, expect, it } from 'vitest'
import { dueState, delayCauses, frequentFailures, warehouseErrors, weeklyWork, DUE_SOON_MS } from '../../src/domain/insights'
import { pdfSafe } from '../../src/domain/pdfText'
import { applicableChecklists } from '../../src/domain/checklists'
import { buildWorkbookTables, loadReportData, makeCtx } from '../../src/features/reports/reportData'
import { loadDemoData } from '../../src/data/demo'
import type { ChecklistTemplate, ItemSheet, Job, PartUsed, TimeEntry } from '../../src/domain/types'
import { freshDb } from './helpers'

const H = 3600_000
const base = { createdAt: 0, updatedAt: 0 }
const job = (o: Partial<Job>): Job => ({ id: 'j', ...base, jobTypeId: 't', quantity: 1, status: 'in_progress', timingMode: 'total', isRework: false, excludeFromStats: false, isRetroactive: false, receivedAt: 0, ...o })

describe('due dates', () => {
  const now = new Date(2026, 5, 10, 12).getTime()
  it('flags overdue and due-soon open jobs only', () => {
    expect(dueState(job({ dueAt: now - 1 }), now)).toBe('overdue')
    expect(dueState(job({ dueAt: now + DUE_SOON_MS - 1 }), now)).toBe('soon')
    expect(dueState(job({ dueAt: now + DUE_SOON_MS + H }), now)).toBeUndefined()
    expect(dueState(job({ dueAt: now - 1, status: 'done' }), now)).toBeUndefined()
    expect(dueState(job({}), now)).toBeUndefined()
  })
})

describe('insights', () => {
  const now = new Date(2026, 5, 10, 12).getTime() // a Wednesday
  const e = (o: Partial<TimeEntry>): TimeEntry => ({ id: Math.random().toString(), ...base, jobId: 'j', kind: 'work', startAt: 0, endAt: 0, source: 'manual', ...o })
  it('sums weekly work and splits sessions across week boundaries', () => {
    const mondayThisWeek = new Date(2026, 5, 8, 0).getTime()
    const rows = weeklyWork([e({ startAt: mondayThisWeek - H, endAt: mondayThisWeek + 2 * H }), e({ kind: 'pause', startAt: now - H, endAt: now })], now, 2)
    expect(rows).toHaveLength(2)
    expect(rows[0]!.value).toBe(H)
    expect(rows[1]!.value).toBe(2 * H)
  })
  it('groups delay causes and skips non-working pauses', () => {
    const rows = delayCauses([
      e({ kind: 'pause', pauseReasonId: 'parts', startAt: 0, endAt: 2 * H }),
      e({ kind: 'pause', pauseReasonId: 'meal', startAt: 0, endAt: 5 * H }),
      e({ kind: 'pause', pauseReasonId: 'tool', startAt: 0, endAt: H }),
    ], now, (id) => id === 'meal')
    expect(rows.map((r) => r.key)).toEqual(['parts', 'tool'])
  })
  it('counts warehouse errors by reason', () => {
    const p = (o: Partial<PartUsed>): PartUsed => ({ id: Math.random().toString(), ...base, jobId: 'j', partNumber: 'X', quantity: 1, deliveredCorrect: true, ...o })
    const s = warehouseErrors([p({}), p({ deliveredCorrect: false, errorReason: 'Wrong number ', waitMinutes: 30 }), p({ deliveredCorrect: false, errorReason: 'wrong  number' }), p({ deliveredCorrect: false, deletedAt: 1 })])
    expect(s).toMatchObject({ total: 3, wrong: 2, waitMinutes: 30 })
    expect(s.reasons).toEqual([{ key: 'wrong number', value: 2 }])
  })
  it('counts frequent failures from typed text, case-insensitively', () => {
    const sh = (values: Record<string, string>): ItemSheet => ({ id: Math.random().toString(), ...base, jobId: 'j', jobItemId: 'i', phase: 'arrival', values, torqueReadings: [], torqueUnit: 'lbf_in', diffReasons: {} })
    const rows = frequentFailures([sh({ damage: 'Golpe, desgaste' }), sh({ damage: 'desgaste', replacedParts: 'Sello' })])
    expect(rows[0]).toEqual({ key: 'desgaste', value: 2 })
    expect(rows).toHaveLength(3)
  })
})

describe('pdfSafe', () => {
  it('keeps Spanish/Italian accents and maps other symbols', () => {
    expect(pdfSafe('Revisión – città “ok” …')).toBe('Revisión - città "ok" ...')
    expect(pdfSafe('Dvořák')).toBe('Dvorák')
    expect(pdfSafe('⚙ Trabajo')).toBe(' Trabajo')
    expect(pdfSafe(undefined)).toBe('')
  })
})

describe('checklists', () => {
  const c = (o: Partial<ChecklistTemplate>): ChecklistTemplate => ({ id: Math.random().toString(), ...base, name: 'c', items: [], active: true, ...o })
  it('matches by type, model and stage; unset means any', () => {
    const lists = [c({ name: 'any' }), c({ name: 'type', jobTypeId: 't1' }), c({ name: 'model', jobTypeId: 't1', modelId: 'm1' }), c({ name: 'stage', stageTemplateId: 's1' }), c({ name: 'off', active: false })]
    expect(applicableChecklists(lists, 't1', 'm1', undefined).map((x) => x.name)).toEqual(['any', 'type', 'model'])
    expect(applicableChecklists(lists, 't2', undefined, undefined).map((x) => x.name)).toEqual(['any'])
    expect(applicableChecklists(lists, 't2', undefined, 's1').map((x) => x.name)).toEqual(['stage'])
  })
})

describe('excel tables', () => {
  it('builds every sheet from the demo data with matching column counts', async () => {
    const db = await freshDb()
    await loadDemoData(db)
    const data = await loadReportData(db)
    const tables = buildWorkbookTables(data, makeCtx(data, (k) => k, true))
    expect(Object.keys(tables)).toEqual(['excel.sheetJobs', 'excel.sheetStages', 'excel.sheetSessions', 'excel.sheetParts', 'excel.sheetSheets', 'excel.sheetAverages'])
    for (const rows of Object.values(tables)) for (const r of rows) expect(r.length).toBe(rows[0]!.length)
    expect(tables['excel.sheetJobs']!.length).toBe(data.jobs.length + 1)
    expect(tables['excel.sheetParts']!.some((r) => r.includes('DEMO-P-009'))).toBe(true)
    const personal = buildWorkbookTables(data, makeCtx(data, (k) => k, false))
    expect(personal['excel.sheetParts']).toBeUndefined()
    expect(personal['excel.sheetJobs']![0]).not.toContain('jobs.customer')
    await db.delete()
  })
})

describe('reading a QR label', () => {
  it('finds the piece id in a Rotempo label and ignores other codes', async () => {
    const { itemIdFromQr } = await import('../../src/features/reports/qrText')
    expect(itemIdFromQr('https://shop.example/rotempo/#/admin/items/3f2a-91bc')).toBe('3f2a-91bc')
    expect(itemIdFromQr('https://example.com/other')).toBeNull()
  })
})

describe('reading a QR label without the browser reader (iPhone)', () => {
  it('jsQR decodes a label made by the app', async () => {
    const QRCode = (await import('qrcode')).default
    const jsQR = (await import('jsqr')).default
    const text = 'https://shop.example/#/admin/items/abc-123'
    const qr = QRCode.create(text, { errorCorrectionLevel: 'M' })
    const n = qr.modules.size
    const scale = 6
    const margin = 4
    const size = (n + margin * 2) * scale
    const px = new Uint8ClampedArray(size * size * 4).fill(255)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (!qr.modules.get(y, x)) continue
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        const i = (((y + margin) * scale + dy) * size + (x + margin) * scale + dx) * 4
        px[i] = px[i + 1] = px[i + 2] = 0
      }
    }
    expect(jsQR(px, size, size)?.data).toBe(text)
  })
})
