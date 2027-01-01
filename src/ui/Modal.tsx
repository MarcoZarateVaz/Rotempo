import { memo, useEffect, useRef, useState, type ReactNode } from 'react'
import { useCovered } from './lockLayer'
import { calm } from './motion'

interface Props {
  open: boolean
  title: string
  onClose?: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
  /** On phones, rise from the bottom edge (closer to the thumb). */
  sheet?: boolean
  /** Near the top edge, still in sight above a phone's keyboard while a list under it gets shorter. */
  top?: boolean
  /** The whole screen, with nothing around the content: the title is only read aloud. */
  full?: boolean
}

/** While its window leaves, it stays as it was last seen. */
const Kept = memo(function Kept({ children }: { open: boolean; children: ReactNode }) { return children }, (_, next) => !next.open)
/** A bit longer than the way out in index.css (.modal, 0.16s), so a slow phone never fades an empty window. */
const LEAVE_MS = 260

/**
 * Accessible dialog built on <dialog> (focus trap and Esc handled by the browser).
 * An open <dialog> sits above everything and blocks the rest of the page, the lock screen included:
 * while the app is locked it is put away, and it comes back with what was typed after the PIN.
 */
export function Modal({ open, title, onClose, children, footer, wide, sheet, top, full }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const covered = useCovered()
  const shown = open && !covered
  // Closed at once for the page; what it held stays only while it fades. Opened again, it starts afresh (`n`).
  const [was, setWas] = useState({ open, n: 0, leaving: false })
  if (was.open !== open) setWas({ open, n: open ? was.n + 1 : was.n, leaving: !open && !covered && !full && !calm() })
  useEffect(() => {
    if (!was.leaving) return
    const timer = setTimeout(() => setWas((w) => ({ ...w, leaving: false })), LEAVE_MS)
    return () => clearTimeout(timer)
  }, [was.leaving])
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (shown && !d.open) d.showModal()
    if (!shown && d.open) d.close()
  }, [shown])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose?.()
      }}
      aria-label={title}
      // Closed but still fading, it is only a picture: nobody can reach it or hear it.
      inert={!shown}
      aria-hidden={!shown || undefined}
      className={full ? 'modal modal-now m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-transparent p-0 text-text' : `modal ${covered ? 'modal-now' : ''} ${sheet ? 'modal-sheet' : ''} m-auto ${top ? 'mt-4' : ''} w-[calc(100%-2rem)] ${wide ? 'max-w-3xl' : 'max-w-md'} ${sheet ? 'max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)]' : ''} rounded-2xl border border-border bg-surface-2 p-0 text-text shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-[2px]`}
    >
      {open && full && children}
      {(open || was.leaving) && !full && (
        <Kept key={was.n} open={open}>
          <div className="flex max-h-[85vh] flex-col">
            <h2 className="border-b border-border px-5 py-3.5 text-lg font-semibold tracking-tight">{title}</h2>
            <div className="overflow-y-auto px-5 py-4">{children}</div>
            {footer && <div className="flex flex-wrap justify-end gap-2 max-sm:[&>*]:grow max-sm:[&>*]:px-3 max-sm:[&>*:not(.w-full)]:basis-[calc(50%-0.25rem)] border-t border-border bg-surface/60 px-5 py-3">{footer}</div>}
          </div>
        </Kept>
      )}
    </dialog>
  )
}
