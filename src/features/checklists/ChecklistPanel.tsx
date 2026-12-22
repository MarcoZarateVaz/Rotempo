import { useTranslation } from 'react-i18next'
import { ChecklistIcon } from '../../ui/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { newId, now } from '../../data/ids'
import { applicableChecklists } from '../../domain/checklists'
import type { Job } from '../../domain/types'
import { Collapsible } from '../../ui/Collapsible'
import { useReadOnly } from '../../ui/hooks'

/** Tick-off checklist for a job or one of its stages (large targets for the bench). */
export function ChecklistPanel({ job, stageTemplateId, jobStageId }: { job: Job; stageTemplateId?: string; jobStageId?: string }) {
  const { t } = useTranslation()
  const readOnly = useReadOnly()
  const data = useLiveQuery(async () => {
    const lists = applicableChecklists(await db.checklistTemplates.toArray(), job.jobTypeId, job.modelId, stageTemplateId)
    const results = await db.checklistResults.where('jobId').equals(job.id).toArray()
    return { lists, results }
  }, [job.id, job.jobTypeId, job.modelId, stageTemplateId])
  if (!data?.lists.length) return null
  const toggle = async (templateId: string, itemId: string, checked: boolean) => {
    const existing = await db.checklistResults.where('[jobId+templateId+itemId]').equals([job.id, templateId, itemId]).first()
    const t0 = now()
    await db.checklistResults.put(existing ? { ...existing, checked, updatedAt: t0 } : { id: newId(), createdAt: t0, updatedAt: t0, jobId: job.id, templateId, itemId, jobStageId, checked })
  }
  return (
    <>
      {data.lists.map((list) => {
        const done = list.items.filter((i) => data.results.find((r) => r.templateId === list.id && r.itemId === i.id)?.checked).length
        return (
          <Collapsible key={list.id} id={`job.checklist.${list.id}`} icon={ChecklistIcon} title={list.name} warn={done < list.items.length}
            summary={t('checklists.progress', { done, total: list.items.length })}>
            <ul className="space-y-1">
              {list.items.map((it) => {
                const checked = !!data.results.find((r) => r.templateId === list.id && r.itemId === it.id)?.checked
                return (
                  <li key={it.id}>
                    <label className={`flex items-center gap-3 rounded-lg border border-border px-3 min-h-11 ${checked ? 'bg-ok/10' : ''}`}>
                      <input type="checkbox" className="h-5 w-5" checked={checked} disabled={readOnly} onChange={(e) => void toggle(list.id, it.id, e.target.checked)} />
                      <span className={checked ? 'line-through opacity-70' : ''}>{it.text}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </Collapsible>
        )
      })}
    </>
  )
}
