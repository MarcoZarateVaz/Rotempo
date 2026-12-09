import type { RotempoDB } from '../../data/db'
import { resolveFields } from '../../data/repositories/sheetRepo'
import type { Settings } from '../../domain/types'
import { decimalHours } from '../../domain/time'
import { sumEffective, waitingMs } from '../../domain/worktime'
import { average, fieldValue } from '../../domain/sheets'
import { pdfSafe } from '../../domain/pdfText'
import { renderAnnotated } from '../photos/ShapesOverlay'
import { makeCtx, loadReportData } from './reportData'

type TFn = (k: string, o?: Record<string, unknown>) => string

export interface PdfOptions {
  t: TFn
  locale: string
  includePhotos: boolean
  settings: Settings
}

const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader()
  r.onload = () => res(String(r.result))
  r.onerror = () => rej(r.error)
  r.readAsDataURL(b)
})

/**
 * Builds the order report PDF entirely in the browser (jsPDF + autotable, loaded on demand).
 * Prints only what the user captured; nothing is invented or looked up.
 */
export async function buildJobPdf(db: RotempoDB, jobId: string, o: PdfOptions): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const { t, locale } = o
  const S = pdfSafe
  const job = await db.jobs.get(jobId)
  if (!job) throw new Error('job not found')
  const all = await loadReportData(db)
  const c = makeCtx(all, t, true)
  const stages = all.stages.filter((s) => s.jobId === jobId)
  const entries = all.entries.filter((e) => e.jobId === jobId)
  const items = all.items.filter((i) => i.jobId === jobId)
  const sheets = all.sheets.filter((s) => s.jobId === jobId)
  const parts = all.parts.filter((p) => p.jobId === jobId)
  const approval = all.approvals.filter((a) => a.jobId === jobId).sort((a, b) => b.at - a.at)[0]
  const lasers = (await db.laserMarks.where('jobId').equals(jobId).toArray()).filter((l) => !l.deletedAt)
  const photos = o.includePhotos ? (await db.photos.where('jobId').equals(jobId).toArray()).filter((p) => !p.deletedAt) : []
  const fields = await resolveFields(db, job.jobTypeId, job.modelId)
  const lists = (await db.checklistTemplates.toArray()).filter((l) => !l.deletedAt)
  const results = (await db.checklistResults.where('jobId').equals(jobId).toArray())
  const nonWorking = new Set(all.reasons.filter((r) => r.category === 'nonWorking').map((r) => r.id))

  const fmtDate = (ms?: number) => (ms ? new Date(ms).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' }) : '-')
  const fmtDateTime = (ms?: number) => (ms ? new Date(ms).toLocaleString(locale, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-')
  const hrs = (ms: number) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(decimalHours(ms))} h`

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 14
  let y = M
  const lastY = () => (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y
  const ensure = (h: number) => { if (y + h > H - 16) { doc.addPage(); y = M } }
  const heading = (txt: string) => {
    ensure(14)
    y += 4
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(30, 35, 41)
    doc.text(S(txt), M, y)
    doc.setDrawColor(232, 168, 0).setLineWidth(0.6).line(M, y + 1.5, M + 30, y + 1.5)
    y += 6
  }
  const table = (head: string[], body: Array<Array<string | number>>, extra: Record<string, unknown> = {}) => {
    autoTable(doc, {
      startY: y, margin: { left: M, right: M }, head: [head.map(S)], body: body.map((r) => r.map((v) => S(v))),
      styles: { fontSize: 9, cellPadding: 1.6 }, headStyles: { fillColor: [58, 66, 76] }, theme: 'grid', ...extra,
    })
    y = lastY() + 4
  }

  // Header: user's logo (or the app icon) and company name.
  let logo: string | undefined
  try {
    logo = o.settings.reportLogo ? await blobToDataUrl(o.settings.reportLogo) : await blobToDataUrl(await (await fetch('./icons/icon-192.png')).blob())
  } catch { /* no logo */ }
  if (logo) {
    const props = doc.getImageProperties(logo)
    const lh = 16
    doc.addImage(logo, props.fileType, M, y, (props.width / props.height) * lh, lh)
  }
  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(30, 35, 41)
  doc.text(S(t('pdf.title')), W - M, y + 6, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(10)
  if (o.settings.reportCompanyName) doc.text(S(o.settings.reportCompanyName), W - M, y + 12, { align: 'right' })
  y += 22

  const ws = o.settings.workSchedule
  const work = sumEffective(entries, Date.now(), ws, (e) => e.kind === 'work')
  const wait = entries.filter((e) => !e.deletedAt && e.kind === 'pause' && !nonWorking.has(e.pauseReasonId ?? '')).reduce((a, e) => a + waitingMs(e, Date.now(), ws), 0)
  table([t('pdf.field'), t('pdf.value'), t('pdf.field'), t('pdf.value')], [
    [t('jobs.orderNumber'), job.orderNumber ?? '-', t('jobs.customer'), c.customer(job.customerId) || '-'],
    [t('jobs.type'), c.jobType(job.jobTypeId), t('jobs.model'), c.model(job.modelId) || '-'],
    [t('jobs.quantity'), job.quantity, t('jobs.status'), t(`status.${job.status}`)],
    [t('jobs.receivedAt'), fmtDate(job.receivedAt), t('jobs.dueAt'), fmtDate(job.dueAt)],
    [t('excel.closedAt'), fmtDate(job.closedAt), t('pdf.generated'), fmtDateTime(Date.now())],
    [t('jobs.manHours'), hrs(work), t('jobs.waitHours'), hrs(wait)],
  ], { theme: 'plain', columnStyles: { 0: { fontStyle: 'bold' }, 2: { fontStyle: 'bold' } } })

  if (stages.length) {
    heading(t('admin.stages'))
    table([t('sessions.stage'), t('jobs.stageStatus'), t('excel.workH')], stages.map((s) => [c.stage(s.stageTemplateId), t(`stageStatus.${s.status}`), hrs(sumEffective(entries, Date.now(), ws, (e) => e.kind === 'work' && e.jobStageId === s.id))]))
  }

  const label = (f: (typeof fields)[number]) => f.label || (f.builtinKey ? t(`sheets.field.${f.builtinKey}`) : f.key)
  items.forEach((it, idx) => {
    const arr = sheets.find((s) => s.jobItemId === it.id && s.phase === 'arrival')
    const dep = sheets.find((s) => s.jobItemId === it.id && s.phase === 'departure')
    const marks = lasers.filter((l) => l.jobItemId === it.id)
    if (!arr && !dep && !marks.length) return
    heading(`${t('sheets.piece')} ${idx + 1}${it.serialNumber ? ` - ${t('jobs.serial')}: ${it.serialNumber}` : ''}`)
    const val = (d: typeof arr, f: (typeof fields)[number]) => {
      if (!d) return ''
      if (f.type === 'torque' && d.torqueReadings.length) return `${d.torqueReadings.join(' / ')} (${t('sheets.average')} ${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(average(d.torqueReadings) ?? 0)}) ${t(`sheets.unit.${d.torqueUnit}`)}`
      return String(fieldValue(d, f) ?? '')
    }
    const rows = fields.map((f) => [label(f), val(arr, f), val(dep, f)]).filter((r) => r[1] || r[2])
    if (rows.length) table([t('sheets.field.header'), t('sheets.arrival'), t('sheets.departure')], rows, { columnStyles: { 0: { fontStyle: 'bold', cellWidth: 50 } } })
    const reasons = dep ? Object.entries(dep.diffReasons).filter(([, v]) => v) : []
    if (reasons.length) table([t('pdf.diffReason'), ''], reasons.map(([k, v]) => [label(fields.find((f) => f.key === k) ?? { key: k, type: 'text' }), v]))
    if (marks.length) table([t('laser.content'), t('laser.location'), t('laser.verifiedCorrect'), t('laser.verifiedLegible')], marks.map((m) => [m.content, m.location ?? '', m.verifiedCorrect ? t('common.yes') : t('common.no'), m.verifiedLegible ? t('common.yes') : t('common.no')]))
  })

  if (parts.length) {
    heading(t('parts.title'))
    table([t('parts.number'), t('parts.description'), t('parts.quantity'), t('parts.delivery')], parts.map((p) => [p.partNumber, p.description ?? '', p.quantity, p.deliveredCorrect ? t('parts.correct') : `${t('parts.wrong')}${p.errorReason ? `: ${p.errorReason}` : ''}`]))
  }

  const usedLists = lists.filter((l) => results.some((r) => r.templateId === l.id))
  for (const l of usedLists) {
    heading(l.name)
    table(['', t('pdf.item')], l.items.map((i) => [results.find((r) => r.templateId === l.id && r.itemId === i.id)?.checked ? 'X' : '', i.text]), { columnStyles: { 0: { cellWidth: 10, halign: 'center' } } })
  }

  if (job.notes) {
    heading(t('jobs.notes'))
    doc.setFont('helvetica', 'normal').setFontSize(10)
    const lines = doc.splitTextToSize(S(job.notes), W - 2 * M) as string[]
    ensure(lines.length * 5)
    doc.text(lines, M, y)
    y += lines.length * 5 + 2
  }

  if (photos.length) {
    heading(t('photos.title'))
    const colW = (W - 2 * M - 6) / 2
    let col = 0
    let rowH = 0
    for (const p of photos) {
      const scale = Math.min(1, 1400 / Math.max(p.width, p.height))
      const w = Math.round(p.width * scale)
      const h = Math.round(p.height * scale)
      const img = await blobToDataUrl(p.shapes.length ? await renderAnnotated(p.blob, p.shapes, w, h) : p.blob)
      const ih = Math.min(colW * (p.height / p.width), 90)
      const iw = ih * (p.width / p.height)
      if (col === 0) ensure(ih + 10)
      const x = M + col * (colW + 6)
      doc.addImage(img, 'JPEG', x, y, iw, ih)
      doc.setFontSize(8).setTextColor(85, 96, 107)
      doc.text(S([p.tags.map((tg) => t(`photos.tag.${tg}`)).join(', '), p.caption].filter(Boolean).join(' - ')), x, y + ih + 4, { maxWidth: colW })
      doc.setTextColor(30, 35, 41)
      rowH = Math.max(rowH, ih + 8)
      col++
      if (col === 2) { col = 0; y += rowH; rowH = 0 }
    }
    if (col) y += rowH
  }

  heading(t('approval.title'))
  if (approval) {
    doc.setFont('helvetica', 'normal').setFontSize(10)
    doc.text(S(`${t('approval.name')}: ${approval.name}`), M, y)
    doc.text(S(`${t('pdf.date')}: ${fmtDateTime(approval.at)}`), M, y + 5)
    if (approval.note) doc.text(S(approval.note), M, y + 10, { maxWidth: W - 2 * M })
    y += approval.note ? 14 : 9
    ensure(30)
    doc.addImage(await blobToDataUrl(approval.signature), 'PNG', M, y, 60, 24)
    doc.setDrawColor(85, 96, 107).setLineWidth(0.3).line(M, y + 25, M + 70, y + 25)
    y += 30
  } else {
    doc.setFont('helvetica', 'italic').setFontSize(10).text(S(t('pdf.notApproved')), M, y)
    y += 8
  }

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(85, 96, 107)
    doc.text(S(`${job.orderNumber ?? ''}  ${t('pdf.page', { n: i, total: pages })}`), W - M, H - 8, { align: 'right' })
    doc.text('Rotempo', M, H - 8)
  }
  return doc.output('blob')
}
