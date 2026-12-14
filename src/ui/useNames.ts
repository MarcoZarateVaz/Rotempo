import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { db } from '../data/db'
import type { CatalogItem, Job } from '../domain/types'
import { jobTitleOf } from '../domain/jobGroups'

/** Lookup maps for showing names (types, models, stages, reasons, customers). */
export function useNames() {
  const { t } = useTranslation()
  const data = useLiveQuery(async () => ({
    jobTypes: await db.jobTypes.toArray(),
    models: await db.models.toArray(),
    stages: await db.stageTemplates.toArray(),
    reasons: await db.pauseReasons.toArray(),
    customers: await db.customers.toArray(),
  }), [])
  const cat = (kind: 'jobTypes' | 'stages' | 'pauseReasons', i?: CatalogItem) =>
    !i ? '—' : i.name || (i.builtinKey ? t(`seed.${kind}.${i.builtinKey}`) : '')
  const find = <T extends { id: string }>(arr: T[] | undefined, id?: string) => (id ? arr?.find((x) => x.id === id) : undefined)
  return {
    ready: !!data,
    data,
    jobType: (id?: string) => cat('jobTypes', find(data?.jobTypes, id)),
    model: (id?: string) => find(data?.models, id)?.name ?? '',
    stage: (templateId?: string) => cat('stages', find(data?.stages, templateId)),
    reason: (id?: string) => cat('pauseReasons', find(data?.reasons, id)),
    customer: (id?: string) => find(data?.customers, id)?.name ?? '',
    /** Type · model ×quantity of every group of the job, joined with " + ". */
    jobTitle: (j: Job) => jobTitleOf(j, { jobType: (id) => cat('jobTypes', find(data?.jobTypes, id)), model: (id) => find(data?.models, id)?.name ?? '' }),
  }
}
