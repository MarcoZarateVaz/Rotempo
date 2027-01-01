import type { MouseEventHandler, ReactNode } from 'react'
import { Link } from 'react-router'
import { BackIcon } from './icons'

/** The way back at the top of a page: the same on every page that has one. */
export function BackLink({ to, onClick, children }: { to: string; onClick?: MouseEventHandler; children: ReactNode }) {
  return (
    <Link to={to} onClick={onClick} className="group -ml-1 inline-flex min-h-11 items-center gap-2 px-1 text-muted transition-colors hover:text-text">
      <BackIcon size={20} aria-hidden className="shrink-0 transition-transform group-hover:-translate-x-0.5 motion-reduce:transform-none" />{children}
    </Link>
  )
}
