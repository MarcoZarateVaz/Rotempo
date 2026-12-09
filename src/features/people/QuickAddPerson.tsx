import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import type { PersonRole } from '../../domain/types'
import { Button } from '../../ui/Button'
import { PlusIcon } from '../../ui/icons'

export const ROLES: PersonRole[] = ['technician', 'area_lead', 'manager']

/** Name + role + add: used on the people page and on an empty punch board. */
export function QuickAddPerson() {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [role, setRole] = useState<PersonRole>('technician')
  const [error, setError] = useState('')
  const add = async () => {
    if (!name.trim()) return setError(t('people.nameRequired'))
    await repos.people.create(name, role)
    setName('')
    setError('')
  }
  return (
    <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); void add() }}>
      <label className="label">{t('people.name')}
        <input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
      </label>
      <label className="label">{t('people.role')}
        <select className="input mt-1" value={role} onChange={(e) => setRole(e.target.value as PersonRole)}>
          {ROLES.map((r) => <option key={r} value={r}>{t(`people.roles.${r}`)}</option>)}
        </select>
      </label>
      <Button type="submit" mutates variant="primary" icon={PlusIcon}>{t('people.add')}</Button>
      {error && <p role="alert" className="text-alert sm:col-span-3">{error}</p>}
    </form>
  )
}
