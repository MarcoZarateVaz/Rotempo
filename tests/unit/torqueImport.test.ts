import { describe, expect, it } from 'vitest'
import { parseCsv, parseSpindleSheet } from '../../src/domain/torqueImport'

describe('importing spindle readings from a spreadsheet', () => {
  it('reads the template: SN, five values, OK and note', () => {
    const r = parseSpindleSheet([
      ['SN', 'Min', 'Mean', 'Max', 'Oscil', 'Dev', 'OK', 'Nota'],
      ['2717', 0.212, 0.265, 0.318, 0.106, 0.031, '', ''],
      [2718, '0,204', '0.258', '0.309', '0.105', '0.028', 'NO', 'ruido'],
      ['', '', '', '', '', '', '', ''],
      ['2719', '', '', '', '', '', '', 'falta medir'],
    ])
    expect(r.headerFound).toBe(true)
    expect(r.rows).toEqual([
      { line: 2, spindle: '2717', min: 0.212, mean: 0.265, max: 0.318, oscil: 0.106, dev: 0.031 },
      { line: 3, spindle: '2718', min: 0.204, mean: 0.258, max: 0.309, oscil: 0.105, dev: 0.028, ok: false, note: 'ruido' },
    ])
    expect(r.skipped).toEqual([{ line: 5, reason: 'noValues' }])
  })

  it('finds the header anywhere near the top, in any order and language, with units', () => {
    const r = parseSpindleSheet([
      ['Reporte de prueba'],
      [],
      ['Dev (N·m)', 'Máximo', 'Número de serie', 'Mínimo', 'Media', 'Oscilación'],
      [0.03, 0.31, 'SP-09', 0.2, 0.26, 0.1],
    ])
    expect(r.rows).toEqual([{ line: 4, spindle: 'SP-09', dev: 0.03, max: 0.31, min: 0.2, mean: 0.26, oscil: 0.1 }])
  })

  it('without titles, reads the template order; a value that is not a number skips the row', () => {
    const r = parseSpindleSheet([['2706', '0.2', '0.3', '0.4', '0.1', '0.02'], ['2707', '0.2', 'abc', '0.4', '0.1', '0.02']])
    expect(r.headerFound).toBe(false)
    expect(r.rows.map((x) => x.spindle)).toEqual(['2706'])
    expect(r.skipped).toEqual([{ line: 2, reason: 'badNumber' }])
  })

  it('splits CSV with commas, semicolons (decimal comma) and quotes', () => {
    expect(parseCsv('SN,Min,Mean\r\n2717,0.2,0.3\n')).toEqual([['SN', 'Min', 'Mean'], ['2717', '0.2', '0.3']])
    expect(parseCsv('﻿SN;Min;Nota\n2717;0,2;"a; ""b"""')).toEqual([['SN', 'Min', 'Nota'], ['2717', '0,2', 'a; "b"']])
    const r = parseSpindleSheet(parseCsv('SN;Min;Mean;Max;Oscil;Dev\n2717;0,212;0,265;0,318;0,106;0,031'))
    expect(r.rows[0]).toMatchObject({ spindle: '2717', min: 0.212, dev: 0.031 })
  })
})
