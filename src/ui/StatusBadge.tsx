import type { ComponentType, SVGProps } from 'react'
import { useTranslation } from 'react-i18next'
import type { Job } from '../domain/types'
import { dueState } from '../domain/insights'
import { AlarmIcon, AlertIcon, CheckIcon, CogIcon, HourglassIcon, InboxIcon, MicroscopeIcon, PackageCheckIcon } from './icons'

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>
const STYLE: Record<Job['status'], { icon: Icon; cls: string }> = {
  received: { icon: InboxIcon, cls: 'chip-neutral' },
  in_progress: { icon: CogIcon, cls: 'chip-ok' },
  waiting_parts: { icon: HourglassIcon, cls: 'chip-warn' },
  testing: { icon: MicroscopeIcon, cls: 'chip-neutral' },
  done: { icon: CheckIcon, cls: 'chip-ok' },
  shipped: { icon: PackageCheckIcon, cls: 'chip-neutral' },
}

/** Status shown with icon + text, never colour alone. Flags overdue jobs. */
export function StatusBadge({ job, now = Date.now() }: { job: Job; now?: number }) {
  const { t } = useTranslation()
  const s = STYLE[job.status]
  const due = dueState(job, now)
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={`chip ${s.cls}`}>
        <s.icon size={14} aria-hidden />{t(`status.${job.status}`)}
      </span>
      {due === 'soon' && (
        <span className="chip chip-warn">
          <AlarmIcon size={14} />{t('jobs.dueSoon')}
        </span>
      )}
      {due === 'overdue' && (
        <span className="chip chip-alert">
          <AlertIcon size={14} />{t('jobs.overdue')}
        </span>
      )}
    </span>
  )
}
