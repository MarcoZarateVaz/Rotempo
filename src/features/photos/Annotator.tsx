import { useRef, useState } from 'react'
import { ArrowIcon, CircleIcon, TextIcon, UndoIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import type { Photo } from '../../domain/types'
import type { Shape } from '../../domain/photos'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { ShapesOverlay } from './ShapesOverlay'

const COLORS = ['#FFC21A', '#FF3B3B', '#3CCB7F', '#FFFFFF']
type Tool = 'arrow' | 'circle' | 'text'

/** Draw arrows, circles and text over a photo. The original pixels are never changed. */
export function Annotator({ photo, open, onClose, onSave }: { photo: Photo; open: boolean; onClose: () => void; onSave: (shapes: Shape[]) => void }) {
  const { t } = useTranslation()
  const url = useBlobUrl(photo.blob)
  const [shapes, setShapes] = useState<Shape[]>(photo.shapes)
  const [tool, setTool] = useState<Tool>('arrow')
  const [color, setColor] = useState(COLORS[0]!)
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<Shape | null>(null)
  const box = useRef<HTMLDivElement>(null)

  const rel = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }
  }
  const down = (e: React.PointerEvent) => {
    const p = rel(e)
    if (tool === 'text') {
      if (text.trim()) setShapes((s) => [...s, { kind: 'text', x: p.x, y: p.y, text: text.trim(), color }])
      return
    }
    ;(e.target as Element).setPointerCapture(e.pointerId)
    setDraft(tool === 'arrow' ? { kind: 'arrow', x1: p.x, y1: p.y, x2: p.x, y2: p.y, color } : { kind: 'circle', cx: p.x, cy: p.y, r: 0, color })
  }
  const move = (e: React.PointerEvent) => {
    if (!draft) return
    const p = rel(e)
    const r = box.current!.getBoundingClientRect()
    const aspect = r.width / r.height
    if (draft.kind === 'arrow') setDraft({ ...draft, x2: p.x, y2: p.y })
    else if (draft.kind === 'circle') {
      const dx = (p.x - draft.cx) * (photo.width >= photo.height ? 1 : aspect)
      const dy = (p.y - draft.cy) * (photo.width >= photo.height ? 1 / aspect : 1)
      setDraft({ ...draft, r: Math.hypot(dx, dy) })
    }
  }
  const up = () => {
    if (draft) setShapes((s) => [...s, draft])
    setDraft(null)
  }

  return (
    <Modal open={open} wide title={t('photos.annotate')} onClose={onClose}
      footer={<>
        <Button icon={UndoIcon} onClick={() => setShapes((s) => s.slice(0, -1))} disabled={!shapes.length}>{t('timer.undo')}</Button>
        <Button onClick={() => setShapes([])} disabled={!shapes.length}>{t('photos.clear')}</Button>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="primary" mutates onClick={() => onSave(shapes)}>{t('common.save')}</Button>
      </>}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(['arrow', 'circle', 'text'] as const).map((x) => (
          <Button key={x} aria-pressed={tool === x} variant={tool === x ? 'primary' : 'secondary'} icon={x === 'arrow' ? ArrowIcon : x === 'circle' ? CircleIcon : TextIcon} onClick={() => setTool(x)}>
            {t(`photos.tool.${x}`)}
          </Button>
        ))}
        {COLORS.map((c) => (
          <button key={c} type="button" aria-label={t('photos.color')} aria-pressed={color === c} onClick={() => setColor(c)}
            className={`h-11 w-11 rounded-full border-4 ${color === c ? 'border-text' : 'border-border'}`} style={{ background: c }} />
        ))}
        {tool === 'text' && <input className="input w-48" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('photos.textHint')} aria-label={t('photos.textHint')} />}
      </div>
      <div ref={box} className="relative mx-auto touch-none select-none" style={{ aspectRatio: `${photo.width}/${photo.height}`, maxHeight: '60vh' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up}>
        {url && <img src={url} alt="" className="h-full w-full" draggable={false} />}
        <ShapesOverlay shapes={draft ? [...shapes, draft] : shapes} width={photo.width} height={photo.height} />
      </div>
    </Modal>
  )
}
