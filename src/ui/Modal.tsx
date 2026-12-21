import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  title: string
  onClose?: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
  /** On phones, rise from the bottom edge (closer to the thumb). */
  sheet?: boolean
}

/** Accessible dialog built on <dialog> (focus trap and Esc handled by the browser). */
export function Modal({ open, title, onClose, children, footer, wide, sheet }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose?.()
      }}
      aria-label={title}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? 'max-w-3xl' : 'max-w-md'} ${sheet ? 'max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)]' : ''} rounded-2xl border border-border bg-surface-2 p-0 text-text shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-[2px]`}
    >
      {open && (
        <div className="flex max-h-[85vh] flex-col">
          <h2 className="border-b border-border px-5 py-3.5 text-lg font-semibold tracking-tight">{title}</h2>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-border bg-surface/60 px-5 py-3">{footer}</div>}
        </div>
      )}
    </dialog>
  )
}
