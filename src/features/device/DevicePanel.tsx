import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { useDevice } from '../../ui/useDevice'
import { Button } from '../../ui/Button'
import { repos } from '../../data/repositories'
import { findByName } from '../../domain/names'
import { DeviceSetup } from './DeviceSetup'

/** Settings: who uses this phone (technician and their name, or area lead), and a way to change it. */
export function DevicePanel() {
  const { t } = useTranslation()
  const role = useSettings((s) => s.settings.deviceRole)
  const { owner } = useDevice()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState<string>()
  const [error, setError] = useState('')
  /** The same person with another name (1.66): their hours stay theirs. Typing it in "Change" would be someone new. */
  const rename = async () => {
    const v = name?.trim()
    if (!v) return setError(t('device.nameRequired'))
    if (findByName((await repos.people.list()).filter((p) => p.id !== owner!.id), v)) return setError(t('device.nameTaken'))
    if (v !== owner!.name) await repos.people.update(owner!.id, { name: v })
    setName(undefined)
  }
  const now = role === 'tech' ? t('device.roleTech', { name: owner?.name ?? '—' }) : role === 'lead' ? t('device.roleLead') : '—'
  return (
    <section className="card space-y-3" aria-labelledby="device-h">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 id="device-h" className="font-semibold">{t('device.title')}</h2>
          <p className="text-sm">{now}</p>
        </div>
        {role === 'tech' && owner && !open && name === undefined && <Button onClick={() => { setError(''); setName(owner.name) }}>{t('device.rename')}</Button>}
        {!open && name === undefined && <Button onClick={() => setOpen(true)}>{t('device.change')}</Button>}
      </div>
      {name !== undefined && (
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
      {open && (
        <>
          <p className="font-medium">{t('device.question')}</p>
          <DeviceSetup onDone={() => setOpen(false)} />
          <Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
        </>
      )}
    </section>
  )
}
