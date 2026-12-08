import { useTranslation } from 'react-i18next'
import type { Job } from '../domain/types'
import { dueState } from '../domain/insights'

const STYLE: Record<Job['status'], { icon: string; cls: string }> = {
  received: { icon: '📥', cls: 'border-steel' },
  in_progress: { icon: '⚙', cls: 'border-ok text-ok' },
  waiting_parts: { icon: '⏳', cls: 'border-accent' },
  testing: { icon: '🔬', cls: 'border-steel' },
  done: { icon: '✔', cls: 'border-ok text-ok' },
  shipped: { icon: '📦', cls: 'border-steel text-muted' },
}

/** Status shown with icon + text, never colour alone. Flags overdue jobs. */
export function StatusBadge({ job, now = Date.now() }: { job: Job; now?: number }) {
  const { t } = useTranslation()
  const s = STYLE[job.status]
  const due = dueState(job, now)
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={`inline-flex items-center gap-1 rounded-full border-2 px-2 py-0.5 text-xs font-semibold ${s.cls}`}>
        <span aria-hidden>{s.icon}</span>{t(`status.${job.status}`)}
      </span>
      {due === 'soon' && (
        <span className="inline-flex items-center gap-1 rounded-full border-2 border-accent px-2 py-0.5 text-xs font-semibold">
          <span aria-hidden>⏰</span>{t('jobs.dueSoon')}
        </span>
      )}
      {due === 'overdue' && (
        <span className="inline-flex items-center gap-1 rounded-full border-2 border-alert px-2 py-0.5 text-xs font-semibold text-alert">
          <span aria-hidden>⚠</span>{t('jobs.overdue')}
        </span>
      )}
    </span>
  )
}
