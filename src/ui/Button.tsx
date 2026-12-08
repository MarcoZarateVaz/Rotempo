import type { ButtonHTMLAttributes, ComponentType, SVGProps } from 'react'
import { useSettings } from '../stores/settingsStore'

type Variant = 'primary' | 'secondary' | 'ghost' | 'go' | 'danger'
interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  /** Work-view size: at least 56 px tall for gloved hands. */
  big?: boolean
  /** Changes data: disabled in read-only presentation mode. */
  mutates?: boolean
  /** Leading icon (decorative). */
  icon?: ComponentType<SVGProps<SVGSVGElement> & { size?: number }>
}

/** Shared look for anything button-like (also used by links styled as buttons). */
export const buttonVariants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent font-semibold border border-transparent hover:brightness-[1.06]',
  go: 'bg-ok text-on-ok font-semibold border border-transparent hover:brightness-[1.08]',
  danger: 'bg-alert text-white font-semibold border border-transparent hover:brightness-[1.08]',
  secondary: 'bg-surface-2 text-text font-medium border border-border shadow-panel hover:border-border-strong hover:bg-surface-3',
  ghost: 'text-text font-medium border border-transparent hover:bg-surface-3',
}

export const buttonBase =
  'inline-flex select-none items-center justify-center gap-2 rounded-lg px-4 transition duration-150 ' +
  'hover:-translate-y-px active:translate-y-px active:scale-[0.985] motion-reduce:transform-none ' +
  'disabled:pointer-events-none disabled:opacity-45'

// Big buttons stack icon over label on phones so two fit side by side without wrapping mid-label.
export const buttonSize = (big?: boolean) =>
  big ? 'min-h-14 text-lg max-sm:min-h-16 max-sm:flex-col max-sm:gap-1 max-sm:px-2 max-sm:text-[0.9375rem] max-sm:leading-tight' : 'min-h-11 text-sm'

export function Button({ variant = 'secondary', big, mutates, icon: Icon, className = '', disabled, children, ...rest }: Props) {
  const readOnly = useSettings((s) => s.settings.presentationMode)
  return (
    <button
      type="button"
      className={`${buttonBase} ${buttonSize(big)} ${buttonVariants[variant]} ${className}`}
      disabled={disabled || (mutates && readOnly)}
      {...rest}
    >
      {Icon && <Icon size={big ? 22 : 18} aria-hidden className="shrink-0" />}
      {children}
    </button>
  )
}
