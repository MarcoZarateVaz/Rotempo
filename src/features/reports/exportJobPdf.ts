import { orderKey } from '../../domain/workOrder'
import i18n, { LOCALE_TAG, type Language } from '../../i18n'
import { db as appDb, type RotempoDB } from '../../data/db'
import type { Settings } from '../../domain/types'
import { downloadBytes } from '../../ui/files'
import { buildJobPdf, buildOrderPdf, pdfFileName } from './jobPdf'

/** Reports come out in English unless another language is picked on the report page. */
export const DEFAULT_PDF_LANGUAGE: Language = 'en'

export interface ExportOptions {
  lang?: Language
  includePhotos?: boolean
  settings: Settings
  /** Job title for the file name when there is no order number. */
  title: string
  /** Database to read the job from (the PDF samples use their own). */
  db?: RotempoDB
}

/** Builds a job's PDF report as a named file. Works for a job at any stage, open or finished. */
export async function buildJobPdfFile(jobId: string, o: ExportOptions): Promise<File> {
  const lang = o.lang ?? DEFAULT_PDF_LANGUAGE
  const db = o.db ?? appDb
  const job = await db.jobs.get(jobId)
  if (!job) throw new Error('job not found')
  const blob = await buildJobPdf(db, jobId, { t: i18n.getFixedT(lang) as never, locale: LOCALE_TAG[lang], includePhotos: o.includePhotos ?? true, settings: o.settings })
  return new File([blob], pdfFileName(job, o.title, lang), { type: 'application/pdf' })
}

/** The other jobs with the same work order (not deleted), the given one included, oldest first. */
export async function orderJobIds(db: RotempoDB, orderNumber?: string): Promise<string[]> {
  const order = orderKey(orderNumber)
  if (!order) return []
  return (await db.jobs.toArray()).filter((j) => !j.deletedAt && orderKey(j.orderNumber) === order).sort((a, b) => a.receivedAt - b.receivedAt || a.createdAt - b.createdAt).map((j) => j.id)
}

/** One PDF with every job of a work order (cover + each job's report). */
export async function buildOrderPdfFile(orderNumber: string, o: ExportOptions): Promise<File> {
  const lang = o.lang ?? DEFAULT_PDF_LANGUAGE
  const db = o.db ?? appDb
  const ids = await orderJobIds(db, orderNumber)
  const blob = await buildOrderPdf(db, ids, { t: i18n.getFixedT(lang) as never, locale: LOCALE_TAG[lang], includePhotos: o.includePhotos ?? true, settings: o.settings })
  return new File([blob], `rotempo-orden-${orderNumber.trim().replace(/[^\w.-]+/g, '_')}-${lang}.pdf`, { type: 'application/pdf' })
}

export function downloadFile(file: File) {
  downloadBytes(file, file.name)
}

/** Whether this device can hand a PDF to its share sheet (phones and tablets, some desktops). */
export function canSharePdf(): boolean {
  const probe = new File([''], 'x.pdf', { type: 'application/pdf' })
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [probe] })
}

export type ShareResult = 'shared' | 'cancelled' | 'downloaded' | 'needsTap'

/** Whether this device's share sheet takes this file (each kind of file is checked apart). */
export const canShareFile = (file: File): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [file] })

/**
 * Opens the device's share sheet (WhatsApp, mail…) with the PDF. Where files cannot be
 * shared it downloads the PDF instead. Building a big report can outlast the tap that
 * allows sharing; then it answers "needsTap" and a second tap shares the ready file.
 */
export async function shareFile(file: File, title: string): Promise<ShareResult> {
  // Each file is checked: a phone may share a PDF but not another kind of file (then it is downloaded).
  const can = file.type === 'application/pdf' ? canSharePdf() : canShareFile(file)
  if (!can) {
    downloadFile(file)
    return 'downloaded'
  }
  try {
    await navigator.share({ files: [file], title })
    return 'shared'
  } catch (e) {
    const name = (e as { name?: string })?.name
    if (name === 'AbortError') return 'cancelled'
    if (name === 'NotAllowedError') return 'needsTap'
    throw e
  }
}
