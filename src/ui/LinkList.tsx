import type { ComponentType, ReactNode, SVGProps } from 'react'
import { Link } from 'react-router'
import { NextChevronIcon } from './icons'

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>

/** A short list of places to go, one row each (the "More" page and Settings). */
export function LinkList({ label, children }: { label: string; children: ReactNode }) {
  return <ul aria-label={label} className="cascade divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface-2 shadow-panel">{children}</ul>
}

/** The whole row opens it. `warn`: what is missing there, in yellow. */
export function LinkRow({ to, icon: Icon, title, help, warn }: { to: string; icon: Icon; title: string; help?: string; warn?: string }) {
  return (
    <li>
      <Link to={to} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-3 focus-visible:-outline-offset-2">
        <Icon size={22} className="shrink-0 text-muted" />
        <span className="min-w-0 flex-1">
          <b className="block font-semibold">{title}</b>
          {help && <span className="block text-sm text-muted">{help}</span>}
          {warn && <span className="block text-sm font-medium text-warn">{warn}</span>}
        </span>
        <NextChevronIcon size={20} className="shrink-0 text-muted" />
      </Link>
    </li>
  )
}
