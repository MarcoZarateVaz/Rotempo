import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { usesOf, type NamedItem, type NameKind } from '../../data/nameList'
import { useNames } from '../../ui/useNames'
import { BackLink } from '../../ui/BackLink'
import { PencilIcon } from '../../ui/icons'
import { NameDialog, type NameTarget } from './NameDialog'

const byName = (a: NamedItem, b: NamedItem) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })

/** Customers and models saved on this phone, to correct or delete them. Also on a technician's phone (1.49, Joker). */
export function NamesPage() {
  const { t } = useTranslation()
  const names = useNames()
  const [target, setTarget] = useState<NameTarget | null>(null)
  const data = useLiveQuery(async () => ({
    customers: ((await db.customers.toArray()) as NamedItem[]).filter((x) => !x.deletedAt).sort(byName),
    models: ((await db.models.toArray()) as NamedItem[]).filter((x) => !x.deletedAt).sort(byName),
    customerUses: await usesOf(db, 'customers'), modelUses: await usesOf(db, 'models'),
  }), [])
  if (!data || !names.ready) return null
  const types = [...new Set(data.models.map((m) => m.jobTypeId!))]
    .sort((a, b) => names.jobType(a).localeCompare(names.jobType(b)))
  const list = (kind: NameKind, items: NamedItem[], uses: Map<string, number>) => (
    <ul className="cascade divide-y divide-border">
      {items.map((x) => (
        <li key={x.id}>
          <button type="button" onClick={() => setTarget({ kind, id: x.id })} aria-label={t('names.editName', { name: x.name })}
            className="flex min-h-12 w-full items-center gap-3 rounded-lg px-1 py-2 text-left transition-colors hover:bg-surface-3">
            <span className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3">
              <span className="block min-w-0 flex-1 break-words font-medium">{x.name}</span>
              <span className="block shrink-0 text-sm text-muted">{t('names.jobs', { count: uses.get(x.id) ?? 0 })}</span>
            </span>
            <PencilIcon size={18} className="shrink-0 text-muted" />
          </button>
        </li>
      ))}
    </ul>
  )
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="-mt-2">
        <BackLink to="/admin/settings">{t('settings.title')}</BackLink>
        <h1 className="text-2xl font-bold">{t('names.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('names.help')}</p>
      </div>
      <section className="card space-y-2" aria-labelledby="customers-h">
        <h2 id="customers-h" className="font-semibold">{t('catalogs.tabs.customers')}</h2>
        {data.customers.length ? list('customers', data.customers, data.customerUses) : <p className="text-sm text-muted">{t('jobs.noCustomersYet')}</p>}
      </section>
      <section className="card space-y-2" aria-labelledby="models-h">
        <h2 id="models-h" className="font-semibold">{t('names.models')}</h2>
        {!types.length && <p className="text-sm text-muted">{t('names.noModels')}</p>}
        {types.map((id) => (
          <div key={id}>
            <h3 className="eyebrow pt-2">{names.jobType(id)}</h3>
            {list('models', data.models.filter((m) => m.jobTypeId === id), data.modelUses)}
          </div>
        ))}
      </section>
      <NameDialog target={target} onClose={() => setTarget(null)} />
    </div>
  )
}
