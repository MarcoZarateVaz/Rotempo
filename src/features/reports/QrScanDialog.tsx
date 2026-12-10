import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'

interface Props {
  open: boolean
  onClose: () => void
  /** Called once with the text of the first QR code read. */
  onRead: (text: string) => void
}

interface Detector { detect(src: CanvasImageSource): Promise<Array<{ rawValue: string }>> }
type DetectorCtor = new (o: { formats: string[] }) => Detector

/**
 * Reads a Rotempo QR label with the device camera, all on the device: the browser's
 * own barcode reader where there is one (Chrome on Android), otherwise jsQR, loaded
 * only when scanning (Safari on iPhone).
 */
export function QrScanDialog({ open, onClose, onRead }: Props) {
  const { t } = useTranslation()
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    let stream: MediaStream | null = null
    let stopped = false
    let timer = 0
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setError(t('qr.noCamera'))
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      } catch {
        return setError(t('qr.cameraDenied'))
      }
      if (stopped) return stream.getTracks().forEach((tr) => tr.stop())
      const v = video.current
      if (!v) return
      v.srcObject = stream
      await v.play().catch(() => undefined)

      const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
      let detector: Detector | null = null
      if (Native) {
        try { detector = new Native({ formats: ['qr_code'] }) } catch { detector = null }
      }
      const jsQR = detector ? null : (await import('jsqr')).default

      const tick = async () => {
        if (stopped || !v.videoWidth) { if (!stopped) timer = window.setTimeout(() => void tick(), 200); return }
        let text: string | undefined
        try {
          if (detector) text = (await detector.detect(v))[0]?.rawValue
          else if (jsQR && ctx) {
            // Scale down: plenty for a label held in front of the camera, and much faster.
            const scale = Math.min(1, 640 / v.videoWidth)
            canvas.width = Math.round(v.videoWidth * scale)
            canvas.height = Math.round(v.videoHeight * scale)
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
            text = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data
          }
        } catch { /* a frame that cannot be read: try the next one */ }
        if (stopped) return
        if (text) { stopped = true; onRead(text); return }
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
  }, [open, onRead, t])

  return (
    <Modal open={open} title={t('qr.scanTitle')} onClose={onClose} footer={<Button big onClick={onClose}>{t('common.close')}</Button>}>
      <div className="space-y-3">
        {error ? <p role="alert" className="text-alert">{error}</p> : (
          <>
            <video ref={video} muted playsInline className="aspect-square w-full rounded-lg bg-black object-cover" />
            <p className="text-sm text-muted">{t('qr.scanHelp')}</p>
          </>
        )}
      </div>
    </Modal>
  )
}
