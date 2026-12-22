import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { repos } from '../../data/repositories'
import type { Person, PersonRole } from '../../domain/types'
import { defaultCountsForStats } from '../../data/repositories/peopleRepo'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { TrashIcon } from '../../ui/icons'
import { teamsOf } from '../../domain/team'
import { QuickAddPerson, ROLES } from './QuickAddPerson'

/** Staff list: technicians, area leads and managers, and whether their hours count toward averages. */
export function PeoplePage() {
  const { t } = useTranslation()
  const people = useLiveQuery(() => repos.people.list(), [])
  const [del, setDel] = useState<Person | null>(null)
  if (!people) return null
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('people.title')}</h1>
        <p className="text-muted">{t('people.help')}</p>
      </div>
      <section className="card">
        <QuickAddPerson />
      </section>
      <section className="card">
        {!people.length && <p className="text-muted">{t('people.none')}</p>}
        <ul className="divide-y divide-border">
          {people.map((p) => (
            <li key={p.id} className={`grid gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_9rem_11rem_auto_auto_auto] sm:items-center ${p.active ? '' : 'opacity-60'}`}>
              <input aria-label={t('people.name')} className="input font-medium" defaultValue={p.name}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== p.name) void repos.people.update(p.id, { name: v }) }} />
              <input aria-label={`${t('people.team')}: ${p.name}`} placeholder={t('people.teamHint')} list="teams" className="input" defaultValue={p.team ?? ''}
                onBlur={(e) => { const v = e.target.value.trim(); if (v !== (p.team ?? '')) void repos.people.update(p.id, { team: v || undefined }) }} />
              <select aria-label={t('people.role')} className="input" value={p.role}
                onChange={(e) => { const role = e.target.value as PersonRole; void repos.people.update(p.id, { role, countsForStats: defaultCountsForStats(role) }) }}>
                {ROLES.map((r) => <option key={r} value={r}>{t(`people.roles.${r}`)}</option>)}
              </select>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={p.countsForStats} onChange={(e) => void repos.people.update(p.id, { countsForStats: e.target.checked })} />
                {t('people.countsForStats')}
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={p.active} onChange={(e) => void repos.people.update(p.id, { active: e.target.checked })} />
                {t('people.active')}
              </label>
              <Button mutates variant="ghost" icon={TrashIcon} className="!text-alert" onClick={() => setDel(p)} aria-label={`${t('common.delete')}: ${p.name}`} />
              {p.shift && <p className="text-sm text-muted sm:col-span-full sm:-mt-2">{t('people.shift', { start: p.shift.start, end: p.shift.end })}</p>}
            </li>
          ))}
        </ul>
        <datalist id="teams">{teamsOf(people).map((x) => <option key={x} value={x} />)}</datalist>
        <p className="mt-3 text-sm text-muted">{t('people.countsHelp')}</p>
      </section>
      <ConfirmDialog open={!!del} danger title={t('people.deleteTitle')} message={t('people.deleteMessage')} confirmLabel={t('common.delete')}
        onCancel={() => setDel(null)} onConfirm={async () => { if (del) await repos.people.remove(del.id); setDel(null) }} />
    </div>
  )
}
