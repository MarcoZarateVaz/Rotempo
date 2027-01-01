import { useState, type ComponentType, type ReactNode, type SVGProps } from 'react'
import { NextChevronIcon } from './icons'

const KEY = 'rotempo.open.'

/** Whether a section was left open on this device. */
export function storedOpen(id: string, fallback = false): boolean {
  try {
    const v = localStorage.getItem(KEY + id)
    return v === null ? fallback : v === '1'
  } catch { return fallback }
}

/** Leaves a section open for when it shows up. */
export function rememberOpen(id: string) {
  try { localStorage.setItem(KEY + id, '1') } catch { /* private mode: just not remembered */ }
}

/**
 * A card that opens and closes like Change history. The choice is remembered on this device,
 * so a section stays the way the lead left it on every job.
 * With an `icon` it is a row of a <SectionList> (1.50): icon, name, how it stands at the right, and the arrow.
 */
export function Collapsible({ id, title, icon: Icon, summary, warn, actions, defaultOpen = false, className = Icon ? '' : 'card', onToggle, children }: {
  id: string
  title: ReactNode
  icon?: ComponentType<SVGProps<SVGSVGElement> & { size?: number }>
  /** Short line shown next to the title while the section is closed. */
  summary?: ReactNode
  /** Something is missing here: the short line goes in yellow. */
  warn?: boolean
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
        {Icon ? (
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2 transition-colors hover:bg-surface-3 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
            <Icon size={20} aria-hidden className="shrink-0 text-muted" />
            <h2 className="min-w-0 font-semibold">{title}</h2>
            <span className={`ml-auto max-w-[50%] shrink-0 text-right text-sm ${warn ? 'font-medium text-warn' : 'text-muted'}`}>{summary}</span>
            <NextChevronIcon size={18} aria-hidden className={`shrink-0 text-muted transition-transform ${open ? 'rotate-90' : ''}`} />
          </summary>
        ) : (
        <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 [&::-webkit-details-marker]:hidden">
          <NextChevronIcon size={18} aria-hidden className={`shrink-0 text-muted transition-transform ${open ? 'rotate-90' : ''}`} />
          <h2 className="font-semibold">{title}</h2>
          {summary && !open && <span className="text-sm text-muted">{summary}</span>}
          {actions && (
            // A click on a header button must not open or close the section.
            <span className="ml-auto flex gap-2" onClick={(e) => e.preventDefault()}>{actions}</span>
          )}
        </summary>
        )}
        <div className={Icon ? 'px-4 pb-4 pt-1' : 'mt-2'}>{children}</div>
      </details>
    </section>
  )
}

/** The sections of a page as one list, one row each. */
export function SectionList({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface-2 shadow-panel">{children}</div>
}
