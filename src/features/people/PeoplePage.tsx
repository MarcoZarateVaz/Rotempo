import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSettings } from '../../stores/settingsStore'
import { repos } from '../../data/repositories'
import type { Person, PersonRole } from '../../domain/types'
import { defaultCountsForStats } from '../../data/repositories/peopleRepo'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { TrashIcon } from '../../ui/icons'
import { QuickAddPerson, ROLES } from './QuickAddPerson'

/** Staff list: technicians, area leads and managers, and whether their hours count toward averages. */
export function PeoplePage() {
  const { t } = useTranslation()
  const people = useLiveQuery(() => repos.people.list(), [])
  // Names come from the server (1.66, Joker): here nobody is added, renamed or removed.
  const synced = useSettings((s) => !!s.settings.syncOn)
  const [del, setDel] = useState<Person | null>(null)
  if (!people) return null
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('people.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('people.help')}</p>
      </div>
      <section className="card">
        {synced ? <p className="text-sm text-muted">{t('people.synced')}</p> : <QuickAddPerson />}
      </section>
      <section className="card">
        {!people.length && <p className="text-muted">{t('people.none')}</p>}
        <ul className="cascade divide-y divide-border">
          {people.map((p) => (
            <li key={p.id} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 sm:gap-3 sm:grid-cols-[minmax(0,1fr)_9rem_auto_auto_auto] ${p.active ? '' : 'opacity-60'}`}>
              {synced ? <p className="col-span-3 font-medium sm:col-span-1">{p.name}</p> : <input aria-label={t('people.name')} className="input font-medium max-sm:col-span-3" defaultValue={p.name}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== p.name) void repos.people.update(p.id, { name: v }); else if (!v) e.target.value = p.name }} />}
              <select aria-label={t('people.role')} className={`input max-sm:order-1 ${synced ? 'max-sm:col-span-3' : 'max-sm:col-span-2'}`} disabled={synced} value={p.role}
                onChange={(e) => { const role = e.target.value as PersonRole; void repos.people.update(p.id, { role, countsForStats: defaultCountsForStats(role) }) }}>
                {ROLES.map((r) => <option key={r} value={r}>{t(`people.roles.${r}`)}</option>)}
              </select>
              <label className="flex min-h-11 items-center gap-2 text-sm max-sm:order-4 max-sm:col-span-2">
                <input type="checkbox" checked={p.countsForStats} onChange={(e) => void repos.people.update(p.id, { countsForStats: e.target.checked })} />
                {t('people.countsForStats')}
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm max-sm:order-3">
                <input type="checkbox" checked={p.active} onChange={(e) => void repos.people.update(p.id, { active: e.target.checked })} />
                {t('people.active')}
              </label>
              {!synced && <Button variant="ghost" icon={TrashIcon} className="justify-self-end px-2.5 !text-alert max-sm:order-2" onClick={() => setDel(p)} aria-label={`${t('common.delete')}: ${p.name}`} />}
              {p.shift && <p className="text-sm text-muted max-sm:order-5 max-sm:col-span-3 sm:col-span-full sm:-mt-2">{t('people.shift', { start: p.shift.start, end: p.shift.end })}</p>}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">{t('people.countsHelp')}</p>
      </section>
      <ConfirmDialog open={!!del} danger title={t('people.deleteTitle')} message={t('people.deleteMessage')} confirmLabel={t('common.delete')}
        onCancel={() => setDel(null)} onConfirm={async () => { if (del) await repos.people.remove(del.id); setDel(null) }} />
    </div>
  )
}
