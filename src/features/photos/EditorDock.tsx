import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CropIcon, DimensionIcon, MoveIcon, PencilIcon, ShapesIcon, TextIcon } from '../../ui/icons'
import { SlidingMark } from '../../ui/Moving'
import { calm } from '../../ui/motion'
import { SHAPE_COLORS, type DimStyle, type PenTip } from '../../domain/photos'

export type Tool = 'move' | 'pen' | 'arrow' | 'ellipse' | 'rect' | 'dim' | 'text'
const FIGURES = ['arrow', 'ellipse', 'rect'] as const
type Figure = (typeof FIGURES)[number]
const MENU = [
  { id: 'pen', icon: PencilIcon }, { id: 'shapes', icon: ShapesIcon }, { id: 'text', icon: TextIcon },
  { id: 'dim', icon: DimensionIcon }, { id: 'move', icon: MoveIcon }, { id: 'crop', icon: CropIcon },
] as const
type Entry = (typeof MENU)[number]['id']
const TIPS: (PenTip | undefined)[] = [undefined, 'marker', 'glow']
const STYLES: (DimStyle | undefined)[] = ['bars', 'guides', undefined, 'dots']

const isFigure = (t: Tool): t is Figure => (FIGURES as readonly Tool[]).includes(t)
const entryOf = (t: Tool): Entry => (isFigure(t) ? 'shapes' : t)
/** The drawing on each button, on a 48×30 face: fine white lines, as on a blueprint, whatever the color picked. */
const DRAWINGS: Record<Figure | DimStyle | 'arrows', ReactNode> = {
  arrow: <path d="M12,26 L36,4 M27.5,4.6 L36,4 L34.7,12.4" />,
  ellipse: <ellipse cx="24" cy="15" rx="15" ry="11" />,
  rect: <rect x="9" y="4.5" width="30" height="21" rx="1" />,
  bars: <path d="M5,6 V24 M43,6 V24 M5,15 H43" />,
  guides: <path d="M5,5 V26 M43,5 V26 M5,9 H43" />,
  arrows: <path d="M5,15 H43 M11,11.5 L5,15 L11,18.5 M37,11.5 L43,15 L37,18.5" />,
  dots: <><path d="M6,15 H42" /><circle cx="6" cy="15" r="2.4" fill="currentColor" /><circle cx="42" cy="15" r="2.4" fill="currentColor" /></>,
}
const Drawing = ({ id }: { id: keyof typeof DRAWINGS }) => (
  <svg aria-hidden viewBox="0 0 48 30" className="h-[1.875rem] w-12 text-white" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">{DRAWINGS[id]}</svg>
)

/**
 * The bottom of the photo editor, like the editor of a phone: a menu that slides sideways and, above it, a tray with what
 * the chosen tool offers (the pens, the figures or how it is used). The drop of paint at the right unfolds the colors and
 * the thickness in the same tray, so nothing covers the photo.
 */
export function EditorDock({ tool, tip, dim, dimStyle, color, thickness, hint, paint, onPaint, onTool, onTip, onDimStyle, onColor, onThickness, onThicknessEnd, onCrop }: {
  tool: Tool
  tip?: PenTip
  /** A dimension is being made or is picked: its styles are offered. */
  dim: boolean
  dimStyle?: DimStyle
  color: string
  /** From 1 to 100 %. */
  thickness: number
  /** How the tool is used, for those with nothing to choose. */
  hint: string
  /** The colors are unfolded. */
  paint: boolean
  onPaint: (open: boolean) => void
  onTool: (t: Tool) => void
  onTip: (t?: PenTip) => void
  onDimStyle: (s?: DimStyle) => void
  onColor: (c: string) => void
  onThickness: (pct: number) => void
  /** It was let go of. */
  onThicknessEnd: () => void
  onCrop: () => void
}) {
  const { t } = useTranslation()
  const strip = useRef<HTMLDivElement>(null)
  const entry = entryOf(tool)
  const at = MENU.findIndex((m) => m.id === entry)
  /** `side`: where the tray comes in from, that of the menu it was asked from. `figure`: the one to go back to in Shapes. */
  const [was, setWas] = useState<{ at: number; tool: Tool; side: string; figure: Figure }>({ at, tool, side: '', figure: isFigure(tool) ? tool : 'arrow' })
  if (was.tool !== tool) setWas({ at, tool, side: at === was.at ? was.side : at > was.at ? 'slide-next' : 'slide-prev', figure: isFigure(tool) ? tool : was.figure })

  // The chosen entry goes to the middle, which brings the hidden ones into sight.
  useEffect(() => {
    const el = strip.current, on = el?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (el && on) el.scrollTo?.({ left: on.offsetLeft + on.offsetWidth / 2 - el.clientWidth / 2, behavior: calm() ? 'auto' : 'smooth' })
  }, [entry])

  const open = (id: Entry) => {
    onPaint(false)
    if (id === 'crop') onCrop()
    else onTool(id === 'shapes' ? was.figure : id)
  }

  let tray: ReactNode
  if (paint) {
    tray = (
      <div key="paint" className="flex flex-col justify-between">
        <div className="flex justify-between" role="group" aria-label={t('photos.color')}>
          {SHAPE_COLORS.map((c, i) => (
            <button key={c} type="button" aria-label={t(`photos.colors.${c.slice(1)}`)} aria-pressed={color === c} onClick={() => onColor(c)}
              className="paint unfold grid h-11 w-10 place-items-center" style={{ '--paint': c, '--i': SHAPE_COLORS.length - 1 - i } as CSSProperties}><span aria-hidden /></button>
          ))}
        </div>
        {/* A wedge like the stroke it gives: thin at the left, thick at the right. */}
        <div className="unfold flex h-11 items-center gap-2" style={{ '--i': 3 } as CSSProperties}>
          <div className="wedge relative h-full flex-1" style={{ '--paint': color, '--at': thickness / 100 } as CSSProperties}>
            <svg aria-hidden viewBox="0 0 300 44" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><path d="M12,21 L284,12 A10,10 0 0 1 284,32 L12,23 A1,1 0 0 1 12,21 Z" /></svg>
            <input type="range" min={1} max={100} value={thickness} aria-label={t('photos.editor.size')} aria-valuetext={`${thickness} %`}
              onChange={(e) => onThickness(Number(e.target.value))} onPointerDown={onThicknessEnd} onPointerUp={onThicknessEnd} onKeyUp={onThicknessEnd} onBlur={onThicknessEnd} />
            <span aria-hidden className="wedge-thumb" />
          </div>
          <span aria-hidden className="w-12 shrink-0 text-right text-[0.9375rem] font-bold tabular-nums" data-testid="editor-thickness">{thickness}%</span>
        </div>
      </div>
    )
  } else if (tool === 'pen') {
    tray = (
      <div key="pen" className="flex justify-around" role="group" aria-label={t('photos.editor.pens')}>
        {TIPS.map((id, i) => (
          <button key={i} type="button" aria-pressed={tip === id} onClick={() => (tip === id ? onPaint(true) : onTip(id))} className="pen flex w-[5.5rem] flex-col items-center" style={{ '--paint': color, '--i': i } as CSSProperties}>
            <span aria-hidden className="block h-[4.25rem] w-full overflow-hidden"><Pen tip={id} /></span>
            <span className="text-[0.8125rem] font-semibold leading-5">{t(`photos.tip.${id ?? 'pencil'}`)}</span>
          </button>
        ))}
      </div>
    )
  } else if (isFigure(tool)) {
    tray = (
      <div key="shapes" className="grid grid-cols-3 items-center gap-2.5" role="group" aria-label={t('photos.tool.shapes')}>
        {FIGURES.map((id, i) => (
          <button key={id} type="button" aria-pressed={tool === id} onClick={() => (tool === id ? onPaint(true) : onTool(id))} className="key unfold h-[4.75rem] flex-col gap-1.5 text-[0.8125rem] font-semibold" style={{ '--i': i } as CSSProperties}>
            <Drawing id={id} />
            {t(`photos.tool.${id}`)}
          </button>
        ))}
      </div>
    )
  } else if (dim) {
    tray = (
      <div key="dim" className="grid grid-cols-4 items-center gap-2" role="group" aria-label={t('photos.editor.dimStyles')}>
        {STYLES.map((id, i) => (
          <button key={i} type="button" aria-pressed={dimStyle === id} onClick={() => (dimStyle === id ? onPaint(true) : onDimStyle(id))} className="key unfold h-[4.75rem] min-w-0 flex-col gap-1.5 text-[0.8125rem] font-semibold" style={{ '--i': i } as CSSProperties}>
            <Drawing id={id ?? 'arrows'} />
            {t(`photos.dimStyle.${id ?? 'arrows'}`)}
          </button>
        ))}
      </div>
    )
  } else {
    tray = <p key={tool} className="grid place-items-center text-balance px-2 text-center text-[0.9375rem] font-medium leading-snug">{hint}</p>
  }

  return (<>
    <div className="mx-auto flex h-[5.75rem] max-w-xl items-center gap-3 px-4">
      {/* Clipped only sideways, for the tray that slides; the glow of a button may go past the top. */}
      <div className="h-full min-w-0 flex-1 [clip-path:inset(-12px_-4px_-12px_-16px)]">
        <div key={paint ? 'paint' : dim ? 'dim' : entry} className={`grid h-full ${paint ? '' : was.side}`}>{tray}</div>
      </div>
      <button type="button" className="paint-drop shrink-0" aria-expanded={paint} aria-label={t('photos.editor.paint')} title={t('photos.editor.paint')} onClick={() => onPaint(!paint)} data-testid="editor-paint"
        style={{ '--paint': color, '--at': thickness / 100 } as CSSProperties}><span aria-hidden /></button>
    </div>
    <div ref={strip} className="bench-strip relative mt-3 overflow-x-auto" role="group" aria-label={t('photos.editor.tools')}>
      <div className="slide-next relative mx-auto flex w-max gap-1 px-4">
        <SlidingMark id="photo-tools" className="rounded-2xl bg-white/12 ring-1 ring-inset ring-white/15" />
        {/* Five and a half fit on a phone: the one cut in half says that the menu slides. */}
        {MENU.map(({ id, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={entry === id} onClick={() => open(id)} className="strip-item relative flex h-14 min-w-[16.4vw] flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[0.8125rem] font-semibold sm:min-w-24">
            <Icon size={22} strokeWidth={2.2} />{t(id === 'crop' ? 'photos.editor.crop' : id === 'pen' ? 'photos.tool.draw' : `photos.tool.${id}`)}
          </button>
        ))}
      </div>
    </div>
  </>)
}

/** A pen standing in the tray, tip up, loaded with the color picked. Light comes from the left. */
function Pen({ tip }: { tip?: PenTip }) {
  const ink = { fill: 'var(--paint)' }
  return (
    <svg viewBox="0 0 48 96" className="pen-body mx-auto block h-24 w-12">
      {tip === undefined && (<>
        <path d="M24,3 L35,34 H13 Z" fill="#e9c999" /><path d="M24,3 L28,34 H35 Z" fill="#b98f5c" />
        <path d="M24,3 L28.4,15.5 Q24,18.5 19.6,15.5 Z" style={ink} />
        <path d="M13,33 Q16.5,28 20,33 Q24,28 28,33 Q31.5,28 35,33 V96 H13 Z" style={ink} />
        <path d="M13,33 Q16.5,28 20,33 V96 H13 Z" fill="#fff" opacity=".38" /><path d="M28,33 Q31.5,28 35,33 V96 H28 Z" opacity=".32" />
      </>)}
      {tip === 'marker' && (<>
        <path d="M19,14 Q19,3 24,3 Q29,3 29,14 V20 H19 Z" style={ink} /><path d="M25.5,3.4 Q29,5 29,14 V20 H25.5 Z" opacity=".25" />
        <path d="M15,30 L18,19 H30 L33,30 Z" fill="#39464a" /><path d="M27,19 H30 L33,30 H28 Z" opacity=".4" />
        <path d="M10,34 Q10,29 15,29 H33 Q38,29 38,34 V96 H10 Z" fill="#e8eef0" />
        <path d="M10,44 H38 V56 H10 Z" style={ink} />
        <path d="M13,31 H17 V96 H13 Z" fill="#fff" opacity=".75" /><path d="M29,29 H33 Q38,29 38,34 V96 H29 Z" opacity=".22" />
      </>)}
      {tip === 'glow' && (<>
        <path d="M17,11 L31,3 V22 H17 Z" style={ink} /><path d="M27,5.3 L31,3 V22 H27 Z" opacity=".22" />
        <path d="M12,33 L16,21 H32 L36,33 Z" fill="#26343a" /><path d="M29,21 H32 L36,33 H31 Z" opacity=".4" />
        <path d="M6,38 Q6,32 12,32 H36 Q42,32 42,38 V96 H6 Z" style={ink} />
        <path d="M6,50 H42 V96 H6 Z" fill="#26343a" opacity=".82" />
        <path d="M10,34 H15 V96 H10 Z" fill="#fff" opacity=".42" /><path d="M32,32 H36 Q42,32 42,38 V96 H32 Z" opacity=".24" />
      </>)}
    </svg>
  )
}
