import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckIcon, CropIcon, EraserIcon, MoveIcon, PencilIcon, RedoIcon, TrashIcon, UndoIcon, XIcon, ZoomInIcon, ZoomOutIcon } from '../../ui/icons'
import {
  DIM_TEXT_MAX, SHAPE_COLORS, SHAPE_TEXT_MAX, SHAPE_WIDTHS, TEXT_SIZES, WHOLE, cropSize, dimPart, hitShape, moveDimEnd, moveShape, sameCrop, shapeBounds, shapeIsVisible, shapesToCrop, type Crop, type Dim, type Shape,
} from '../../domain/photos'
import { useSettings } from '../../stores/settingsStore'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { Modal } from '../../ui/Modal'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { CropFrame } from './CropFrame'
import { ShapesOverlay } from './ShapesOverlay'
import { ZOOM_STEP, useZoom } from './useZoom'
import { measureText } from './renderShapes'

interface Edit { shapes: Shape[]; crop: Crop }
type Tool = 'move' | 'pen' | 'arrow' | 'ellipse' | 'rect' | 'dim' | 'text'
const TOOLS: Tool[] = ['move', 'pen', 'arrow', 'ellipse', 'rect', 'dim', 'text']
/** What each tool draws, shown on its button in the color picked. On a 60×36 face. */
const sample = (id: Exclude<Tool, 'move'>, color: string): Shape => {
  const w = 0.062
  switch (id) {
    case 'pen': return { kind: 'pen', pts: [0.16, 0.7, 0.24, 0.3, 0.36, 0.25, 0.42, 0.6, 0.52, 0.78, 0.62, 0.4, 0.72, 0.22, 0.84, 0.36], color, w }
    case 'text': return { kind: 'text', x: 0.22, y: 0.53, text: 'Aa', color, size: 0.46 }
    case 'dim': return { kind: 'dim', x1: 0.04, y1: 0.5, x2: 0.96, y2: 0.5, text: '51', color, w: 0.03, size: 0.25 }
    case 'arrow': return { kind: 'arrow', x1: 0.22, y1: 0.84, x2: 0.78, y2: 0.14, color, w: 0.075 }
    default: return { kind: id, x1: 0.2, y1: 0.14, x2: 0.8, y2: 0.86, color, w }
  }
}
const SIZE_KEYS = ['thin', 'medium', 'thick'] as const
/** How far from a mark a fingertip still picks it, in screen pixels. */
const TOUCH_TOL = 22

/** Magnifier shown while an end of a dimension is placed: the finger hides the exact spot. */
const LOUPE_PX = 96
const LOUPE_ZOOM = 3
/** Past this travel, in screen pixels, a finger is drawing: a second one no longer turns it into a pinch. */
const DRAWING_PX = 30
/** Corners of the screen left for the photo (the zoom has the fourth one) as [right, top, classes], in order of preference. */
const CORNERS = [[true, true, 'right-3 top-3'], [false, true, 'left-3 top-3'], [false, false, 'left-3 bottom-3']] as const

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
 * Small photo editor: freehand pen, arrows, circles, boxes, dimensions and text, in six colors and
 * three sizes, with undo and redo. A dimension is a line whose value is typed on release; its ends
 * can be moved one by one, with a magnifier. With Move, a mark is picked by tapping it, then dragged, recolored,
 * resized, edited (text) or deleted. The original pixels are never changed: the marks are saved as
 * shapes on top and burned into the photo only for the PDF. Two fingers (or the buttons, or the wheel) zoom in
 * to place a mark exactly. Crop always starts from the whole photo, so it can be widened or undone later.
 */
export function Annotator({ blob, width, height, shapes: initial, crop: initialCrop = WHOLE, open, onClose, onSave }: {
  /** The whole photo, also when it is cropped, and so its size. */
  blob: Blob
  width?: number
  height?: number
  /** Placed on the part of the photo that `crop` leaves. */
  shapes: Shape[]
  crop?: Crop
  open: boolean
  onClose: () => void
  /** May return a promise: the editor stays open, with a message, if it fails. */
  onSave: (edit: { shapes: Shape[]; crop?: Crop }) => void | Promise<void>
}) {
  const { t } = useTranslation()
  const readOnly = useSettings((s) => s.settings.presentationMode)
  const url = useBlobUrl(blob)
  const [size, setSize] = useImageSize(blob, width && height ? { width, height } : undefined)
  const [shapes, setShapes] = useState<Shape[]>(initial)
  const [crop, setCrop] = useState<Crop>(initialCrop)
  /** The crop being chosen, while that tool is open. */
  const [cropping, setCropping] = useState<Crop | null>(null)
  const [past, setPast] = useState<Edit[]>([])
  const [future, setFuture] = useState<Edit[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [editIx, setEditIx] = useState<number | null>(null)
  // `end`: only that end of a dimension moves. `idx` -1: the dimension still waiting for its value.
  const drag = useRef<{ start: { x: number; y: number }; idx: number; orig: Shape; before: Shape[]; moved: boolean; end?: 'start' | 'end' } | null>(null)
  const [tool, setTool] = useState<Tool>('pen')
  const [color, setColor] = useState<string>(SHAPE_COLORS[0])
  const [sizeIx, setSizeIx] = useState(1)
  const [draft, setDraft] = useState<Shape | null>(null)
  const [textAt, setTextAt] = useState<{ x: number; y: number } | null>(null)
  const [text, setText] = useState('')
  /** A dimension drawn and waiting for its value. Its ends can already be adjusted. */
  const [pending, setPending] = useState<Dim | null>(null)
  const [loupe, setLoupe] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [discard, setDiscard] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  /** What is seen, and inside it the photo, which is bigger than it when zoomed in. */
  const frame = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
    /** Where the drawing finger went down, and whether it went far enough to be surely drawing. */
  const travel = useRef({ x: 0, y: 0, far: false })
  const pointer = useRef<number | null>(null)
  const textInput = useRef<HTMLInputElement>(null)

  const full = size ?? { width: 4, height: 3 }
  const { width: W, height: H } = cropSize(crop, full.width, full.height)
  const zoom = useZoom(frame, size !== null && cropping === null, W / H)
  const { view, photo } = zoom
  const changed = pending !== null || !sameCrop(crop, initialCrop) || (cropping !== null && !sameCrop(cropping, crop)) || JSON.stringify(shapes) !== JSON.stringify(initial)
  /** Every change goes through here so it can be undone. */
  const commit = (next: Shape[]) => { setPast((p) => [...p, { shapes, crop }]); setFuture([]); setShapes(next) }
  const push = (s: Shape) => commit([...shapes, s])
  const patchSelected = (f: (s: Shape) => Shape) => { if (selected !== null && shapes[selected]) commit(shapes.map((s, i) => (i === selected ? f(s) : s))) }
  const w = SHAPE_WIDTHS[sizeIx]!
  const sel = selected !== null ? shapes[selected] : undefined
  /** The dimension whose ends show handles: the one being made, edited or picked. */
  const activeDim = pending ?? (sel?.kind === 'dim' ? sel : null)
  const focusText = () => setTimeout(() => textInput.current?.focus(), 0)
  const openEdit = (ix: number) => {
    const s = shapes[ix]
    if (s?.kind !== 'text' && s?.kind !== 'dim') return
    setSelected(ix)
    setEditIx(ix)
    setText(s.text)
    if (s.kind === 'text') setTextAt({ x: s.x, y: s.y })
    focusText()
  }

  const rel = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }
  }
  const down = (e: React.PointerEvent) => {
    if (e.button > 0) return
    // One finger draws. A second one zooms, unless the first is already well into a mark (a palm resting on the screen).
    if (pointer.current !== null && travel.current.far) return
    frame.current?.setPointerCapture?.(e.pointerId)
    if (zoom.press(e)) { if (pointer.current !== null) cancelPointer(); return }
    pointer.current = e.pointerId
    travel.current = { x: e.clientX, y: e.clientY, far: false }
    const r = box.current!.getBoundingClientRect()
    // Beside the photo there is nothing to draw on; close to its edge the mark starts at the edge.
    if (e.clientX < r.left - TOUCH_TOL || e.clientX > r.right + TOUCH_TOL || e.clientY < r.top - TOUCH_TOL || e.clientY > r.bottom + TOUCH_TOL) {
      pointer.current = null
      if (tool === 'move' && editIx === null && !pending) { setSelected(null); zoom.grab(e) }
      return
    }
    const p = rel(e)
    const tol = TOUCH_TOL * (W / r.width)
    if (activeDim) {
      const part = dimPart(activeDim, p.x * W, p.y * H, W, H, tol, measureText)
      if (part === 'start' || part === 'end') {
        drag.current = { start: p, idx: pending ? -1 : selected!, orig: activeDim, before: shapes, moved: false, end: part }
        const [x, y] = part === 'start' ? [activeDim.x1, activeDim.y1] : [activeDim.x2, activeDim.y2]
        setLoupe({ x, y, w: r.width, h: r.height })
        return
      }
      if (part === 'label' && !pending && editIx === null) {
        drag.current = { start: p, idx: selected!, orig: activeDim, before: shapes, moved: false }
        return
      }
    }
    // While a text is being edited the photo is still: save or cancel the text first, so the
    // edit can't land on another mark or be lost.
    if (editIx !== null) { pointer.current = null; return }
    if (tool === 'move') {
      if (pending) return // its value first
      const ix = hitShape(shapes, p.x * W, p.y * H, W, H, tol, measureText)
      setSelected(ix >= 0 ? ix : null)
      const picked = shapes[ix]
      if (picked) {
        // The color and size buttons show the picked mark's own.
        setColor(picked.color)
        const k: number = picked.kind === 'text'
          ? TEXT_SIZES.findIndex((v) => v === picked.size)
          : SHAPE_WIDTHS.findIndex((v) => v === picked.w)
        if (k >= 0) setSizeIx(k)
      }
      drag.current = ix >= 0 ? { start: p, idx: ix, orig: shapes[ix]!, before: shapes, moved: false } : null
      if (ix < 0) zoom.grab(e)
      return
    }
    if (tool === 'text') return
    setTextAt(null)
    if (tool === 'pen') setDraft({ kind: 'pen', pts: [p.x, p.y], color, w })
    else if (tool === 'dim') {
      setSelected(null)
      setDraft({ kind: 'dim', x1: p.x, y1: p.y, x2: p.x, y2: p.y, text: '', color, w, size: TEXT_SIZES[sizeIx] })
      setLoupe({ ...p, w: r.width, h: r.height })
    }
    else setDraft({ kind: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, w })
  }
  const move = (e: React.PointerEvent) => {
    if (zoom.follow(e) || e.pointerId !== pointer.current) return
    if (Math.hypot(e.clientX - travel.current.x, e.clientY - travel.current.y) > DRAWING_PX) travel.current.far = true
    const p = rel(e)
    const d = drag.current
    if (d) {
      const [dx, dy] = [p.x - d.start.x, p.y - d.start.y]
      if (!d.moved && Math.hypot(dx, dy) < 0.004) return
      d.moved = true
      if (d.end && d.orig.kind === 'dim') {
        const next = moveDimEnd(d.orig, d.end, dx, dy)
        setLoupe((l) => l && { ...l, x: d.end === 'start' ? next.x1 : next.x2, y: d.end === 'start' ? next.y1 : next.y2 })
        if (d.idx < 0) setPending(next)
        else setShapes(d.before.map((s, i) => (i === d.idx ? next : s)))
        return
      }
      setShapes(d.before.map((s, i) => (i === d.idx ? moveShape(d.orig, dx, dy) : s)))
      return
    }
    if (!draft) return
    if (draft.kind === 'pen') {
      const n = draft.pts.length
      // Skip points closer than ~0.4 % of the photo: smoother lines, smaller data.
      if (Math.hypot(p.x - draft.pts[n - 2]!, p.y - draft.pts[n - 1]!) < 0.004) return
      setDraft({ ...draft, pts: [...draft.pts, p.x, p.y] })
    } else if (draft.kind === 'dim' || draft.kind === 'arrow' || draft.kind === 'ellipse' || draft.kind === 'rect') {
      setDraft({ ...draft, x2: p.x, y2: p.y })
      if (draft.kind === 'dim') setLoupe((l) => l && { ...l, ...p })
    }
  }
  const up = (e: React.PointerEvent) => {
    zoom.release(e)
    if (e.pointerId !== pointer.current) return
    pointer.current = null
    const d = drag.current
    drag.current = null
    setLoupe(null)
    if (d) {
      if (d.moved && d.idx >= 0) { setPast((x) => [...x, { shapes: d.before, crop }]); setFuture([]) }
      // A tap on a dimension's value opens it to correct it.
      if (!d.moved && !d.end && d.orig.kind === 'dim') {
        const p = rel(e)
        const tol = TOUCH_TOL * (W / box.current!.getBoundingClientRect().width)
        if (dimPart(d.orig, p.x * W, p.y * H, W, H, tol, measureText) === 'label') openEdit(d.idx)
      }
      return
    }
    if (tool === 'move') return
    if (tool === 'text') {
      const p = rel(e)
      setTextAt(p)
      focusText()
      return
    }
    if (draft?.kind === 'dim') {
      if (shapeIsVisible(draft)) {
        // Drawn again before typing the value: the new line replaces the first one.
        setPending(draft)
        focusText()
      } else if (!pending) {
        // A tap picks a dimension already there, and opens its value if that is what was tapped.
        const [px, py] = [draft.x1 * W, draft.y1 * H]
        const tol = TOUCH_TOL * (W / box.current!.getBoundingClientRect().width)
        const ix = hitShape(shapes, px, py, W, H, tol, measureText)
        const hit = shapes[ix]
        if (hit?.kind === 'dim') {
          setColor(hit.color)
          const k = SHAPE_WIDTHS.findIndex((v) => v === hit.w)
          if (k >= 0) setSizeIx(k)
          if (dimPart(hit, px, py, W, H, tol, measureText) === 'label') openEdit(ix)
          else setSelected(ix)
        }
      }
    } else if (draft && shapeIsVisible(draft)) push(draft)
    setDraft(null)
  }
  const cancelPointer = () => {
    pointer.current = null
    setDraft(null)
    setLoupe(null)
    const d = drag.current
    drag.current = null
    if (!d?.moved) return
    if (d.idx < 0) setPending(d.orig as Dim)
    else setShapes(d.before)
  }
  /** The marks and crop once the part chosen is cut. */
  const withCrop = (): Edit => {
    if (!cropping || sameCrop(cropping, crop)) return { shapes, crop }
    return { shapes: shapesToCrop(shapes, crop, cropping, full.width, full.height), crop: cropping }
  }
  const applyCrop = () => {
    const next = withCrop()
    if (next.crop !== crop) { commit(next.shapes); setCrop(next.crop); zoom.reset() }
    setCropping(null)
  }
  const back = (to: Edit) => {
    if (!sameCrop(to.crop, crop)) zoom.reset()
    setShapes(to.shapes)
    setCrop(to.crop)
    setSelected(null)
  }
  /** The marks with what is typed in the box applied, or null when there is nothing to apply. */
  const withTyped = (): Shape[] | null => {
    const v = text.trim()
    if (!v) return null
    if (pending) return [...shapes, { ...pending, text: v }]
    // The edit goes to the mark it was opened on (editIx), whatever is picked now.
    if (editIx !== null) return shapes.map((s, i) => (i === editIx && (s.kind === 'text' || s.kind === 'dim') ? { ...s, text: v } : s))
    if (textAt) return [...shapes, { kind: 'text', x: textAt.x, y: textAt.y, text: v, color, size: TEXT_SIZES[sizeIx] }]
    return null
  }
  const closeText = () => { setText(''); setTextAt(null); setEditIx(null); setPending(null) }
  const addText = () => {
    const next = withTyped()
    if (next) commit(next)
    // The new dimension stays picked, so its ends can be fine-tuned right away.
    if (next && pending) setSelected(next.length - 1)
    closeText()
  }
  const editingText = editIx !== null
  const undo = () => {
    if (pending) { closeText(); return }
    if (!past.length || editingText) return
    setFuture([...future, { shapes, crop }])
    back(past[past.length - 1]!)
    setPast(past.slice(0, -1))
  }
  const redoOne = () => {
    if (!future.length || editingText || pending) return
    setPast([...past, { shapes, crop }])
    back(future[future.length - 1]!)
    setFuture(future.slice(0, -1))
  }
  const pickTool = (id: Tool) => {
    setTool(id)
    // Move adjusts the ends of a dimension still waiting for its value; any other tool keeps it only if it has one.
    if (pending) {
      if (id === 'move' || id === 'dim') return
      if (text.trim()) addText()
      else closeText()
    } else if (id !== 'text') closeText()
    if (id !== 'move' && !(id === 'dim' && sel?.kind === 'dim')) setSelected(null)
  }
  const startCrop = () => {
    // A mark being typed goes on the photo first, if it has something.
    if (withTyped()) addText()
    else closeText()
    setSelected(null)
    setCropping(crop)
  }
  const pickColor = (c: string) => {
    setColor(c)
    if (pending) setPending({ ...pending, color: c })
    else patchSelected((s) => ({ ...s, color: c }))
  }
  const pickSize = (i: number) => {
    setSizeIx(i)
    if (pending) setPending({ ...pending, w: SHAPE_WIDTHS[i], size: TEXT_SIZES[i] })
    else patchSelected((s) => (s.kind === 'text' ? { ...s, size: TEXT_SIZES[i] } : s.kind === 'dim' ? { ...s, w: SHAPE_WIDTHS[i], size: TEXT_SIZES[i] } : { ...s, w: SHAPE_WIDTHS[i] }))
  }
  const removeSelected = () => {
    if (selected === null || editingText) return
    commit(shapes.filter((_, i) => i !== selected))
    setSelected(null)
  }
  const save = async () => {
    // What is typed counts even without tapping Add first; a dimension with no value asks for it.
    if (pending && !text.trim()) { focusText(); return }
    setSaving(true)
    setSaveError(false)
    try {
      const { shapes: marks, crop: part } = withCrop()
      await onSave({ shapes: withTyped() ?? marks, crop: sameCrop(part) ? undefined : part })
    } catch (e) {
      console.error(e)
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }
  const close = () => (changed ? setDiscard(true) : onClose())

  const marker = textAt && editIx === null && { left: `${textAt.x * 100}%`, top: `${textAt.y * 100}%` }
  const selBox = sel && sel.kind !== 'dim' && shapeBounds(sel, W, H, measureText)
  const typed = text.trim()
  // The value shows on the line while it is typed.
  const shown: Shape[] = [
    ...(editIx !== null && typed ? withTyped()! : shapes),
    ...(pending && !draft ? [{ ...pending, text: typed }] : []),
    ...(draft ? [draft] : []),
  ]
  const forDim = pending !== null || (editIx !== null && shapes[editIx]?.kind === 'dim')
  const formOpen = textAt !== null || forDim
  const hint = cropping ? 'crop' : activeDim ? 'dimAdjust' : tool === 'text' || tool === 'move' || tool === 'dim' ? tool : 'draw'
  // The buttons of the picked mark go in the first corner that covers no end of a dimension.
  const corner = CORNERS.find(([right, top]) => !activeDim || ![[activeDim.x1, activeDim.y1], [activeDim.x2, activeDim.y2]]
    .map(([x, y]) => [photo.x + x! * photo.w, photo.y + y! * photo.h])
    .some(([x, y]) => (right ? x! > 0.45 : x! < 0.55) && (top ? y! < 0.22 : y! > 0.78))) ?? CORNERS[0]

  /** The more the photo is zoomed in, the less the magnifier has to add. */
  const magnify = Math.max(1.5, LOUPE_ZOOM / view.z)

  return (
    <Modal open={open} full title={t('photos.editor.title')} onClose={close}>
      {/* Always dark, like a light table: the photo is what shines. */}
      <div data-theme="dark" className="photo-bench flex h-full flex-col text-text">
        <header className="flex items-center gap-2 px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button type="button" className="key h-12 w-12" onClick={close} aria-label={t('common.cancel')} title={t('common.cancel')}><XIcon size={22} /></button>
          {!cropping && (
            <div className="mx-auto flex gap-1">
              <Quiet icon={UndoIcon} label={t('timer.undo')} onClick={undo} disabled={(!past.length && !pending) || editingText} />
              <Quiet icon={RedoIcon} label={t('photos.editor.redo')} onClick={redoOne} disabled={!future.length || editingText || pending !== null} />
              <Quiet icon={EraserIcon} label={t('photos.clear')} onClick={() => { commit([]); setSelected(null) }} disabled={!shapes.length || editingText || pending !== null} />
            </div>
          )}
          <button type="button" className="key key-go ml-auto h-12 gap-2 px-5 font-bold first:ml-0" disabled={saving || readOnly} onClick={() => void save()} data-testid="editor-save">
            <CheckIcon size={20} strokeWidth={3} />{saving ? t('common.working') : t('common.save')}
          </button>
        </header>

        {saveError && <p role="alert" className="mx-3 mb-3 rounded-lg bg-alert px-4 py-2.5 text-sm font-semibold text-on-ok">{t('photos.editor.saveError')}</p>}
        {/* At the top: a phone's keyboard covers the bottom of the screen. */}
        {formOpen && (
          <form className="mini-down flex gap-2 px-3 pb-3" onSubmit={(e) => { e.preventDefault(); addText() }}>
            <input ref={textInput} className="input !min-h-12 min-w-0 flex-1 text-lg font-semibold" value={text} maxLength={forDim ? DIM_TEXT_MAX : SHAPE_TEXT_MAX} enterKeyHint="done" inputMode="text"
              onChange={(e) => setText(e.target.value)} placeholder={t(forDim ? 'photos.editor.dimPlaceholder' : 'photos.editor.textPlaceholder')} aria-label={t(forDim ? 'photos.editor.dimPlaceholder' : 'photos.editor.textPlaceholder')} data-testid="editor-text" />
            <button type="submit" className="key key-lit h-12 px-4 font-bold" disabled={!typed}>{editIx !== null ? t('photos.editor.change') : t(pending ? 'photos.editor.addDim' : 'photos.editor.addText')}</button>
            <button type="button" className="key h-12 w-12 shrink-0" onClick={closeText} aria-label={t('photos.editor.noText')} title={t('photos.editor.noText')}><XIcon size={20} /></button>
          </form>
        )}

        <div className="relative min-h-0 flex-1 [container-type:size]">
          {cropping && url && size && (
            <CropFrame url={url} width={full.width} height={full.height} shapes={shapesToCrop(shapes, crop, WHOLE, full.width, full.height)} crop={cropping} onChange={setCropping} />
          )}
          {size && !cropping && (
            <div ref={frame} data-testid="editor-frame" className="absolute inset-0 touch-none select-none overflow-hidden" style={{ cursor: tool === 'text' ? 'text' : tool === 'move' ? 'move' : 'crosshair' }}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => { zoom.release(e); if (e.pointerId === pointer.current) cancelPointer() }}>
              <div ref={box} data-testid="editor-canvas" className="absolute shadow-2xl" style={{ left: `${photo.x * 100}%`, top: `${photo.y * 100}%`, width: `${photo.w * 100}%`, height: `${photo.h * 100}%` }}>
                <div className="absolute inset-0 overflow-hidden">
                  {url && <img src={url} alt="" className="absolute max-w-none" draggable={false}
                    style={{ width: `${100 / crop.w}%`, height: `${100 / crop.h}%`, left: `${(-crop.x / crop.w) * 100}%`, top: `${(-crop.y / crop.h) * 100}%` }}
                    onLoad={(e) => { const { naturalWidth: nw, naturalHeight: nh } = e.currentTarget; if (nw && nh && (nw !== full.width || nh !== full.height) && !(width && height)) setSize({ width: nw, height: nh }) }} />}
                </div>
                <ShapesOverlay shapes={shown} width={W} height={H} />
                {selBox && (
                  <span aria-hidden data-testid="editor-selection" className="pointer-events-none absolute rounded-md border-2 border-dashed border-white shadow-[0_0_0_1.5px_rgba(0,0,0,.55)]"
                    style={{ left: `${(selBox.x / W) * 100}%`, top: `${(selBox.y / H) * 100}%`, width: `${(selBox.w / W) * 100}%`, height: `${(selBox.h / H) * 100}%`, margin: -6, padding: 6, boxSizing: 'content-box' }} />
                )}
                {activeDim && !draft && ([[activeDim.x1, activeDim.y1], [activeDim.x2, activeDim.y2]] as const).map(([x, y], i) => (
                  // Hollow, so the tip of the arrow stays in sight.
                  <span key={i} aria-hidden data-testid="editor-dim-end" className="pointer-events-none absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(0,0,0,.6),inset_0_0_0_1px_rgba(0,0,0,.6)]"
                    style={{ left: `${x * 100}%`, top: `${y * 100}%` }} />
                ))}
                {marker && <span aria-hidden className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent/70 shadow" style={marker} />}
              </div>
              {loupe && url && (
                // In the corner away from the finger.
                <div aria-hidden data-testid="editor-loupe" className={`pointer-events-none absolute overflow-hidden rounded-full border-[3px] border-white bg-black shadow-[0_0_0_2px_rgba(0,0,0,.5),0_10px_24px_rgba(0,0,0,.5)] ${photo.x + loupe.x * photo.w > 0.5 ? 'left-3' : 'right-3'} ${photo.y + loupe.y * photo.h > 0.5 ? 'top-3' : 'bottom-3'}`}
                  style={{ width: LOUPE_PX, height: LOUPE_PX, boxSizing: 'content-box' }}>
                  <img src={url} alt="" draggable={false} className="absolute max-w-none"
                    style={{ width: (loupe.w * magnify) / crop.w, height: (loupe.h * magnify) / crop.h, left: LOUPE_PX / 2 - (crop.x / crop.w + loupe.x) * loupe.w * magnify, top: LOUPE_PX / 2 - (crop.y / crop.h + loupe.y) * loupe.h * magnify }} />
                  <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(0,0,0,.45)]" />
                  <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white shadow-[0_0_0_1px_rgba(0,0,0,.45)]" />
                </div>
              )}
              {sel && !editingText && !loupe && !draft && !pending && (
                // Actions for the picked mark, over a corner of the photo: the toolbars do not move.
                <div className={`absolute flex gap-2 ${corner[2]}`} onPointerDown={(e) => e.stopPropagation()}>
                  {(sel.kind === 'text' || sel.kind === 'dim') && (
                    <button type="button" className="key h-12 w-12" onClick={() => openEdit(selected!)} aria-label={t(sel.kind === 'dim' ? 'photos.editor.editDim' : 'photos.editor.editText')} title={t(sel.kind === 'dim' ? 'photos.editor.editDim' : 'photos.editor.editText')}><PencilIcon size={20} /></button>
                  )}
                  <button type="button" className="key h-12 w-12 !text-alert" onClick={removeSelected} aria-label={t('photos.editor.deleteMark')} title={t('photos.editor.deleteMark')}><TrashIcon size={20} /></button>
                </div>
              )}
              {!loupe && !draft && (
                <div className="absolute bottom-3 right-3 flex items-center rounded-full bg-[#041214]/80 text-white shadow-lg ring-1 ring-white/15 backdrop-blur" role="group" aria-label={t('photos.editor.zoom')} onPointerDown={(e) => e.stopPropagation()}>
                  {view.z > 1 && (<>
                    <button type="button" className="grid h-11 w-11 place-items-center rounded-full active:bg-white/15" onClick={() => zoom.by(1 / ZOOM_STEP)} aria-label={t('photos.editor.zoomOut')} title={t('photos.editor.zoomOut')}><ZoomOutIcon size={20} /></button>
                    <button type="button" className="h-11 min-w-12 text-center text-sm font-bold tabular-nums" onClick={zoom.reset} aria-label={t('photos.editor.zoomReset', { n: Math.round(view.z * 100) })} title={t('photos.editor.whole')} data-testid="editor-zoom">{Math.round(view.z * 100)}%</button>
                  </>)}
                  <button type="button" className="grid h-11 w-11 place-items-center rounded-full active:bg-white/15 disabled:opacity-40" disabled={view.z >= zoom.max} onClick={() => zoom.by(ZOOM_STEP)} aria-label={t('photos.editor.zoomIn')} title={t('photos.editor.zoomIn')}><ZoomInIcon size={20} /></button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bench-dock mini-in px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <p className="mx-auto mb-3 max-w-xl text-center text-sm text-muted [@media(max-height:700px)]:hidden">{t(`photos.editor.hint.${hint}`)}</p>
          {cropping ? (
            <div className="mx-auto grid max-w-xl grid-cols-3 gap-2.5">
              <button type="button" className="key h-14 px-1 text-sm font-semibold leading-tight" onClick={() => setCropping(null)}>{t('photos.editor.noCrop')}</button>
              <button type="button" className="key h-14 px-1 text-sm font-semibold leading-tight" disabled={sameCrop(cropping)} onClick={() => setCropping(WHOLE)}>{t('photos.editor.whole')}</button>
              <button type="button" className="key key-lit h-14 gap-2 px-1 font-bold" disabled={sameCrop(cropping, crop)} onClick={applyCrop} data-testid="editor-crop"><CropIcon size={20} />{t('photos.editor.crop')}</button>
            </div>
          ) : (<>
            <div className="mx-auto mb-3 flex max-w-xl items-center gap-3 min-[400px]:gap-4">
              <div className="flex flex-1 justify-between" role="group" aria-label={t('photos.color')}>
                {SHAPE_COLORS.map((c) => (
                  <button key={c} type="button" aria-label={t(`photos.colors.${c.slice(1)}`)} aria-pressed={color === c} onClick={() => pickColor(c)} className="paint grid h-11 w-9 place-items-center" style={{ '--paint': c } as CSSProperties}>
                    <span aria-hidden />
                  </button>
                ))}
              </div>
              {/* A wedge like the stroke it gives: thin at the left, thick at the right. */}
              <div className="wedge relative flex h-11 w-24 shrink-0 min-[400px]:w-28" role="group" aria-label={t('photos.editor.size')} style={{ '--paint': color, '--at': sizeIx } as CSSProperties}>
                <svg aria-hidden viewBox="0 0 112 44" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><path d="M14,21 L98,12 A10,10 0 0 1 98,32 L14,23 A1,1 0 0 1 14,21 Z" /></svg>
                <span aria-hidden className="wedge-thumb" />
                {SIZE_KEYS.map((k, i) => <button key={k} type="button" className="relative flex-1 rounded-lg" aria-label={t(`photos.editor.${k}`)} title={t(`photos.editor.${k}`)} aria-pressed={sizeIx === i} onClick={() => pickSize(i)} />)}
              </div>
            </div>
            <div className="mx-auto grid max-w-3xl grid-cols-4 gap-2.5 sm:grid-cols-8" role="group" aria-label={t('photos.editor.tools')}>
              {TOOLS.map((id) => (
                <button key={id} type="button" aria-pressed={tool === id} onClick={() => pickTool(id)} className="key h-16 flex-col gap-0.5 text-[0.8125rem] font-semibold [@media(max-height:700px)]:h-14">
                  <span aria-hidden className="relative grid h-9 w-[3.75rem] place-items-center [@media(max-height:700px)]:-my-0.5">
                    {id === 'move' ? <MoveIcon size={25} strokeWidth={2.4} /> : <ShapesOverlay shapes={[sample(id, color)]} width={60} height={36} />}
                  </span>
                  {t(`photos.tool.${id}`)}
                </button>
              ))}
              <button type="button" onClick={startCrop} className="key h-16 flex-col gap-0.5 text-[0.8125rem] font-semibold [@media(max-height:700px)]:h-14">
                <span aria-hidden className="grid h-9 place-items-center [@media(max-height:700px)]:-my-0.5"><CropIcon size={25} strokeWidth={2.4} /></span>
                {t('photos.editor.crop')}
              </button>
            </div>
          </>)}
        </div>
      </div>
      <ConfirmDialog open={discard} danger title={t('photos.editor.discardTitle')} message={t('photos.editor.discardMessage')} confirmLabel={t('photos.editor.discard')}
        onCancel={() => setDiscard(false)} onConfirm={() => { setDiscard(false); onClose() }} />
    </Modal>
  )
}

/** Undo, redo and clear: at hand, but without the weight of the tools. */
function Quiet({ icon: Icon, label, onClick, disabled }: { icon: typeof UndoIcon; label: string; onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label}
      className="grid h-12 w-12 place-items-center rounded-full transition active:scale-90 active:bg-white/10 disabled:opacity-30 motion-reduce:transform-none"><Icon size={23} /></button>
  )
}
