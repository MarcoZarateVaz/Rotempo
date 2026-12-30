import type { ComponentType, SVGProps } from 'react'
import { useTranslation } from 'react-i18next'
import type { Job } from '../domain/types'
import { CheckIcon, CogIcon, HourglassIcon, InboxIcon, MicroscopeIcon, PackageCheckIcon } from './icons'

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>
const STYLE: Record<Job['status'], { icon: Icon; cls: string }> = {
  received: { icon: InboxIcon, cls: 'chip-neutral' },
  in_progress: { icon: CogIcon, cls: 'chip-ok' },
  waiting_parts: { icon: HourglassIcon, cls: 'chip-warn' },
  testing: { icon: MicroscopeIcon, cls: 'chip-neutral' },
  done: { icon: CheckIcon, cls: 'chip-ok' },
  shipped: { icon: PackageCheckIcon, cls: 'chip-neutral' },
}

/** Status shown with icon + text, never colour alone. */
export function StatusBadge({ job }: { job: Job }) {
  const { t } = useTranslation()
  const s = STYLE[job.status]
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={`chip ${s.cls}`}>
        <s.icon size={14} aria-hidden />{t(`status.${job.status}`)}
      </span>
    </span>
  )
}
