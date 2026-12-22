import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { repos } from '../../data/repositories'
import type { DeviceRole } from '../../domain/types'
import { useSettings } from '../../stores/settingsStore'
import { findByName } from '../../domain/names'
import { Button } from '../../ui/Button'
import { UsersIcon, WrenchIcon } from '../../ui/icons'

/**
 * Saves who uses this phone. A technician's name is matched with the people already on
 * the phone (same name; case and accents don't count) or added as a technician, and becomes the phone's owner.
 */
export async function saveDevice(role: DeviceRole, name?: string) {
  const update = useSettings.getState().update
  if (role === 'lead') return update({ deviceRole: 'lead', dataMode: 'company' })
  const clean = (name ?? '').trim()
  const people = await repos.people.list()
  const same = findByName(people, clean)
  const owner = same ?? (await repos.people.create(clean, 'technician'))
  if (same && !same.active) await repos.people.update(same.id, { active: true })
  await update({ deviceRole: 'tech', ownerPersonId: owner.id, dataMode: 'company' })
}

/** Technician's name: one of the people on this phone, or a new one. */
export function TechName({ onSaved, initial = '' }: { onSaved: () => void; initial?: string }) {
  const { t } = useTranslation()
  const [name, setName] = useState(initial)
  const [error, setError] = useState('')
  const people = useLiveQuery(() => repos.people.list(), [])
  const save = async () => {
    if (!name.trim()) return setError(t('device.nameRequired'))
    await saveDevice('tech', name)
    onSaved()
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <label className="label">{t('device.yourName')}
        <input className="input mt-1 min-h-14 text-lg" value={name} autoComplete="off" onChange={(e) => { setName(e.target.value); setError('') }} />
      </label>
      {!!people?.length && (
        <div className="flex flex-wrap gap-2">
          {people.map((p) => (
            <Button key={p.id} type="button" variant={p.name === name ? 'primary' : 'secondary'} onClick={() => { setName(p.name); setError('') }}>{p.name}</Button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-alert">{error}</p>}
      <Button big type="submit" variant="primary" mutates>{t('device.save')}</Button>
    </form>
  )
}

/** "Who uses this phone?": technician (then their name) or area lead. Used by the first-run wizard and Settings. */
export function DeviceSetup({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation()
  const [tech, setTech] = useState(false)
  const option = 'flex min-h-20 w-full items-start gap-3 rounded-xl border border-border bg-surface-2 p-4 text-left transition-colors hover:bg-surface-3'
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t('device.help')}</p>
      <button type="button" className={`${option} ${tech ? 'ring-2 ring-accent' : ''}`} aria-pressed={tech} onClick={() => setTech(true)}>
        <WrenchIcon className="mt-0.5 shrink-0" />
        <span><b className="block text-lg">{t('device.tech')}</b><span className="text-sm text-muted">{t('device.techHelp')}</span></span>
      </button>
      {tech && <TechName onSaved={onDone} />}
      <button type="button" className={option} onClick={() => void saveDevice('lead').then(onDone)}>
        <UsersIcon className="mt-0.5 shrink-0" />
        <span><b className="block text-lg">{t('device.lead')}</b><span className="text-sm text-muted">{t('device.leadHelp')}</span></span>
      </button>
    </div>
  )
}
