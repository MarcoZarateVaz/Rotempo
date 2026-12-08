import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from './Button'

/** On-screen signature (finger, stylus or mouse). Returns a PNG blob via onChange (null when cleared). */
export function SignaturePad({ onChange }: { onChange: (b: Blob | null) => void }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [dirty, setDirty] = useState(false)
  useEffect(() => {
    const c = ref.current!
    const r = c.getBoundingClientRect()
    c.width = Math.max(300, r.width) * 2
    c.height = 160 * 2
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.scale(2, 2)
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#111'
  }, [])
  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  const emit = () => ref.current!.toBlob((b) => onChange(b), 'image/png')
  return (
    <div>
      <canvas
        ref={ref}
        role="img"
        aria-label={t('approval.signHere')}
        className="h-40 w-full touch-none rounded-lg border-2 border-dashed border-border bg-white"
        onPointerDown={(e) => {
          const ctx = ref.current!.getContext('2d')
          if (!ctx) return
          ref.current!.setPointerCapture(e.pointerId)
          drawing.current = true
          const [x, y] = pos(e)
          ctx.beginPath()
          ctx.moveTo(x, y)
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return
          const ctx = ref.current!.getContext('2d')
          if (!ctx) return
          const [x, y] = pos(e)
          ctx.lineTo(x, y)
          ctx.stroke()
          setDirty(true)
        }}
        onPointerUp={() => { if (drawing.current) { drawing.current = false; emit() } }}
      />
      <div className="mt-1 flex items-center gap-2 text-sm text-muted">
        <span>{t('approval.signHere')}</span>
        {dirty && <Button variant="ghost" className="ml-auto" onClick={() => {
          const c = ref.current!
          c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
          setDirty(false)
          onChange(null)
        }}>{t('approval.clear')}</Button>}
      </div>
    </div>
  )
}
