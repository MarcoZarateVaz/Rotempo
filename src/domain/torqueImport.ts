import { TORQUE_VALUE_KEYS, parseReading, type TorqueValueKey } from './torque'

/**
 * Spindle readings typed in a spreadsheet (1.29): one row per spindle with its SN and the five
 * test-machine values. Works with the app's template and with most sheets people already have:
 * the header row is found by its names (any language, any order, accents and case ignored);
 * without one, the columns are read in the template's order (SN, Min, Mean, Max, Oscil, Dev, OK, Note).
 */
export interface ImportedSpindle {
  /** Line in the sheet (1 = first), to point at a problem. */
  line: number
  spindle: string
  min?: number
  mean?: number
  max?: number
  oscil?: number
  dev?: number
  ok?: false
  note?: string
}
export interface SpindleImport { rows: ImportedSpindle[]; skipped: Array<{ line: number; reason: 'noValues' | 'badNumber' }>; headerFound: boolean }

type Col = 'spindle' | TorqueValueKey | 'ok' | 'note'
export const TEMPLATE_COLUMNS: readonly Col[] = ['spindle', ...TORQUE_VALUE_KEYS, 'ok', 'note']

const norm = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
/** Header names understood for each column (normalized: lower case, no accents, no spaces or signs). */
const NAMES: Record<Col, string[]> = {
  spindle: ['sn', 'serie', 'serial', 'serialnumber', 'numerodeserie', 'spindle', 'spindlesn', 'nserie', 'numero', 'no', 'mandrino', 'seriale'],
  min: ['min', 'minimo', 'minimum', 'minnm'],
  mean: ['mean', 'media', 'promedio', 'avg', 'average', 'meannm'],
  max: ['max', 'maximo', 'maximum', 'maxnm'],
  oscil: ['oscil', 'osc', 'oscilacion', 'oscillation', 'oscillazione', 'oscilnm'],
  dev: ['dev', 'desv', 'desviacion', 'deviation', 'deviazione', 'devnm'],
  ok: ['ok', 'correcto', 'correct', 'corretto', 'bien'],
  note: ['nota', 'note', 'notas', 'notes', 'comentario', 'comment', 'observaciones'],
}
const NO = new Set(['no', 'n', 'x', 'false', 'falso', 'mal', 'nok', 'notok', '0'])

const findHeader = (cells: unknown[]): Partial<Record<Col, number>> | null => {
  const map: Partial<Record<Col, number>> = {}
  cells.forEach((c, i) => {
    const n = norm(c)
    // "Min (N·m)" → "minnm"; also try the word before a bracket.
    const base = norm(String(c ?? '').split(/[([]/)[0])
    for (const col of TEMPLATE_COLUMNS) if (map[col] === undefined && (NAMES[col].includes(n) || NAMES[col].includes(base))) { map[col] = i; break }
  })
  // A header has the SN and at least two of the values.
  return map.spindle !== undefined && TORQUE_VALUE_KEYS.filter((k) => map[k] !== undefined).length >= 2 ? map : null
}

const num = (v: unknown): number | undefined | 'bad' => {
  if (v === null || v === undefined || v === '') return undefined
  if (typeof v === 'number') return Number.isFinite(v) ? (v === 0 ? 0 : v) : 'bad'
  const s = String(v).trim()
  if (!s) return undefined
  return parseReading(s) ?? 'bad'
}
const text = (v: unknown) => (typeof v === 'number' ? String(v) : String(v ?? '').trim())

/** Reads the rows of the first sheet (as SheetJS gives them, or split from a CSV). */
export function parseSpindleSheet(sheet: unknown[][]): SpindleImport {
  let cols: Partial<Record<Col, number>> | null = null
  let start = 0
  for (let i = 0; i < Math.min(sheet.length, 15); i++) {
    const h = findHeader(sheet[i] ?? [])
    if (h) { cols = h; start = i + 1; break }
  }
  const headerFound = !!cols
  cols ??= Object.fromEntries(TEMPLATE_COLUMNS.map((c, i) => [c, i]))
  const rows: ImportedSpindle[] = []
  const skipped: SpindleImport['skipped'] = []
  for (let i = start; i < sheet.length; i++) {
    const r = sheet[i] ?? []
    if (r.every((c) => text(c) === '')) continue
    const at = (c: Col) => (cols![c] === undefined ? undefined : r[cols![c]!])
    const out: ImportedSpindle = { line: i + 1, spindle: text(at('spindle')).slice(0, 60) }
    let bad = false
    for (const k of TORQUE_VALUE_KEYS) {
      const v = num(at(k))
      if (v === 'bad') bad = true
      else if (v !== undefined) out[k] = v
    }
    if (bad) { skipped.push({ line: i + 1, reason: 'badNumber' }); continue }
    if (TORQUE_VALUE_KEYS.every((k) => out[k] === undefined)) {
      // Totals, titles or rows still to be measured: not a reading.
      skipped.push({ line: i + 1, reason: 'noValues' }); continue
    }
    if (NO.has(norm(at('ok')))) out.ok = false
    const note = text(at('note')).slice(0, 300)
    if (note) out.note = note
    rows.push(out)
  }
  return { rows, skipped, headerFound }
}

/** Splits a CSV (comma, semicolon or tab; quotes allowed), as Excel saves it in any region. */
export function parseCsv(src: string): string[][] {
  const textIn = src.replace(/^﻿/, '')
  const first = textIn.split(/\r?\n/, 1)[0] ?? ''
  const count = (ch: string) => first.split(ch).length - 1
  // Semicolon when the first line has more of them than commas (regions with a decimal comma), tab likewise.
  const sep = count('\t') > Math.max(count(';'), count(',')) ? '\t' : count(';') > count(',') ? ';' : ','
  const out: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < textIn.length; i++) {
    const ch = textIn[i]!
    if (quoted) {
      if (ch === '"' && textIn[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === sep) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && textIn[i + 1] === '\n') i++
      row.push(cell); out.push(row); row = []; cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length) { row.push(cell); out.push(row) }
  return out
}
