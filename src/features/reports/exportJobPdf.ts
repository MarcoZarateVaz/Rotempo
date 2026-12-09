import i18n, { LOCALE_TAG, type Language } from '../../i18n'
import { db } from '../../data/db'
import type { Settings } from '../../domain/types'
import { downloadBytes } from '../../ui/files'
import { buildJobPdf, pdfFileName } from './jobPdf'

/** Reports come out in English unless another language is picked on the report page. */
export const DEFAULT_PDF_LANGUAGE: Language = 'en'

export interface ExportOptions {
  lang?: Language
  includePhotos?: boolean
  settings: Settings
  /** Job title for the file name when there is no order number. */
  title: string
}

/**
 * Builds a job's PDF and downloads it, or opens it in its own tab to print (the
 * browser's PDF viewer prints it). Works for a job at any stage, open or finished.
 * For printing, call it straight from the click: the tab opens before the PDF is built
 * so pop-up blockers allow it.
 */
export async function exportJobPdf(jobId: string, mode: 'download' | 'print', o: ExportOptions): Promise<void> {
  const lang = o.lang ?? DEFAULT_PDF_LANGUAGE
  const tab = mode === 'print' ? window.open('', '_blank') : null
  try {
    const job = await db.jobs.get(jobId)
    if (!job) throw new Error('job not found')
    const blob = await buildJobPdf(db, jobId, { t: i18n.getFixedT(lang) as never, locale: LOCALE_TAG[lang], includePhotos: o.includePhotos ?? true, settings: o.settings })
    if (mode === 'download') {
      downloadBytes(blob, pdfFileName(job, o.title, lang))
      return
    }
    const url = URL.createObjectURL(blob)
    if (tab) tab.location.href = url
    else window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000)
  } catch (e) {
    tab?.close()
    throw e
  }
}
