import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import type { CatalogItem } from '../../domain/types'
import { useCatalogName } from '../../ui/useCatalogName'

export function Dashboard() {
  const { t } = useTranslation()
  const name = useCatalogName()
  const [data, setData] = useState<{ jobTypes: CatalogItem[]; stages: CatalogItem[]; pauses: CatalogItem[] } | null>(null)

  useEffect(() => {
    void Promise.all([repos.catalog.jobTypes(), repos.catalog.stageTemplates(), repos.catalog.pauseReasons()]).then(
      ([jobTypes, stages, pauses]) => setData({ jobTypes, stages, pauses }),
    )
  }, [])

  const panel = (title: string, kind: 'jobTypes' | 'stages' | 'pauseReasons', items: CatalogItem[]) => (
    <section className="rounded-xl border border-border bg-surface-2 p-4">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{title}</h3>
      <ol className="space-y-1">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-ok" aria-hidden /> {name(kind, i)}
          </li>
        ))}
      </ol>
    </section>
  )

  return (
    <div>
      <h1 className="text-2xl font-bold">{t('admin.title')}</h1>
      <p className="mt-1 text-muted">{t('admin.comingSoon')}</p>
      <h2 className="mt-6 mb-3 text-lg font-semibold">{t('admin.catalogs')}</h2>
      {data && (
        <div className="grid gap-3 md:grid-cols-3">
          {panel(t('admin.jobTypes'), 'jobTypes', data.jobTypes)}
          {panel(t('admin.stages'), 'stages', data.stages)}
          {panel(t('admin.pauseReasons'), 'pauseReasons', data.pauses)}
        </div>
      )}
    </div>
  )
}
