import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { useFormat } from '../../ui/hooks'
import { ReopenIcon } from '../../ui/icons'
import { Collapsible, storedOpen } from '../../ui/Collapsible'

/** Change history: every create/edit/delete recorded with its time. */
export function AuditTrail({ jobId }: { jobId: string }) {
  const { t } = useTranslation()
  const f = useFormat()
  const [open, setOpen] = useState(() => storedOpen('job.history'))
  const rows = useLiveQuery(async () => {
    if (!open) return []
    const entryIds = new Set((await db.timeEntries.where('jobId').equals(jobId).toArray()).map((e) => e.id))
    const stageIds = new Set((await db.jobStages.where('jobId').equals(jobId).toArray()).map((e) => e.id))
    return (await db.auditLog.orderBy('at').reverse().toArray()).filter((a) =>
      (a.entity === 'job' && a.entityId === jobId) || (a.entity === 'timeEntry' && entryIds.has(a.entityId)) ||
      (a.entity === 'jobStage' && stageIds.has(a.entityId)) || (a.after as { jobId?: string } | undefined)?.jobId === jobId)
  }, [open, jobId])
  const changed = (b: unknown, a: unknown) => {
    if (!b || !a) return ''
    const before = b as Record<string, unknown>
    const after = a as Record<string, unknown>
    return Object.keys(after).filter((k) => k !== 'updatedAt' && JSON.stringify(before[k]) !== JSON.stringify(after[k])).join(', ')
  }
  return (
    <Collapsible id="job.history" icon={ReopenIcon} title={t('audit.title')} onToggle={setOpen}>
      <ul className="space-y-1 text-sm">
        {rows?.map((r) => (
          <li key={r.id} className="flex flex-wrap gap-2">
            <span className="tabular-nums text-muted">{f.dateTime(r.at)}</span>
            <span>{t(`audit.entity.${r.entity}`, { defaultValue: r.entity })}</span>
            <b>{t(`audit.action.${r.action}`)}</b>
            {r.action === 'update' && <span className="text-muted">{changed(r.before, r.after)}</span>}
          </li>
        ))}
      </ul>
    </Collapsible>
  )
}
