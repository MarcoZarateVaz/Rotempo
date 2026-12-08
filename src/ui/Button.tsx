import type { ButtonHTMLAttributes } from 'react'
import { useSettings } from '../stores/settingsStore'

type Variant = 'primary' | 'secondary' | 'ghost'
interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  /** Work-view size: at least 56 px tall for gloved hands. */
  big?: boolean
  /** Changes data: disabled in read-only presentation mode. */
  mutates?: boolean
}

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent font-semibold hover:brightness-95',
  secondary: 'bg-surface-2 text-text border border-border hover:border-steel',
  ghost: 'text-text hover:bg-surface-2',
}

export function Button({ variant = 'secondary', big, mutates, className = '', disabled, ...rest }: Props) {
  const readOnly = useSettings((s) => s.settings.presentationMode)
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 transition disabled:opacity-50 ${
        big ? 'min-h-14 text-lg' : 'min-h-11 text-sm'
      } ${variants[variant]} ${className}`}
      disabled={disabled || (mutates && readOnly)}
      {...rest}
    />
  )
}
