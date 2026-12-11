import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowIcon, BrushIcon, CircleIcon, EraserIcon, RectIcon, RedoIcon, TextIcon, UndoIcon } from '../../ui/icons'
import {
  SHAPE_COLORS, SHAPE_TEXT_MAX, SHAPE_WIDTHS, TEXT_SIZES, shapeIsVisible, type Shape,
} from '../../domain/photos'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { ShapesOverlay } from './ShapesOverlay'

type Tool = 'pen' | 'arrow' | 'ellipse' | 'rect' | 'text'
const TOOLS: { id: Tool; icon: typeof ArrowIcon }[] = [
  { id: 'pen', icon: BrushIcon },
  { id: 'arrow', icon: ArrowIcon },
  { id: 'ellipse', icon: CircleIcon },
  { id: 'rect', icon: RectIcon },
  { id: 'text', icon: TextIcon },
]
const SIZE_KEYS = ['thin', 'medium', 'thick'] as const

/** Photo size after EXIF rotation, when the caller does not know it yet (a photo not saved). */
function useImageSize(blob: Blob, known?: { width: number; height: number }) {
  const [size, setSize] = useState(known ?? null)
  useEffect(() => {
    if (known) return
    let alive = true
    void createImageBitmap(blob).then((b) => { if (alive) setSize({ width: b.width, height: b.height }); b.close?.() }).catch(() => { if (alive) setSize({ width: 4, height: 3 }) })
    return () => { alive = false }
  }, [blob, known])
  return [size, setSize] as const
}

/**
 * Small photo editor: freehand pen, arrows, circles, boxes and text, in six colors and three
 * sizes, with undo and redo. The original pixels are never changed: the marks are saved as
 * shapes on top and burned into the photo only for the PDF.
 */
export function Annotator({ blob, width, height, shapes: initial, open, onClose, onSave }: {
  blob: Blob
  width?: number
  height?: number
  shapes: Shape[]
  open: boolean
  onClose: () => void
  /** May return a promise: the editor stays open, with a message, if it fails. */
  onSave: (shapes: Shape[]) => void | Promise<void>
}) {
  const { t } = useTranslation()
  const url = useBlobUrl(blob)
  const [size, setSize] = useImageSize(blob, width && height ? { width, height } : undefined)
  const [shapes, setShapes] = useState<Shape[]>(initial)
  const [redo, setRedo] = useState<Shape[]>([])
  const [tool, setTool] = useState<Tool>('pen')
  const [color, setColor] = useState<string>(SHAPE_COLORS[0])
  const [sizeIx, setSizeIx] = useState(1)
  const [draft, setDraft] = useState<Shape | null>(null)
  const [textAt, setTextAt] = useState<{ x: number; y: number } | null>(null)
  const [text, setText] = useState('')
  const [discard, setDiscard] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const pointer = useRef<number | null>(null)
  const textInput = useRef<HTMLInputElement>(null)

  const changed = JSON.stringify(shapes) !== JSON.stringify(initial)
  const push = (s: Shape) => { setShapes((x) => [...x, s]); setRedo([]) }
  const w = SHAPE_WIDTHS[sizeIx]!

  const rel = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }
  }
  const down = (e: React.PointerEvent) => {
    if (pointer.current !== null || e.button > 0) return // one finger draws; a second one is ignored
    pointer.current = e.pointerId
    box.current?.setPointerCapture?.(e.pointerId)
    const p = rel(e)
    if (tool === 'text') return
    setTextAt(null)
    if (tool === 'pen') setDraft({ kind: 'pen', pts: [p.x, p.y], color, w })
    else setDraft({ kind: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, w })
  }
  const move = (e: React.PointerEvent) => {
    if (e.pointerId !== pointer.current || !draft) return
    const p = rel(e)
    if (draft.kind === 'pen') {
      const n = draft.pts.length
      // Skip points closer than ~0.4 % of the photo: smoother lines, smaller data.
      if (Math.hypot(p.x - draft.pts[n - 2]!, p.y - draft.pts[n - 1]!) < 0.004) return
      setDraft({ ...draft, pts: [...draft.pts, p.x, p.y] })
    } else if (draft.kind === 'arrow' || draft.kind === 'ellipse' || draft.kind === 'rect') {
      setDraft({ ...draft, x2: p.x, y2: p.y })
    }
  }
  const up = (e: React.PointerEvent) => {
    if (e.pointerId !== pointer.current) return
    pointer.current = null
    if (tool === 'text') {
      const p = rel(e)
      setTextAt(p)
      setTimeout(() => textInput.current?.focus(), 0)
      return
    }
    if (draft && shapeIsVisible(draft)) push(draft)
    setDraft(null)
  }
  const cancelPointer = () => { pointer.current = null; setDraft(null) }
  const addText = () => {
    const v = text.trim()
    if (textAt && v) push({ kind: 'text', x: textAt.x, y: textAt.y, text: v, color, size: TEXT_SIZES[sizeIx] })
    setText('')
    setTextAt(null)
  }
  const undo = () => {
    if (!shapes.length) return
    setRedo([...redo, shapes[shapes.length - 1]!])
    setShapes(shapes.slice(0, -1))
  }
  const redoOne = () => {
    if (!redo.length) return
    setShapes([...shapes, redo[redo.length - 1]!])
    setRedo(redo.slice(0, -1))
  }
  const save = async () => {
    setSaving(true)
    setSaveError(false)
    try {
      await onSave(shapes)
    } catch (e) {
      console.error(e)
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }
  const close = () => (changed ? setDiscard(true) : onClose())

  const W = size?.width ?? 4
  const H = size?.height ?? 3
  const marker = textAt && { left: `${textAt.x * 100}%`, top: `${textAt.y * 100}%` }

  return (
    <Modal open={open} wide title={t('photos.editor.title')} onClose={close}
      footer={<>
        <Button onClick={close}>{t('common.cancel')}</Button>
        <Button variant="primary" mutates disabled={saving} onClick={() => void save()} data-testid="editor-save">{saving ? t('common.working') : t('common.save')}</Button>
      </>}>
      <div className="mb-2 grid grid-cols-5 gap-1.5" role="group" aria-label={t('photos.editor.tools')}>
        {TOOLS.map(({ id, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={tool === id} onClick={() => { setTool(id); if (id !== 'text') setTextAt(null) }}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-lg border px-1 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:text-sm ${tool === id ? 'border-transparent bg-accent text-on-accent' : 'border-border bg-surface-2 hover:bg-surface-3'}`}>
            <Icon size={20} aria-hidden />{t(`photos.tool.${id}`)}
          </button>
        ))}
      </div>
      <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label={t('photos.color')}>
        {SHAPE_COLORS.map((c) => (
          <button key={c} type="button" aria-label={t(`photos.colors.${c.slice(1)}`)} aria-pressed={color === c} onClick={() => setColor(c)}
            className={`h-10 w-10 rounded-full border-2 ${color === c ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface-2 border-text' : 'border-border-strong'}`} style={{ background: c }} />
        ))}
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <div className="flex gap-1.5" role="group" aria-label={t('photos.editor.size')}>
          {SIZE_KEYS.map((k, i) => (
            <button key={k} type="button" aria-label={t(`photos.editor.${k}`)} aria-pressed={sizeIx === i} onClick={() => setSizeIx(i)}
              className={`flex h-10 w-10 items-center justify-center rounded-lg border-2 ${sizeIx === i ? 'border-accent bg-surface-3' : 'border-border'}`}>
              <span className="rounded-full" style={{ width: 6 + i * 6, height: 6 + i * 6, background: color, boxShadow: '0 0 0 1px rgba(0,0,0,.5)' }} />
            </button>
          ))}
        </div>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden />
        <Button icon={UndoIcon} className="!min-h-10 !px-2.5" onClick={undo} disabled={!shapes.length} aria-label={t('timer.undo')} title={t('timer.undo')} />
        <Button icon={RedoIcon} className="!min-h-10 !px-2.5" onClick={redoOne} disabled={!redo.length} aria-label={t('photos.editor.redo')} title={t('photos.editor.redo')} />
        <Button icon={EraserIcon} className="!min-h-10 !px-2.5" onClick={() => { setShapes([]); setRedo([]) }} disabled={!shapes.length} aria-label={t('photos.clear')} title={t('photos.clear')} />
      </div>
      {textAt && (
        <form className="mb-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); addText() }}>
          <input ref={textInput} className="input min-w-0 flex-1" value={text} maxLength={SHAPE_TEXT_MAX} enterKeyHint="done"
            onChange={(e) => setText(e.target.value)} placeholder={t('photos.editor.textPlaceholder')} aria-label={t('photos.editor.textPlaceholder')} data-testid="editor-text" />
          <Button type="submit" variant="primary" disabled={!text.trim()}>{t('photos.editor.addText')}</Button>
          <Button onClick={() => { setTextAt(null); setText('') }}>{t('common.cancel')}</Button>
        </form>
      )}
      <p className="mb-2 text-xs text-muted">{t(`photos.editor.hint.${tool === 'text' ? 'text' : 'draw'}`)}</p>
      {/* The photo fits under the toolbars without scrolling: the dialog is 85vh tall and its other parts take ~330 px. */}
      {size && (
        <div ref={box} data-testid="editor-canvas" className="relative mx-auto touch-none select-none overflow-hidden rounded-lg bg-surface-3"
          style={{ aspectRatio: `${W}/${H}`, width: `min(100%, max(12rem, calc((85vh - 330px) * ${W / H})))`, cursor: tool === 'text' ? 'text' : 'crosshair' }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancelPointer}>
          {url && <img src={url} alt="" className="h-full w-full" draggable={false}
            onLoad={(e) => { const { naturalWidth: nw, naturalHeight: nh } = e.currentTarget; if (nw && nh && (nw !== W || nh !== H) && !(width && height)) setSize({ width: nw, height: nh }) }} />}
          <ShapesOverlay shapes={draft ? [...shapes, draft] : shapes} width={W} height={H} />
          {marker && <span aria-hidden className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent/70 shadow" style={marker} />}
        </div>
      )}
      {saveError && <p role="alert" className="mt-2 text-sm text-alert">{t('photos.editor.saveError')}</p>}
      <ConfirmDialog open={discard} danger title={t('photos.editor.discardTitle')} message={t('photos.editor.discardMessage')} confirmLabel={t('photos.editor.discard')}
        onCancel={() => setDiscard(false)} onConfirm={() => { setDiscard(false); onClose() }} />
    </Modal>
  )
}
