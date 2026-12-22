import { useState, type ReactNode } from 'react'
import { NextChevronIcon } from './icons'

const KEY = 'rotempo.open.'

/** Whether a section was left open on this device. */
export function storedOpen(id: string, fallback = false): boolean {
  try {
    const v = localStorage.getItem(KEY + id)
    return v === null ? fallback : v === '1'
  } catch { return fallback }
}

/**
 * A card that opens and closes like Change history. The choice is remembered on this device,
 * so a section stays the way the lead left it on every job.
 */
export function Collapsible({ id, title, summary, actions, defaultOpen = false, className = 'card', onToggle, children }: {
  id: string
  title: ReactNode
  /** Short line shown next to the title while the section is closed. */
  summary?: ReactNode
  /** Buttons kept in the header: they work without opening the section. */
  actions?: ReactNode
  defaultOpen?: boolean
  /** A card of its own unless it goes inside another one. */
  className?: string
  onToggle?: (open: boolean) => void
  children: ReactNode
}) {
  const [open, setOpen] = useState(() => storedOpen(id, defaultOpen))
  return (
    <section className={className}>
      <details open={open} onToggle={(e) => {
        const now = (e.currentTarget as HTMLDetailsElement).open
        if (now === open) return
        setOpen(now)
        try { localStorage.setItem(KEY + id, now ? '1' : '0') } catch { /* private mode: just not remembered */ }
        onToggle?.(now)
      }}>
        <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 [&::-webkit-details-marker]:hidden">
          <NextChevronIcon size={18} aria-hidden className={`shrink-0 text-muted transition-transform ${open ? 'rotate-90' : ''}`} />
          <h2 className="font-semibold">{title}</h2>
          {summary && !open && <span className="text-sm text-muted">{summary}</span>}
          {actions && (
            // A click on a header button must not open or close the section.
            <span className="ml-auto flex gap-2" onClick={(e) => e.preventDefault()}>{actions}</span>
          )}
        </summary>
        <div className="mt-2">{children}</div>
      </details>
    </section>
  )
}
