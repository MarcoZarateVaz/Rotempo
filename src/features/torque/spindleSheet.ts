import { TEMPLATE_COLUMNS, parseCsv, parseSpindleSheet, type SpindleImport } from '../../domain/torqueImport'

/** Reads an .xlsx/.xls/.ods or .csv file with spindle readings. SheetJS is loaded on demand (bundled, never from a CDN). */
export async function readSpindleFile(file: File): Promise<SpindleImport> {
  if (/\.(csv|txt|tsv)$/i.test(file.name) || file.type === 'text/csv') return parseSpindleSheet(parseCsv(await file.text()))
  const XLSX = await import('xlsx')
  const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' })
  const ws = wb.Sheets[wb.SheetNames[0]!]
  if (!ws) return { rows: [], skipped: [], headerFound: false }
  return parseSpindleSheet(XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' }))
}

/** The template: one sheet with the columns in the order the app reads them, and one with how to fill it. */
export async function downloadSpindleTemplate(t: (k: string) => string) {
  const XLSX = await import('xlsx')
  const head = TEMPLATE_COLUMNS.map((c) => (c === 'spindle' ? t('torque.spindle') : c === 'ok' ? t('torque.okShort') : c === 'note' ? t('torque.note') : t(`torque.${c}`)))
  const ws = XLSX.utils.aoa_to_sheet([head])
  ws['!cols'] = head.map((_, i) => ({ wch: i === head.length - 1 ? 30 : 12 }))
  const help = XLSX.utils.aoa_to_sheet(t('torque.import.templateHelp').split('|').map((line) => [line]))
  help['!cols'] = [{ wch: 100 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, t('torque.import.sheetName').slice(0, 31))
  XLSX.utils.book_append_sheet(wb, help, t('torque.import.helpSheet').slice(0, 31))
  XLSX.writeFile(wb, 'rotempo-plantilla-spindles.xlsx', { compression: true })
}
