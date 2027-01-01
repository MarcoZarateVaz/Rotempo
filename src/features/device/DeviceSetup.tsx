import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { repos } from '../../data/repositories'
import { saveDevice } from '../../data/device'
import { Button } from '../../ui/Button'
import { UsersIcon, WrenchIcon } from '../../ui/icons'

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
      <Button big type="submit" variant="primary">{t('device.save')}</Button>
    </form>
  )
}

/** "Who uses this phone?": technician (then their name) or area lead. Used by the first-run wizard and Settings. */
export function DeviceSetup({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation()
  const [tech, setTech] = useState(false)
  const option = 'flex min-h-20 w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors'
  const rest = 'border-border bg-surface-2 hover:bg-surface-3'
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t('device.help')}</p>
      <button type="button" className={`${option} ${tech ? 'border-ok bg-ok/10' : rest}`} aria-pressed={tech} onClick={() => setTech(true)}>
        <WrenchIcon className="mt-0.5 shrink-0" />
        <span><b className="block text-lg">{t('device.tech')}</b><span className="text-sm text-muted">{t('device.techHelp')}</span></span>
      </button>
      {tech && <div className="mini-down"><TechName onSaved={onDone} /></div>}
      <button type="button" className={`${option} ${rest}`} onClick={() => void saveDevice('lead').then(onDone)}>
        <UsersIcon className="mt-0.5 shrink-0" />
        <span><b className="block text-lg">{t('device.lead')}</b><span className="text-sm text-muted">{t('device.leadHelp')}</span></span>
      </button>
    </div>
  )
}
