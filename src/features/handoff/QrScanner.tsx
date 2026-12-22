import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface Detector { detect(src: CanvasImageSource): Promise<Array<{ rawValue: string }>> }
type DetectorCtor = new (o: { formats: string[] }) => Detector

/**
 * Reads a QR code with the camera, all on the phone: the browser's own reader where there is one that works
 * (Chrome on Android), otherwise jsQR, loaded only when it is needed (iPhone). Mount it only while scanning:
 * the camera is on as long as it is. `onRead` says whether the code was the one wanted; if not, it goes on.
 */
export function QrScanner({ onRead }: { onRead: (text: string) => boolean }) {
  const { t } = useTranslation()
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let stream: MediaStream | null = null
    let stopped = false
    let timer = 0
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setError(t('handoff.noCamera'))
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      } catch {
        if (!stopped) setError(t('handoff.cameraDenied'))
        return
      }
      const v = video.current
      if (stopped || !v) return stream.getTracks().forEach((tr) => tr.stop())
      v.srcObject = stream
      await v.play().catch(() => undefined)

      const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
      let detector: Detector | null = null
      if (Native) try { detector = new Native({ formats: ['qr_code'] }) } catch { /* not for QR on this phone */ }

      const read = async (): Promise<string | undefined> => {
        if (!v.videoWidth) return undefined
        // Some phones have the native reader but it never works (no Play Services): jsQR takes over.
        if (detector) try { return (await detector.detect(v))[0]?.rawValue } catch { detector = null }
        if (!ctx) return undefined
        const jsQR = (await import('jsqr')).default
        const scale = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight))
        canvas.width = Math.round(v.videoWidth * scale)
        canvas.height = Math.round(v.videoHeight * scale)
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
        return jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data
      }
      const tick = async () => {
        let text: string | undefined
        try { text = await read() } catch { /* a frame that cannot be read: try the next one */ }
        if (stopped || (text && onRead(text))) return
        timer = window.setTimeout(() => void tick(), 200)
      }
      void tick()
    }
    void start()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((tr) => tr.stop())
    }
  }, [onRead, t])

  if (error) return <p role="alert" className="text-alert">{error}</p>
  return (
    <>
      <video ref={video} muted playsInline aria-label={t('handoff.receiveTitle')} className="mx-auto aspect-square w-full max-w-80 rounded-lg bg-black object-cover" />
      <p className="text-center text-sm text-muted">{t('handoff.scanHelp')}</p>
    </>
  )
}
