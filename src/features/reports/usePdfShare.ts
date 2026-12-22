import { useState } from 'react'
import { downloadFile, shareFile } from './exportJobPdf'

/**
 * Share flow for a PDF built on demand. If building took longer than the browser lets a
 * tap open the share sheet, the file is kept `ready` and the next tap shares it at once.
 */
export function usePdfShare(title: string) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState<File | null>(null)
  /** Name of the file saved to Downloads when this device could not open its share sheet. */
  const [downloaded, setDownloaded] = useState('')
  /** `onDone` runs once the file was shared or downloaded (not when the person cancels). */
  const run = (build: () => Promise<File>, onDone?: (how: 'shared' | 'downloaded', name: string) => void) => {
    setFailed(false)
    setDownloaded('')
    const go = async () => {
      const file = ready ?? await build()
      const second = !!ready
      setReady(null)
      let res = await shareFile(file, title)
      // Refused again on a fresh tap: it isn't the time it took, the device won't share this file. Save it instead.
      if (res === 'needsTap' && second) { downloadFile(file); res = 'downloaded' }
      if (res === 'downloaded') setDownloaded(file.name)
      if (res === 'needsTap') setReady(file)
      else if (res === 'shared' || res === 'downloaded') onDone?.(res, file.name)
    }
    setBusy(!ready)
    go().catch((e: unknown) => { console.error(e); setFailed(true) }).finally(() => setBusy(false))
  }
  return { busy, failed, ready: !!ready, downloaded, run }
}
