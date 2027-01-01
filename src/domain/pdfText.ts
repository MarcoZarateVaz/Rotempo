/**
 * jsPDF's built-in fonts only cover Latin-1 (WinAnsi). Spanish and Italian accents
 * fit; anything else is mapped to a close ASCII form or dropped so nothing prints as garbage.
 */
const MAP: Record<number, string> = {
  0x2013: '-', 0x2014: '-', 0x2212: '-', 0x2018: "'", 0x2019: "'", 0x201c: '"', 0x201d: '"',
  0x2026: '...', 0x2022: '-', 0x2192: '->', 0x2190: '<-', 0x2264: '<=', 0x2265: '>=', 0x2248: '~',
  0x20ac: 'EUR', 0x2122: '(TM)', 0x2713: 'OK', 0x2714: 'OK', 0x2716: 'X', 0x2717: 'X', 0x202f: ' ',
}
const NOT_LATIN1 = /[^\x00-\xff]/gu
const COMBINING = /[\u0300-\u036f]/g

export function pdfSafe(s: string | number | undefined | null): string {
  if (s === undefined || s === null) return ''
  return String(s)
    .normalize('NFC')
    .replace(/\u00a0/g, ' ')
    .replace(NOT_LATIN1, (ch) => {
      const mapped = MAP[ch.codePointAt(0) ?? 0]
      if (mapped) return mapped
      const base = ch.normalize('NFD').replace(COMBINING, '').replace(NOT_LATIN1, '')
      return base || (/\p{L}|\p{N}/u.test(ch) ? '?' : '')
    })
}
