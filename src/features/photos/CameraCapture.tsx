import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CameraIcon, BoltIcon, ImageIcon } from '../../ui/icons'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'

interface ImageCaptureLike { takePhoto(): Promise<Blob> }
type ImageCaptureCtor = new (track: MediaStreamTrack) => ImageCaptureLike

import { canUseInAppCamera } from './camera'

/**
 * Takes a photo with the camera shown inside the app. The phone's own camera app sends the
 * app to the background, and Android can close it there to free memory: on return the app
 * restarted (asking for the PIN) and the photo was lost. Here the app never leaves the screen.
 * Uses the full camera resolution where the browser allows it (ImageCapture), otherwise the
 * largest video frame. Mount it only while it is open: it starts the camera when mounted.
 */
export function CameraCapture({ title, onClose, onCapture, onUsePhoneCamera, onGallery }: {
  /** What the photo is of; "Take photo" when not given. */
  title?: string
  onClose: () => void
  onCapture: (file: File) => void
  /** Falls back to the phone's camera app (when this one cannot start). */
  onUsePhoneCamera: () => void
  /** Pick one already taken instead (1.50: the camera opens first, without asking). */
  onGallery?: () => void
}) {
  const { t } = useTranslation()
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  // Camera could not start: only the phone camera is left.
  const [error, setError] = useState('')
  // One shot failed: the viewfinder stays, so it can be tried again.
  const [shotError, setShotError] = useState('')
  const [busy, setBusy] = useState(false)
  // False once the dialog closes: a capture still running must not deliver its photo.
  const alive = useRef(true)
  const [torch, setTorch] = useState<boolean | null>(null) // null: no torch on this camera

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  useEffect(() => {
    let stopped = false
    const start = async () => {
      if (!canUseInAppCamera()) return setError(t('photos.cam.noCamera'))
      let s: MediaStream
      try {
        s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 4096 }, height: { ideal: 3072 } },
          audio: false,
        })
      } catch (e) {
        console.error(e)
        return setError(t('photos.cam.denied'))
      }
      if (stopped) return s.getTracks().forEach((tr) => tr.stop())
      stream.current = s
      const caps = (s.getVideoTracks()[0]?.getCapabilities?.() ?? {}) as { torch?: boolean }
      if (caps.torch) setTorch(false)
      const v = video.current
      if (!v) return
      v.srcObject = s
      await v.play().catch(() => undefined)
      if (!stopped) setReady(true)
    }
    void start()
    return () => {
      stopped = true
      stream.current?.getTracks().forEach((tr) => tr.stop())
      stream.current = null
    }
  }, [t])

  const toggleTorch = async () => {
    const track = stream.current?.getVideoTracks()[0]
    if (!track || torch === null) return
    try {
      await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] })
      setTorch(!torch)
    } catch { setTorch(null) }
  }

  const shoot = async () => {
    const track = stream.current?.getVideoTracks()[0]
    const v = video.current
    if (!track || !v || busy) return
    setBusy(true)
    setShotError('')
    try {
      let blob: Blob | null = null
      const IC = (window as unknown as { ImageCapture?: ImageCaptureCtor }).ImageCapture
      if (IC) {
        try { blob = await new IC(track).takePhoto() } catch { blob = null }
      }
      if (!blob || !blob.size) {
        if (!v.videoWidth || !v.videoHeight) throw new Error('no frame yet')
        const c = document.createElement('canvas')
        c.width = v.videoWidth
        c.height = v.videoHeight
        c.getContext('2d')!.drawImage(v, 0, 0)
        blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.92))
      }
      if (!blob) throw new Error('capture')
      if (!alive.current) return // closed (Cancel) while the photo was being taken: nothing is saved
      onCapture(new File([blob], `foto-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' }))
    } catch (e) {
      console.error(e)
      if (alive.current) setShotError(t('photos.cam.failed'))
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  return (
    <Modal open wide title={title ?? t('photos.cam.title')} onClose={onClose}
      footer={<>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        {onGallery && <Button icon={ImageIcon} onClick={onGallery}>{t('photos.gallery')}</Button>}
        {torch !== null && (
          <Button icon={BoltIcon} aria-pressed={torch} variant={torch ? 'primary' : 'secondary'} onClick={() => void toggleTorch()}>{t('photos.cam.torch')}</Button>
        )}
        {error ? (
          <Button variant="primary" icon={CameraIcon} onClick={onUsePhoneCamera}>{t('photos.cam.usePhoneCamera')}</Button>
        ) : (<>
          {shotError && <Button icon={CameraIcon} onClick={onUsePhoneCamera}>{t('photos.cam.usePhoneCamera')}</Button>}
          <Button big variant="primary" icon={CameraIcon} disabled={!ready || busy} onClick={() => void shoot()} data-testid="camera-shoot">
            {busy ? t('common.working') : shotError ? t('photos.cam.retry') : t('photos.cam.shoot')}
          </Button>
        </>)}
      </>}>
      {error ? (
        <p role="alert" className="text-alert">{error}</p>
      ) : (
        <div className="relative flex min-h-48 items-center justify-center overflow-hidden rounded-lg bg-black">
          <video ref={video} playsInline muted className="max-h-[60vh] w-full object-contain" aria-label={t('photos.cam.title')} />
          {!ready && <p className="absolute text-sm text-white/80">{t('photos.cam.starting')}</p>}
        </div>
      )}
      {!error && shotError && <p role="alert" className="mt-2 text-sm text-alert">{shotError}</p>}
    </Modal>
  )
}
