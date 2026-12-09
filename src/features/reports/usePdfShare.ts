import { useState } from 'react'
import { shareFile } from './exportJobPdf'

/**
 * Share flow for a PDF built on demand. If building took longer than the browser lets a
 * tap open the share sheet, the file is kept `ready` and the next tap shares it at once.
 */
export function usePdfShare(title: string) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState<File | null>(null)
  const run = (build: () => Promise<File>) => {
    setFailed(false)
    const go = async () => {
      const file = ready ?? await build()
      setReady(null)
      if ((await shareFile(file, title)) === 'needsTap') setReady(file)
    }
    setBusy(!ready)
    go().catch((e: unknown) => { console.error(e); setFailed(true) }).finally(() => setBusy(false))
  }
  return { busy, failed, ready: !!ready, run }
}
