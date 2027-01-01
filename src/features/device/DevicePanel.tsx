import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { useDevice } from '../../ui/useDevice'
import { Button } from '../../ui/Button'
import { renameOwner } from '../../data/device'
import { useSync } from '../../data/sync'
import { DeviceSetup } from './DeviceSetup'

/** Settings: who uses this phone (technician and their name, or area lead), and a way to change it. */
export function DevicePanel() {
  const { t } = useTranslation()
  const role = useSettings((s) => s.settings.deviceRole)
  const { owner } = useDevice()
  // Synced: who uses it, its name and its team are given on the server (1.66, Joker).
  const synced = useSettings((s) => !!s.settings.syncOn)
  const boss = useSync((s) => s.allTeams)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState<string>()
  const [error, setError] = useState('')
  const rename = async () => {
    if (!name?.trim()) return setError(t('device.nameRequired'))
    if (!(await renameOwner(name))) return setError(t('device.nameTaken'))
    setName(undefined)
  }
  const now = role === 'tech' ? t('device.roleTech', { name: owner?.name ?? '—' }) : role === 'lead' ? t(synced && boss ? 'people.roles.manager' : 'device.roleLead') : '—'
  return (
    <section className="card space-y-3" aria-labelledby="device-h">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 id="device-h" className="font-semibold">{t('device.title')}</h2>
          <p className="text-sm">{now}</p>
          {synced && <p className="text-sm text-muted">{t('device.fromServer')}</p>}
        </div>
        {!synced && role === 'tech' && owner && !open && name === undefined && <Button onClick={() => { setError(''); setName(owner.name) }}>{t('device.rename')}</Button>}
        {!synced && !open && name === undefined && <Button onClick={() => setOpen(true)}>{t('device.change')}</Button>}
      </div>
      {!synced && name !== undefined && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void rename() }}>
          <label className="label block">{t('device.yourName')}
            <input className="input mt-1" value={name} autoComplete="off" onChange={(e) => { setName(e.target.value); setError('') }} />
          </label>
          <p className="text-sm text-muted">{t('device.renameHelp')}</p>
          {error && <p role="alert" className="text-sm text-alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setName(undefined)}>{t('common.cancel')}</Button>
            <Button type="submit" variant="primary">{t('device.save')}</Button>
          </div>
        </form>
      )}
      {!synced && open && (
        <>
          <p className="font-medium">{t('device.question')}</p>
          <DeviceSetup onDone={() => setOpen(false)} />
          <Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
        </>
      )}
    </section>
  )
}
