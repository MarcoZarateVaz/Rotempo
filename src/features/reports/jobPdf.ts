import { isHeadType } from '../torque/isHeadType'
import { byCreated, pieceCount } from '../../domain/measures'
import { springLabel } from '../../domain/springs'
import type { RotempoDB } from '../../data/db'
import { resolveFields } from '../../data/repositories/sheetRepo'
import type { Job, Photo, Settings } from '../../domain/types'
import { entryHelp, helpText } from '../../domain/help'
import { MS_MIN, formatHours } from '../../domain/time'
import { elapsedEffective, entryWork, printedMs, splitEntryByDay, waitingMs } from '../../domain/worktime'
import { calendarDaysBetween, workingDaysBetween } from '../../domain/schedule'
import { jobHealth } from '../../domain/health'
import { average, fieldValue } from '../../domain/sheets'
import { TORQUE_VALUE_KEYS, formatReading, limitSets, limitsOf, readingWarnings, rowMode } from '../../domain/torque'
import { pdfSafe } from '../../domain/pdfText'
import { renderAnnotated } from '../photos/renderShapes'
import { makeCtx, loadReportData } from './reportData'

type TFn = (k: string, o?: Record<string, unknown>) => string
type RGB = [number, number, number]

export interface PdfOptions {
  t: TFn
  locale: string
  includePhotos: boolean
  settings: Settings
}

// Rotempo palette on paper (1.54): white header, teal for time and coral for what bills: the order and the totals.
const INK: RGB = [12, 38, 41]
const TEAL: RGB = [11, 122, 107]
const MUTED: RGB = [69, 107, 109]
const LINE: RGB = [203, 224, 222]
const SOFT: RGB = [230, 242, 241]
const CORAL: RGB = [255, 106, 77]
/** Coral dark enough to read as small text on white. */
const CORAL_TEXT: RGB = [201, 68, 42]
const OK: RGB = [23, 128, 74]
const ALERT: RGB = [192, 38, 31]
const WHITE: RGB = [255, 255, 255]

const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader()
  r.onload = () => res(String(r.result))
  r.onerror = () => rej(r.error)
  r.readAsDataURL(b)
})

type Doc = InstanceType<typeof import('jspdf').jsPDF>

/** Draws the logo (the one set in Settings, or Rotempo's) at the top left; returns where the header text starts. */
async function drawLogo(doc: Doc, settings: Settings, left: number): Promise<number> {
  try {
    const logo = await blobToDataUrl(settings.reportLogo ?? await (await fetch('./icons/logo-pdf.png')).blob())
    const { width, height, fileType } = doc.getImageProperties(logo)
    const k = Math.min(15 / height, 40 / width) // 15 mm high, at most 40 wide, never stretched
    doc.addImage(logo, fileType, left + 2, 11, width * k, height * k)
    return left + width * k + 10
  } catch { return left } // the header works without a logo
}

/** Any image blob as a JPEG data URL no larger than `max` px on its long side. */
async function toJpeg(blob: Blob, max = 1400): Promise<{ url: string; w: number; h: number }> {
  const bmp = await createImageBitmap(blob)
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const w = Math.max(1, Math.round(bmp.width * s))
  const h = Math.max(1, Math.round(bmp.height * s))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, w, h)
  g.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return { url: c.toDataURL('image/jpeg', 0.86), w, h }
}

/**
 * Builds the job report PDF entirely in the browser (jsPDF + autotable, loaded on
 * demand): header, key figures, job data, stages, crew,
 * time log, waits, piece sheets, parts, checklists, notes, photos by stage and the
 * customer's signature. Prints only what was captured; nothing is invented.
 */
export async function buildJobPdf(db: RotempoDB, jobId: string, o: PdfOptions): Promise<Blob> {
  const doc = await drawJobPdf(db, jobId, o)
  return doc.output('blob')
}

/** Where a job goes inside a work-order PDF: the shared document (the job starts on a new page; the order adds the footers). */
interface Into { doc: Doc }

/** Draws a job's report, alone or as one section of a work-order PDF (`into`). */
async function drawJobPdf(db: RotempoDB, jobId: string, o: PdfOptions, into?: Into): Promise<Doc> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const { t, locale } = o
  const S = pdfSafe
  const now = Date.now()
  const job = await db.jobs.get(jobId)
  if (!job) throw new Error('job not found')
  const all = await loadReportData(db)
  const c = makeCtx(all, t, now)
  const ws = o.settings.workSchedule
  const stages = all.stages.filter((s) => s.jobId === jobId)
  const entries = all.entries.filter((e) => e.jobId === jobId)
  const work = entries.filter((e) => e.kind === 'work')
  const pauses = entries.filter((e) => e.kind === 'pause')
  const items = all.items.filter((i) => i.jobId === jobId).sort((a, b) => a.createdAt - b.createdAt)
  const sheets = all.sheets.filter((s) => s.jobId === jobId)
  const parts = all.parts.filter((p) => p.jobId === jobId)
  const torque = all.torque.filter((m) => m.jobId === jobId)
  const approval = all.approvals.filter((a) => a.jobId === jobId).sort((a, b) => b.at - a.at)[0]
  const lasers = (await db.laserMarks.where('jobId').equals(jobId).toArray()).filter((l) => !l.deletedAt)
  const photos = o.includePhotos ? (await db.photos.where('jobId').equals(jobId).toArray()).filter((p) => !p.deletedAt).sort((a, b) => a.createdAt - b.createdAt) : []
  const jobPhotos = photos.filter((p) => !p.measureId)
  const measures = (await db.measures.where('jobId').equals(jobId).toArray()).filter((m) => !m.deletedAt).sort(byCreated)
    .map((m) => ({ ...m, photo: photos.find((p) => p.measureId === m.id) })).filter((m) => m.photo || m.values.some((v) => v != null))
  const fields = await resolveFields(db, job.jobTypeId, job.modelId)
  const lists = (await db.checklistTemplates.toArray()).filter((l) => !l.deletedAt)
  const results = await db.checklistResults.where('jobId').equals(jobId).toArray()
  const nonWorking = new Set(all.reasons.filter((r) => r.category === 'nonWorking').map((r) => r.id))
  // Everyone's hours, also of those left out of the averages: accounting bills from this report.
  const health = jobHealth({ ...all, people: [], schedule: ws }, [job], now)[0]
  const person = (id?: string) => all.people.find((p) => p.id === id)

  const nf = (n: number, d = 1) => new Intl.NumberFormat(locale, { maximumFractionDigits: d }).format(n)
  const hrs = (ms: number) => formatHours(ms, locale)
  const fmtDate = (ms?: number) => (ms ? new Date(ms).toLocaleDateString(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) : '-')
  const fmtDay = (ms: number, year = false) => new Date(ms).toLocaleDateString(locale, { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) })
  const fmtTime = (ms?: number) => (ms ? new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) : '-')
  const fmtDateTime = (ms?: number) => (ms ? `${fmtDate(ms)} ${fmtTime(ms)}` : '-')
  const title = `${c.jobType(job.jobTypeId)}${job.modelId ? ` - ${c.model(job.modelId)}` : ''}${job.quantity > 1 ? ` x${job.quantity}` : ''}`

  const doc = into?.doc ?? new jsPDF({ unit: 'mm', format: 'a4' })
  if (into) doc.addPage()
  const firstPage = doc.getNumberOfPages()
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 14
  const TOP = 22 // content top on pages after the first (below the slim header)
  const BOTTOM = H - 16
  let y = 0
  const fill = (c: RGB) => doc.setFillColor(c[0], c[1], c[2])
  const draw = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2])
  const ink = (c: RGB) => doc.setTextColor(c[0], c[1], c[2])
  const font = (style: 'normal' | 'bold' | 'italic', size: number, color: RGB = INK) => { doc.setFont('helvetica', style).setFontSize(size); ink(color) }
  const lastY = () => (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y
  const ensure = (h: number) => { if (y + h > BOTTOM) { doc.addPage(); y = TOP } }

  /** Section title: a coral tab, bold title and a hairline. `keep` mm of content stay with it. */
  const heading = (txt: string, sub?: string, keep = 22, hl = false) => {
    ensure(12 + keep)
    y += 5
    if (hl) { fill(SOFT); doc.rect(M, y - 5.6, W - 2 * M, 8.6, 'F') }
    fill(CORAL)
    doc.rect(M, y - 3.6, 1.6, 4.6, 'F')
    font('bold', 12.5)
    doc.text(S(txt), M + 4, y)
    if (sub) { font('normal', 8.5, MUTED); doc.text(S(sub), W - M, y, { align: 'right' }) }
    draw(LINE)
    doc.setLineWidth(0.3).line(M, y + 2.4, W - M, y + 2.4)
    y += 7
  }
  const table = (head: string[], body: Array<Array<string | number>>, extra: Record<string, unknown> = {}) => {
    autoTable(doc, {
      startY: y, margin: { left: M, right: M, top: TOP, bottom: H - BOTTOM }, head: [head.map(S)], body: body.map((r) => r.map((v) => S(v))),
      theme: 'plain', rowPageBreak: 'avoid',
      styles: { fontSize: 8.5, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, textColor: INK, lineColor: LINE },
      headStyles: { fillColor: INK, textColor: WHITE, fontStyle: 'bold', fontSize: 8 },
      alternateRowStyles: { fillColor: SOFT },
      // A column title sits over its numbers: same side as the column.
      didParseCell: (d: { section: string; column: { index: number }; cell: { styles: { halign: string } } }) => {
        const side = (extra.columnStyles as Record<number, { halign?: string }> | undefined)?.[d.column.index]?.halign
        if (d.section === 'head' && side) d.cell.styles.halign = side
      },
      ...extra,
    })
    y = lastY() + 5
  }
  /** Outline of a brush stroke along a cubic curve: width w0 at the start, w1 at the end, round ends. */
  type Pt = [number, number]
  const brushStroke = (p: [Pt, Pt, Pt, Pt], w0: number, w1: number, n = 16): Pt[] => {
    const at = (t: number): Pt => {
      const u = 1 - t
      const f = (k: 0 | 1) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]
      return [f(0), f(1)]
    }
    const left: Pt[] = []
    const right: Pt[] = []
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const a = at(Math.max(0, t - 0.01))
      const b = at(Math.min(1, t + 0.01))
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      const d = Math.hypot(dx, dy) || 1
      const c = at(t)
      const w = (w0 + (w1 - w0) * t) / 2
      left.push([c[0] - (dy / d) * w, c[1] + (dx / d) * w])
      right.push([c[0] + (dy / d) * w, c[1] - (dx / d) * w])
    }
    // Half circle around an end point, starting from one side of the stroke.
    const cap = (c: Pt, from: Pt, r: number, steps = 8): Pt[] => {
      const a0 = Math.atan2(from[1] - c[1], from[0] - c[0])
      return Array.from({ length: steps - 1 }, (_, i) => {
        const a = a0 - (Math.PI * (i + 1)) / steps
        return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r] as Pt
      })
    }
    return [...left, ...cap(at(1), left[n]!, w1 / 2), ...right.reverse(), ...cap(at(0), right[n]!, w0 / 2)]
  }
  /** A big green check (correct) or a red cross (marked not correct), centred in a table cell. */
  type Cell = { section: string; row: { index: number }; column: { index: number }; cell: { x: number; y: number; width: number; height: number } }
  const okMark = (c: Cell['cell'], ok: boolean) => {
    const s = Math.min(c.height * 0.8, 5.5)
    const cx = c.x + c.width / 2
    const cy = c.y + c.height / 2
    doc.setLineCap('round')
    doc.setLineJoin('round')
    doc.setLineWidth(0.9)
    if (ok) {
      // A brush-style check: a short stroke into the corner, then a long stroke
      // that curves up and thins toward the end (not a straight-lined "V").
      doc.setFillColor(...OK)
      const P = (x: number, y: number): Pt => [cx + x * s, cy + y * s]
      for (const pts of [
        brushStroke([P(-0.46, -0.02), P(-0.36, 0.08), P(-0.26, 0.22), P(-0.16, 0.36)], 0.12 * s, 0.17 * s),
        brushStroke([P(-0.16, 0.36), P(0, 0.06), P(0.24, -0.26), P(0.5, -0.44)], 0.17 * s, 0.07 * s),
      ]) {
        doc.moveTo(...pts[0]!)
        for (const q of pts.slice(1)) doc.lineTo(...q)
        doc.close()
        doc.fill()
      }
    } else {
      doc.setDrawColor(...ALERT)
      const r = s * 0.32
      doc.line(cx - r, cy - r, cx + r, cy + r)
      doc.line(cx - r, cy + r, cx + r, cy - r)
    }
    doc.setLineWidth(0.2)
    doc.setDrawColor(...LINE)
  }
  const pill = (txt: string, x: number, yy: number, bg: RGB, fg: RGB, align: 'left' | 'right' = 'left') => {
    font('bold', 8, fg)
    const w = doc.getTextWidth(S(txt)) + 6
    const x0 = align === 'right' ? x - w : x
    fill(bg)
    doc.roundedRect(x0, yy - 4, w, 5.8, 2.9, 2.9, 'F')
    doc.text(S(txt), x0 + 3, yy)
    return w
  }

  // ---------- Header ----------
  fill(CORAL)
  doc.rect(M, 50, W - 2 * M, 1.4, 'F')
  const tx = await drawLogo(doc, o.settings, M)
  font('bold', 8, CORAL_TEXT)
  doc.text(S(t('pdf.title').toUpperCase()), tx, 13, { charSpace: 0.6 })
  font('bold', 18)
  const titleLines = (doc.splitTextToSize(S(title), W - tx - M - 42) as string[]).slice(0, 2)
  doc.text(titleLines, tx, 21)
  // Order number and customer stand out (accounting files the report by them).
  const customerName = c.customer(job.customerId)
  let hx = M
  if (job.orderNumber) {
    font('bold', 12.5)
    const vw = doc.getTextWidth(S(job.orderNumber))
    font('bold', 6.5)
    const lw = doc.getTextWidth(S(t('jobs.orderNumber').toUpperCase())) + 1
    const bw = Math.max(vw, lw) + 7
    fill(CORAL)
    doc.roundedRect(hx, 33, bw, 12.5, 2, 2, 'F')
    doc.text(S(t('jobs.orderNumber').toUpperCase()), hx + 3.5, 37.2, { charSpace: 0.2 })
    font('bold', 12.5)
    doc.text(S(job.orderNumber), hx + 3.5, 43)
    hx += bw + 6
  }
  if (customerName) {
    font('bold', 6.5, CORAL_TEXT)
    doc.text(S(t('jobs.customer').toUpperCase()), hx, 37.2, { charSpace: 0.2 })
    font('bold', 12.5)
    doc.text(S(customerName), hx, 43, { maxWidth: W - M - hx })
  }
  const statusColor: RGB = job.status === 'done' || job.status === 'shipped' ? OK : job.status === 'waiting_parts' ? CORAL : MUTED
  pill(t(`status.${job.status}`), W - M, 15, statusColor, statusColor === CORAL ? INK : WHITE, 'right')
  font('normal', 7.5, MUTED)
  if (o.settings.reportCompanyName) doc.text(S(o.settings.reportCompanyName), W - M, 24, { align: 'right' })
  doc.text(S(`${t('pdf.generated')}: ${fmtDateTime(now)}`), W - M, 29, { align: 'right' })
  y = 60

  // ---------- Key figures ----------
  const sum = (list: typeof work) => list.reduce((a, e) => a + printedMs(e, now, ws), 0)
  const extraOf = (e: (typeof work)[number]) => Math.min(printedMs(e, now, ws), Math.round(entryWork(e, now, ws).extra / MS_MIN) * MS_MIN)
  const manHours = sum(work)
  const waitMs = pauses.filter((e) => !nonWorking.has(e.pauseReasonId ?? '')).reduce((a, e) => a + waitingMs(e, now, ws), 0)
  const extraMs = work.reduce((a, e) => a + extraOf(e), 0)
  const first = entries.length ? Math.min(...entries.map((e) => e.startAt)) : undefined
  const last = entries.length ? Math.max(...entries.map((e) => e.endAt ?? now)) : undefined
  /** Who of the crew came to help from another team (1.67, Joker). */
  const helpOf = (list: typeof work) => [...new Set(list.flatMap((e) => entryHelp(e, job) ?? []).map((h) => helpText(t, h)))]
  const crewIds = [...new Set(work.map((e) => e.personId ?? ''))]
  const tiles: Array<[string, string, string?, RGB?]> = [
    [t('jobs.manHours'), hrs(manHours)],
    [t('pdf.perPiece'), hrs(manHours / Math.max(1, job.quantity))],
    [t('jobs.elapsed'), hrs(elapsedEffective(work, now, ws))],
    [t('jobs.waitHours'), hrs(waitMs)],
    [t('jobs.extraHours'), hrs(extraMs)],
    [t('jobs.crew'), String(crewIds.length)],
    [t('pdf.workingDays'), first && last ? `${workingDaysBetween(first, last, ws)} / ${calendarDaysBetween(first, last)}` : '-', first && last ? `${fmtDay(first)} - ${fmtDay(last, true)}` : undefined],
  ]
  const tw = (W - 2 * M - 3 * 4) / 4
  tiles.forEach(([label, value, sub, color], i) => {
    const x = M + (i % 4) * (tw + 4)
    const yy = y + Math.floor(i / 4) * 24
    draw(LINE)
    doc.setLineWidth(0.35).roundedRect(x, yy, tw, 20, 2.5, 2.5, 'S')
    font('bold', 6.8, MUTED)
    doc.text(S(label.toUpperCase()), x + 3.5, yy + 5.5, { charSpace: 0.15, maxWidth: tw - 8 })
    font('bold', 14, color ?? INK)
    doc.text(S(value), x + 3.5, yy + 13)
    if (sub) { font('normal', 6.8, MUTED); doc.text(S(sub), x + 3.5, yy + 17.3, { maxWidth: tw - 6 }) }
  })
  y += 50

  // ---------- Job data ----------
  heading(t('pdf.jobData'))
  const kv: Array<[string, string]> = [
    [t('jobs.orderNumber'), job.orderNumber ?? '-'], [t('jobs.customer'), c.customer(job.customerId) || '-'],
    [t('jobs.type'), c.jobType(job.jobTypeId)], [t('jobs.model'), c.model(job.modelId) || '-'],
    [t('jobs.quantity'), String(job.quantity)], [t('jobs.timingMode'), t(`jobs.timing.${job.timingMode}`)],
    [t('jobs.receivedAt'), job.receivedUnknown ? '-' : fmtDateTime(job.receivedAt)], [t('excel.closedAt'), fmtDateTime(job.closedAt)],
    [t('jobs.status'), t(`status.${job.status}`)],
  ]
  if (job.isRework) kv.push([t('jobs.isRework'), t('common.yes')])
  if (job.excludeFromStats) kv.push([t('jobs.excludeFromStats'), t('common.yes')])
  const cw = (W - 2 * M - 8) / 2
  for (let i = 0; i < kv.length; i += 2) {
    font('bold', 9.5)
    const row = kv.slice(i, i + 2).map(([label, value]) => ({ label, lines: doc.splitTextToSize(S(value), cw * 0.62) as string[] }))
    const extraH = (Math.max(...row.map((c) => c.lines.length)) - 1) * 3.9 // a long customer name takes a second line
    ensure(8 + extraH)
    for (const [k, { label, lines }] of row.entries()) {
      const x = M + k * (cw + 8)
      if (i === 0) { fill(SOFT); doc.rect(x - 1.5, y - 4.4, cw + 3, 6.4 + extraH, 'F') }
      font('normal', 8.5, MUTED)
      doc.text(S(label), x, y)
      font('bold', 9.5)
      doc.text(lines, x + cw, y, { align: 'right' })
      draw(LINE)
      doc.setLineWidth(0.2).line(x, y + 2.2 + extraH, x + cw, y + 2.2 + extraH)
    }
    y += 7 + extraH
  }

  // ---------- Stages: man-hours per stage ----------
  // Skipped stages were not done on this job: they stay out of the report.
  const shownHealth = health?.stages.filter((s) => s.status !== 'skipped') ?? []
  if (shownHealth.length && health) {
    heading(t('admin.stages'))
    y += 1.5
    const total = (s: (typeof shownHealth)[number]) => sum(work.filter((e) => e.jobStageId === s.jobStageId))
    const max = Math.max(1, ...shownHealth.map(total)) * 1.12
    const barX = M + 70
    const barW = W - M - 44 - barX
    for (const [i, s] of shownHealth.entries()) {
      ensure(10)
      const st = stages.find((x) => x.id === s.jobStageId)!
      const list = work.filter((e) => e.jobStageId === s.jobStageId)
      const isDone = s.status === 'done'
      fill(isDone ? TEAL : s.status === 'active' ? OK : SOFT)
      doc.circle(M + 3, y - 1.2, 3, 'F')
      font('bold', 7.5, isDone || s.status === 'active' ? WHITE : MUTED)
      doc.text(String(i + 1), M + 3, y, { align: 'center' })
      font('bold', 9.5)
      doc.text(S(c.stage(st.stageTemplateId)), M + 8.5, y - 0.6, { maxWidth: 58 })
      font('normal', 7, MUTED)
      const who = [...new Set(list.map((e) => person(e.personId)?.name ?? '-'))].join(', ')
      // "Lo hizo otro" with nobody's time sent: say so instead of a bare zero.
      const other = isDone && st.byOther && !list.length
        ? `${t('quick.byOtherDone', { name: st.byOther.name || t('quick.someone') })} - ${t('quick.noTime')}` : ''
      doc.text(S(other || `${t(`stageStatus.${s.status}`)}${who ? ` - ${who}` : ''}`), M + 8.5, y + 3, { maxWidth: 58 })
      fill(SOFT)
      doc.roundedRect(barX, y - 3, barW, 4.2, 1.2, 1.2, 'F')
      if (s.real > 0) { fill(isDone ? TEAL : OK); doc.roundedRect(barX, y - 3, Math.max(1.2, (total(s) / max) * barW), 4.2, 1.2, 1.2, 'F') }
      font('bold', 8.5)
      doc.text(S(s.real ? hrs(total(s)) : '-'), W - M - 22, y, { align: 'right' })
      font('normal', 7, MUTED)
      doc.text(S(`${t('pdf.elapsedShort')} ${hrs(elapsedEffective(list, now, ws))}`), W - M, y, { align: 'right' })
      y += 10
    }
  }

  // ---------- Crew ----------
  if (crewIds.length) {
    heading(t('pdf.crewTitle'), undefined, 30)
    table([t('sessions.person'), t('people.role'), t('pdf.ordinary'), t('jobs.extraHours'), t('jobs.manHours'), t('pdf.stagesWorked')],
      crewIds.map((pid) => {
        const mine = work.filter((e) => (e.personId ?? '') === pid)
        const ext = mine.reduce((a, e) => a + extraOf(e), 0)
        const ord = sum(mine) - ext
        const p = person(pid)
        const sts = [...new Set(mine.map((e) => stages.find((s) => s.id === e.jobStageId)).filter(Boolean).map((s) => c.stage(s!.stageTemplateId)))]
        return [[p?.name ?? '-', ...helpOf(mine)].join('\n'), p ? t(`people.roles.${p.role}`) : '-', hrs(ord), ext ? hrs(ext) : '-', hrs(ord + ext), sts.join(', ') || '-']
      }), { columnStyles: { 0: { cellWidth: 42 }, 1: { cellWidth: 20 }, 2: { halign: 'right', cellWidth: 22 }, 3: { halign: 'right', cellWidth: 20 }, 4: { halign: 'right', fontStyle: 'bold', cellWidth: 24 } } })
  }

  // ---------- Time log ----------
  // One table per person, one row per day: a session that runs over several
  // days is shown as one piece per day (see splitEntryByDay).
  if (work.length) {
    const rows = work.flatMap((e) => splitEntryByDay(e, now, ws).map((seg) => ({ e, seg })))
    const byPerson = crewIds
      .map((pid) => ({ pid, rows: rows.filter((r) => (r.e.personId ?? '') === pid).sort((x, y) => x.seg.from - y.seg.from) }))
      .sort((a, b) => (person(a.pid)?.name ?? '').localeCompare(person(b.pid)?.name ?? ''))
    // Highlighted: accounting bills the customer from these hours.
    heading(t('pdf.timeLog'), t('pdf.timeLogCount', { count: rows.length }), 32, true) // stays with the first person's table
    for (const [i, { pid, rows: mine }] of byPerson.entries()) {
      const p = person(pid)
      const total = mine.reduce((a, r) => a + r.seg.ms, 0)
      // The last table brings the total of everyone with it, so the total never sits alone on a page.
      const whole = 26 + mine.length * 7 + 14
      ensure(i > 0 && i === byPerson.length - 1 && whole < BOTTOM - TOP ? whole : 26)
      if (y > TOP) y += 1.5
      fill(SOFT)
      doc.roundedRect(M, y - 4.6, W - 2 * M, 7, 1.5, 1.5, 'F')
      font('bold', 10.5)
      doc.text(S(p?.name ?? '-'), M + 2.5, y)
      const nameW = doc.getTextWidth(S(p?.name ?? '-'))
      const help = helpOf(mine.map((r) => r.e))
      if (p) { font('normal', 8, TEAL); doc.text(S(t(`people.roles.${p.role}`)), M + 2.5 + nameW + 3, y) }
      font('bold', 10.5)
      doc.text(S(hrs(total)), W - M - 2.5, y, { align: 'right' })
      if (help.length) { y += 6; font('bold', 9, CORAL_TEXT); doc.text(S(help.join(' - ')), M + 2.5, y, { maxWidth: W - 2 * M - 5 }) }
      y += 3.5
      table([t('pdf.date'), t('sessions.stage'), t('pdf.in'), t('pdf.out'), t('pdf.hours'), ''],
        mine.map(({ e, seg }) => [
          fmtDate(seg.from), c.stage(stages.find((s) => s.id === e.jobStageId)?.stageTemplateId) || '-',
          fmtTime(seg.from), seg.last && !e.endAt ? t('pdf.open') : fmtTime(seg.to), hrs(seg.ms), [e.overtime && t('punch.overtimeTag'), entryHelp(e, job) && t('help.tag')].filter(Boolean).join('\n'),
        ]), {
          columnStyles: { 0: { cellWidth: 44 }, 1: { cellWidth: 44 }, 2: { cellWidth: 28 }, 3: { cellWidth: 28 }, 4: { cellWidth: 20, halign: 'right', fontStyle: 'bold' }, 5: { textColor: CORAL_TEXT, fontStyle: 'bold' } },
          foot: [['', '', '', S(t('pdf.orderTotal')), S(hrs(total)), '']],
          headStyles: { fillColor: TEAL, textColor: WHITE, fontStyle: 'bold', fontSize: 8 },
          footStyles: { fillColor: SOFT, textColor: INK, fontStyle: 'bold', halign: 'right', lineWidth: { top: 0.3 }, lineColor: TEAL },
          showFoot: 'lastPage',
        })
    }
    if (byPerson.length > 1) {
      // One total for everyone, so nobody has to add the tables up.
      ensure(12)
      const all = rows.reduce((a, r) => a + r.seg.ms, 0)
      fill(CORAL)
      doc.roundedRect(M, y - 1, W - 2 * M, 9, 2, 2, 'F')
      font('bold', 10.5)
      doc.text(S(t('pdf.timeLogTotal', { count: byPerson.length })), M + 3, y + 5)
      doc.text(S(hrs(all)), W - M - 3, y + 5, { align: 'right' })
      y += 14
    }
  }

  // ---------- Waits ----------
  if (pauses.length) {
    heading(t('pdf.waits'))
    table([t('pdf.reason'), t('pdf.from'), t('pdf.to'), t('pdf.workHoursShort'), t('jobs.notes')],
      pauses.map((e) => [c.reason(e.pauseReasonId) || '-', `${fmtDate(e.startAt)}\n${fmtTime(e.startAt)}`, e.endAt ? `${fmtDate(e.endAt)}\n${fmtTime(e.endAt)}` : t('pdf.open'), hrs(waitingMs(e, now, ws)), e.note ?? '']),
      { columnStyles: { 0: { cellWidth: 26 }, 1: { cellWidth: 40 }, 2: { cellWidth: 40 }, 3: { halign: 'right', fontStyle: 'bold', cellWidth: 22 } } })
  }

  // ---------- Piece sheets and laser marks ----------
  const label = (f: (typeof fields)[number]) => f.label || (f.builtinKey ? t(`sheets.field.${f.builtinKey}`) : f.key)
  items.forEach((it, idx) => {
    const arr = sheets.find((s) => s.jobItemId === it.id && s.phase === 'arrival')
    const dep = sheets.find((s) => s.jobItemId === it.id && s.phase === 'departure')
    const marks = lasers.filter((l) => l.jobItemId === it.id)
    if (!arr && !dep && !marks.length) return
    heading(`${t('sheets.piece')} ${idx + 1}${it.serialNumber ? ` - ${t('jobs.serial')}: ${it.serialNumber}` : ''}`)
    const val = (d: typeof arr, f: (typeof fields)[number]) => {
      if (!d) return ''
      if (f.type === 'torque' && d.torqueReadings.length) return `${d.torqueReadings.join(' / ')} (${t('sheets.average')} ${nf(average(d.torqueReadings) ?? 0, 2)}) ${t(`sheets.unit.${d.torqueUnit}`)}`
      return String(fieldValue(d, f) ?? '')
    }
    const rows = fields.map((f) => [label(f), val(arr, f), val(dep, f)]).filter((r) => r[1] || r[2])
    if (rows.length) table([t('sheets.field.header'), t('sheets.arrival'), t('sheets.departure')], rows, { columnStyles: { 0: { fontStyle: 'bold', cellWidth: 50 } } })
    const reasons = dep ? Object.entries(dep.diffReasons).filter(([, v]) => v) : []
    if (reasons.length) table([t('pdf.diffReason'), ''], reasons.map(([k, v]) => [label(fields.find((f) => f.key === k) ?? { key: k, type: 'text' }), v]))
    if (marks.length) table([t('laser.content'), t('laser.location'), t('laser.verifiedCorrect'), t('laser.verifiedLegible')], marks.map((m) => [m.content, m.location ?? '', m.verifiedCorrect ? t('common.yes') : t('common.no'), m.verifiedLegible ? t('common.yes') : t('common.no')]))
  })

  // ---------- Torque readings: torque wrench (heads, lb·ft) ----------
  // A job can mix pieces: each kind of reading gets its own table.
  // ---------- How the heads arrived (1.40): per serial, torque set on arrival and torque it really gave ----------
  const arrived = items.filter((i) => i.arrivalSet !== undefined || i.arrivalReal !== undefined || !!i.spring1Color || i.spring2Lines !== undefined)
  if (arrived.length) {
    heading(t('arrival.title'), undefined, Math.min(items.length, 10) * 7 + 18)
    table([t('arrival.piece'), t('jobs.serial'), t('arrival.set'), t('arrival.real'), t('arrival.spring1'), t('arrival.spring2')],
      items.map((it, i) => [String(i + 1), it.serialNumber || '-', it.arrivalSet === undefined ? '-' : nf(it.arrivalSet, 2), it.arrivalReal === undefined ? '-' : nf(it.arrivalReal, 2),
        springLabel(it.spring1Color, t) ?? '-', it.spring2Lines === undefined ? '-' : String(it.spring2Lines)]),
      { columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right', fontStyle: 'bold' }, 5: { halign: 'right' } } })
  }
  // ---------- Measurements (1.55): one column each, then their reference photos ----------
  if (measures.length) {
    const rows = pieceCount(job.quantity, measures)
    heading(t('measures.title'), 'mm', Math.min(rows, 10) * 7 + 18)
    const COLS = 5
    for (let i = 0; i < measures.length; i += COLS) {
      const part = measures.slice(i, i + COLS)
      table([t(isHeadType(await db.jobTypes.get(job.jobTypeId)) ? 'measures.head' : 'measures.gripper'), ...part.map((m) => m.name)],
        Array.from({ length: rows }, (_, r) => [String(r + 1), ...part.map((m) => (m.values[r] == null ? '-' : nf(m.values[r], 3)))]),
        { columnStyles: { 0: { cellWidth: 24, textColor: MUTED }, ...Object.fromEntries(part.map((_, k) => [k + 1, { halign: 'right', fontStyle: 'bold' }])) } })
    }
    const shown = measures.filter((m) => m.photo)
    const gap = 6, PER = 3, w = (W - 2 * M - gap * (PER - 1)) / PER, frame = w * 0.9
    for (let i = 0; i < shown.length; i += PER) {
      const row = shown.slice(i, i + PER)
      font('bold', 8.5)
      const names = row.map((m) => doc.splitTextToSize(S(m.name), w) as string[])
      const cap = Math.max(...names.map((n) => n.length)) * 3.8
      ensure(frame + cap + 6)
      for (const [k, m] of row.entries()) {
        const x = M + k * (w + gap), p = m.photo!
        const pw = Math.min(1400, p.width)
        const img = await toJpeg(p.shapes.length ? await renderAnnotated(p.blob, p.shapes, pw, Math.round(pw * (p.height / p.width))) : p.blob)
        fill(SOFT)
        doc.roundedRect(x, y, w, frame, 2, 2, 'F')
        const sc = Math.min((w - 4) / img.w, (frame - 4) / img.h)
        doc.addImage(img.url, 'JPEG', x + (w - img.w * sc) / 2, y + (frame - img.h * sc) / 2, img.w * sc, img.h * sc)
        font('bold', 8.5)
        doc.text(names[k]!, x, y + frame + 4)
      }
      y += frame + cap + 6
    }
  }
  const wrenchRows = torque.filter((m) => rowMode(m) === 'wrench')
  const machineRows = torque.filter((m) => rowMode(m) === 'machine')
  if (wrenchRows.length) {
    const torque = wrenchRows
    const u = t('torque.unitLbFt')
    // Heading, conditions and a short table stay together on one page.
    const intro = job.torqueTestNote ? `${t('pdf.testConditions')}: ${job.torqueTestNote}` : ''
    font('normal', 9)
    const lines = intro ? doc.splitTextToSize(S(intro), W - 2 * M) as string[] : []
    heading(t('torque.headsTitle'), undefined, Math.min(torque.length, 10) * 7 + 18 + (lines.length ? lines.length * 4.4 + 1.5 : 0))
    if (intro) {
      font('normal', 9)
      ensure(lines.length * 4.4 + 2)
      doc.text(lines, M, y)
      y += lines.length * 4.4 + 1.5
    }
    table(['#', t('torque.piece'), t('torque.targetShort'), `${t('torque.value')} (${u})`, t('torque.okShort'), t('torque.note')],
      torque.map((m, i) => [i + 1, m.spindle || '-', m.target === undefined ? '' : nf(m.target, 3), m.value === undefined ? '' : nf(m.value, 3), '', m.note ?? '']),
      {
        styles: { fontSize: 8.5, cellPadding: { top: 2.4, bottom: 2.4, left: 2, right: 2 }, textColor: INK, lineColor: LINE, minCellHeight: 8, valign: 'middle' },
        columnStyles: { 0: { cellWidth: 8, textColor: MUTED }, 1: { fontStyle: 'bold', cellWidth: 40 }, 2: { halign: 'right', cellWidth: 32 }, 3: { halign: 'right', fontStyle: 'bold', cellWidth: 28 }, 4: { halign: 'center', cellWidth: 14 } },
        didDrawCell: (d: Cell) => { if (d.section === 'body' && d.column.index === 4) okMark(d.cell, torque[d.row.index]!.ok !== false) },
      })
  }

  // ---------- Torque readings: spindle test machine (N·m) ----------
  if (machineRows.length) {
    const torque = machineRows
    // Same head and controller on every row (the usual case): said once above the table.
    const t0 = torque[0]!
    const same = torque.every((m) => (m.head ?? '') === (t0.head ?? '') && (m.controllerSn ?? '') === (t0.controllerSn ?? ''))
    // One set of limits (the usual case) is said once above the table; when they changed
    // between rows, each row prints its own, so no row is read against limits it wasn't taken with.
    const sets = limitSets(torque)
    const perRow = sets.length > 1
    const limTxt = perRow ? '' : sets.map((lim) =>
      [lim.limit !== undefined && `${t('torque.limit')} ${formatReading(lim.limit, locale)}`, lim.dev !== undefined && `${t('torque.devLimit')} ${formatReading(lim.dev, locale)}`].filter(Boolean).join(', '),
    ).filter(Boolean).join(' / ')
    const intro = [
      limTxt && `${t('torque.limits')}: ${limTxt} ${t('torque.unit')}`,
      !wrenchRows.length && job.torqueTestNote && `${t('pdf.testConditions')}: ${job.torqueTestNote}`, // said once, above the first table
      same && t0.head && `${t('torque.head')} ${t0.head}`,
      same && t0.controllerSn && `${t('torque.controllerSn')}: ${t0.controllerSn}`,
    ].filter(Boolean).join('  ·  ')
    font('normal', 9)
    const introLines = intro ? doc.splitTextToSize(S(intro), W - 2 * M) as string[] : []
    // Heading, intro and a short table stay together on one page.
    heading(t('torque.spindlesTitle'), undefined, Math.min(torque.length, 10) * 7 + 18 + (introLines.length ? introLines.length * 4.4 + 1.5 : 0))
    if (intro) {
      font('normal', 9)
      const lines = introLines
      ensure(lines.length * 4.4 + 2)
      doc.text(lines, M, y)
      y += lines.length * 4.4 + 1.5
    }
    const withHead = !same && torque.some((m) => m.head || m.controllerSn)
    const num = (n?: number) => formatReading(n, locale)
    const vals = TORQUE_VALUE_KEYS.map((k) => t(`torque.${k}`))
    const first = withHead ? 4 : 2
    const limCols = perRow ? [`${t('torque.limit')}`, `${t('torque.devLimit')}`] : []
    const okCol = first + TORQUE_VALUE_KEYS.length + limCols.length
    table(['#', t('torque.spindle'), ...(withHead ? [t('torque.head'), t('torque.controllerSn')] : []), ...vals, ...limCols, t('torque.okShort'), t('torque.note')],
      torque.map((m, i) => {
        const flag = readingWarnings(m).length ? ' (!)' : ''
        const l = limitsOf(m)
        return [i + 1, `${m.spindle || '-'}${flag}`, ...(withHead ? [m.head ?? '', m.controllerSn ?? ''] : []), ...TORQUE_VALUE_KEYS.map((k) => num(m[k])), ...(perRow ? [num(l.limit), num(l.dev)] : []), '', m.note ?? '']
      }),
      {
        columnStyles: Object.fromEntries([[0, { cellWidth: 8, textColor: MUTED }], [1, { fontStyle: 'bold' }],
          ...TORQUE_VALUE_KEYS.map((k, i) => [first + i, { halign: 'right', cellWidth: 17, ...(k === 'mean' ? { fontStyle: 'bold' } : {}) }]),
          ...limCols.map((_, i) => [first + TORQUE_VALUE_KEYS.length + i, { halign: 'right', cellWidth: 17, textColor: MUTED }]), [okCol, { halign: 'center', cellWidth: 12 }]]),
        styles: { fontSize: 8.5, cellPadding: { top: 2.4, bottom: 2.4, left: 2, right: 2 }, textColor: INK, lineColor: LINE, minCellHeight: 8, valign: 'middle' },
        didDrawCell: (d: Cell) => { if (d.section === 'body' && d.column.index === okCol) okMark(d.cell, torque[d.row.index]!.ok !== false) },
      })
    const legend = torque.some((m) => readingWarnings(m).length) ? `(!) ${t('torque.checkValues')}` : ''
    if (legend) {
      y -= 2 // the note sits right under the table
      ensure(5)
      font('italic', 8, MUTED)
      doc.text(S(legend), M, y)
      y += 5
    }
  }

  // ---------- Grease (1.37): only when the question was answered ----------
  if (job.greaseFilled !== undefined) {
    heading(t('grease.title'), undefined, 8)
    ensure(8)
    font('normal', 8.5, MUTED)
    doc.text(S(t('grease.pdfQuestion')), M, y)
    font('bold', 9.5)
    doc.text(S(job.greaseFilled ? t('grease.pdfYes') : t('grease.pdfNo')), W - M, y, { align: 'right' })
    draw(LINE)
    doc.setLineWidth(0.2).line(M, y + 2.2, W - M, y + 2.2)
    y += 7
  }

  if (parts.length) {
    heading(t('parts.title'))
    table([t('parts.number'), t('parts.description'), t('parts.quantity'), t('parts.delivery')], parts.map((p) => [p.partNumber, p.description ?? '', p.quantity, p.deliveredCorrect ? t('parts.correct') : `${t('parts.wrong')}${p.errorReason ? `: ${p.errorReason}` : ''}`]),
      { columnStyles: { 2: { halign: 'right' } } })
  }

  for (const l of lists.filter((x) => results.some((r) => r.templateId === x.id))) {
    heading(l.name)
    table(['', t('pdf.item')], l.items.map((i) => [results.find((r) => r.templateId === l.id && r.itemId === i.id)?.checked ? t('pdf.check') : '', i.text]),
      { columnStyles: { 0: { cellWidth: 12, halign: 'center', fontStyle: 'bold', textColor: OK } } })
  }

  if (job.notes) {
    heading(t('jobs.notes'))
    font('normal', 9.5)
    const lines = doc.splitTextToSize(S(job.notes), W - 2 * M - 8) as string[]
    const lh = 4.4
    ensure(lines.length * lh + 6)
    fill(SOFT)
    doc.roundedRect(M, y - 2, W - 2 * M, lines.length * lh + 4.5, 2, 2, 'F')
    doc.text(lines, M + 4, y + 3.4, { lineHeightFactor: lh / (9.5 * 0.3528) })
    y += lines.length * lh + 6
  }

  // ---------- Photos, grouped by stage ----------
  if (jobPhotos.length) {
    const groups: Array<{ name: string; list: Photo[] }> = []
    const shown = stages.filter((st) => st.status !== 'skipped')
    for (const [i, st] of shown.entries()) {
      const list = jobPhotos.filter((p) => p.jobStageId === st.id)
      if (list.length) groups.push({ name: `${String(i + 1).padStart(2, '0')}  ${c.stage(st.stageTemplateId)}`, list })
    }
    const general = jobPhotos.filter((p) => !p.jobStageId || !shown.some((s) => s.id === p.jobStageId))
    if (general.length) groups.push({ name: t('jobs.generalPhotos'), list: general })
    const gap = 6
    const fw = (W - 2 * M - gap) / 2
    const fh = fw * 0.72
    const META = 3.4 // tags and date line
    const LINE_H = 3.6 // comment line at 8 pt
    const MAX_LINES = 14 // a longer comment is cut with an ellipsis so a photo never runs off the page
    /** Comment lines for a photo, wrapped to the frame width. */
    const commentLines = (p: Photo): string[] => {
      const txt = p.caption?.trim()
      if (!txt) return []
      font('normal', 8)
      const lines = doc.splitTextToSize(S(txt), fw) as string[]
      if (lines.length <= MAX_LINES) return lines
      const cut = lines.slice(0, MAX_LINES)
      cut[MAX_LINES - 1] = `${cut[MAX_LINES - 1]!.replace(/\s*\S*$/, '')}...`
      return cut
    }
    /** Frame height and caption height of a row: upright photos get a taller frame, and the
     *  whole row (frame + longest comment) always fits on one page. */
    const rowLayout = (row: Photo[]) => {
      const lines = row.map(commentLines)
      const capH = META + Math.max(0, ...lines.map((l) => l.length)) * LINE_H
      const upright = row.every((p) => p.height > p.width * 1.15)
      const frame = Math.min(upright ? fw * 1.1 : fh, BOTTOM - TOP - capH - 14)
      return { lines, capH, frame }
    }
    heading(t('photos.title'), t('pdf.photoCount', { count: jobPhotos.length }), fh + 16)
    for (const g of groups) {
      const first = rowLayout(g.list.slice(0, 2))
      ensure(first.frame + first.capH + 12) // keep the stage name with its first row
      font('bold', 9.5, TEAL)
      doc.text(S(`${g.name}  (${g.list.length})`), M, y)
      y += 3.5
      for (let i = 0; i < g.list.length; i += 2) {
        const row = g.list.slice(i, i + 2)
        const { lines, capH, frame } = rowLayout(row)
        ensure(frame + capH + 6)
        for (const [k, p] of row.entries()) {
          const x = M + k * (fw + gap)
          const src = p.shapes.length ? await renderAnnotated(p.blob, p.shapes, Math.min(1400, p.width), Math.round(Math.min(1400, p.width) * (p.height / p.width))) : p.blob
          const img = await toJpeg(src)
          fill(SOFT)
          doc.roundedRect(x, y, fw, frame, 2, 2, 'F')
          const sc = Math.min((fw - 4) / img.w, (frame - 4) / img.h)
          const iw = img.w * sc
          const ih = img.h * sc
          doc.addImage(img.url, 'JPEG', x + (fw - iw) / 2, y + (frame - ih) / 2, iw, ih)
          font('normal', 7, MUTED)
          const meta = [p.tags.map((tg) => t(`photos.tag.${tg}`)).join(', '), fmtDateTime(p.createdAt)].filter(Boolean).join('  -  ')
          doc.text(S(meta), x, y + frame + 3.6, { maxWidth: fw })
          if (lines[k]!.length) {
            font('normal', 8)
            doc.text(lines[k]!, x, y + frame + 3.6 + META + 0.4, { lineHeightFactor: LINE_H / (8 * 0.3528) })
          }
        }
        y += frame + capH + 6
      }
      y += 2
    }
  }

  // ---------- Customer approval (only jobs signed before 2026-12; nobody signs now) ----------
  if (approval) {
    heading(t('approval.title'), undefined, 38)
    draw(LINE)
    doc.setLineWidth(0.3).roundedRect(M, y - 3, W - 2 * M, 34, 2, 2, 'S')
    font('normal', 8.5, MUTED)
    doc.text(S(t('approval.name')), M + 4, y + 2)
    font('bold', 10)
    doc.text(S(approval.name), M + 4, y + 7)
    font('normal', 8.5, MUTED)
    doc.text(S(`${t('pdf.date')}: ${fmtDateTime(approval.at)}`), M + 4, y + 13)
    if (approval.note) doc.text(S(approval.note), M + 4, y + 19, { maxWidth: 80 })
    doc.addImage(await blobToDataUrl(approval.signature), 'PNG', W - M - 74, y - 1, 66, 24)
    draw(TEAL)
    doc.line(W - M - 76, y + 24, W - M - 6, y + 24)
    font('normal', 7, MUTED)
    doc.text(S(t('pdf.signature')), W - M - 41, y + 28, { align: 'center' })
    y += 36
  }

  // ---------- Slim header on later pages, footer on every page ----------
  const pages = doc.getNumberOfPages()
  for (let i = firstPage; i <= pages; i++) {
    doc.setPage(i)
    if (i > firstPage) {
      fill(CORAL)
      doc.rect(M, 12, W - 2 * M, 0.8, 'F')
      font('bold', 9)
      doc.text(S(title), M, 7.8, { maxWidth: W - 2 * M - 85 })
      const slim = [job.orderNumber, c.customer(job.customerId)].filter(Boolean).join('  -  ')
      font('bold', 8.5, CORAL_TEXT)
      if (slim) doc.text(S(slim), W - M, 7.8, { align: 'right' })
    }
    if (into) continue // the work-order PDF adds one footer with the pages of the whole order
    draw(LINE)
    doc.setLineWidth(0.3).line(M, H - 11, W - M, H - 11)
    font('bold', 7.5, TEAL)
    doc.text('Rotempo', M, H - 7)
    font('normal', 7.5, MUTED)
    doc.text(S(`${job.orderNumber ?? title}  -  ${fmtDate(now)}`), W / 2, H - 7, { align: 'center' })
    doc.text(S(t('pdf.page', { n: i, total: pages })), W - M, H - 7, { align: 'right' })
  }
  return doc
}

/**
 * One PDF for a whole work order (1.33): a cover with every job of the order (type, model, pieces,
 * status, man-hours), then each job's full report, one after the other, each starting on its own page
 * with its own header, tables and averages. Jobs stay separate in the app, so the averages stay right.
 */
export async function buildOrderPdf(db: RotempoDB, jobIds: string[], o: PdfOptions): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const { t, locale } = o
  const S = pdfSafe
  const now = Date.now()
  const jobs = (await db.jobs.bulkGet(jobIds)).filter((j): j is Job => !!j && !j.deletedAt).sort((a, b) => a.receivedAt - b.receivedAt || a.createdAt - b.createdAt)
  if (!jobs.length) throw new Error('job not found')
  const all = await loadReportData(db)
  const c = makeCtx(all, t, now)
  const hoursOf = (j: Job) => all.entries.filter((e) => e.jobId === j.id && e.kind === 'work').reduce((a, e) => a + printedMs(e, now, o.settings.workSchedule), 0)
  const order = jobs[0]!.orderNumber ?? ''
  const fmtDate = (ms?: number) => (ms ? new Date(ms).toLocaleDateString(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) : '-')

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 14
  const font = (style: 'normal' | 'bold', size: number, col: RGB = INK) => { doc.setFont('helvetica', style).setFontSize(size); doc.setTextColor(col[0], col[1], col[2]) }
  // Cover: the order and its jobs.
  const tx = await drawLogo(doc, o.settings, M)
  font('bold', 8, CORAL_TEXT); doc.text(S(t('pdf.orderKicker')), tx, 13)
  font('bold', 18); doc.text(S(order ? `${t('jobs.orderNumber')}: ${order}` : t('pdf.orderKicker')), tx, 22)
  font('normal', 10, MUTED)
  const customers = [...new Set(jobs.map((j) => c.customer(j.customerId)).filter(Boolean))].join(', ')
  doc.text(S([customers, t('pdf.orderJobs', { count: jobs.length })].filter(Boolean).join('  -  ')), tx, 29)
  font('normal', 7.5, MUTED)
  if (o.settings.reportCompanyName) doc.text(S(o.settings.reportCompanyName), W - M, 24, { align: 'right' })
  doc.text(S(`${t('pdf.generated')}: ${fmtDate(now)}`), W - M, 29, { align: 'right' })
  doc.setFillColor(CORAL[0], CORAL[1], CORAL[2]); doc.rect(0, 40, W, 1.2, 'F')
  const pieces = jobs.reduce((a, j) => a + j.quantity, 0)
  const hours = jobs.reduce((a, j) => a + hoursOf(j), 0)
  autoTable(doc, {
    startY: 52, margin: { left: M, right: M },
    head: [[t('jobs.type'), t('jobs.model'), t('jobs.quantity'), t('jobs.status'), t('jobs.receivedAt'), t('jobs.manHours')].map(S)],
    body: [
      ...jobs.map((j) => [c.jobType(j.jobTypeId), c.model(j.modelId) || '-', String(j.quantity), t(`status.${j.status}`), j.receivedUnknown ? '-' : fmtDate(j.receivedAt), formatHours(hoursOf(j), locale)].map(S)),
      [S(t('pdf.orderTotal')), '', String(pieces), '', '', formatHours(hours, locale)],
    ],
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 2.4, textColor: INK, lineColor: LINE },
    headStyles: { fillColor: INK, textColor: WHITE, fontStyle: 'bold', fontSize: 8.5 },
    alternateRowStyles: { fillColor: SOFT },
    columnStyles: { 2: { halign: 'right' }, 5: { halign: 'right' } },
    didParseCell: (d: { section: string; row: { index: number }; column: { index: number }; cell: { styles: { fontStyle: string; halign: string } } }) => {
      if (d.section === 'body' && d.row.index === jobs.length) d.cell.styles.fontStyle = 'bold'
      if (d.section === 'head' && (d.column.index === 2 || d.column.index === 5)) d.cell.styles.halign = 'right'
    },
  })
  const after = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 60) + 8
  font('normal', 8.5, MUTED)
  doc.text(doc.splitTextToSize(S(t('pdf.orderHelp')), W - 2 * M) as string[], M, after)

  for (const j of jobs) await drawJobPdf(db, j.id, o, { doc })

  // One footer for the whole order.
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.3).line(M, H - 11, W - M, H - 11)
    font('bold', 7.5, TEAL); doc.text('Rotempo', M, H - 7)
    font('normal', 7.5, MUTED)
    doc.text(S(`${order}  -  ${fmtDate(now)}`), W / 2, H - 7, { align: 'center' })
    doc.text(S(t('pdf.page', { n: i, total: pages })), W - M, H - 7, { align: 'right' })
  }
  return doc.output('blob')
}

/** File name for a job's report: order number (or title) and language. */
export const pdfFileName = (job: Job, title: string, lang: string) => `rotempo-${(job.orderNumber || title).replace(/[^\w.-]+/g, '_')}-${lang}.pdf`
