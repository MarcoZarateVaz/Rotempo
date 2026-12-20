import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { useDevice } from '../../ui/useDevice'
import { Button } from '../../ui/Button'
import { DeviceSetup } from './DeviceSetup'

/** Settings: who uses this phone (technician and their name, or area lead), and a way to change it. */
export function DevicePanel() {
  const { t } = useTranslation()
  const role = useSettings((s) => s.settings.deviceRole)
  const { owner } = useDevice()
  const [open, setOpen] = useState(false)
  const now = role === 'tech' ? t('device.roleTech', { name: owner?.name ?? '—' }) : role === 'lead' ? t('device.roleLead') : '—'
  return (
    <section className="card space-y-3" aria-labelledby="device-h">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 id="device-h" className="font-semibold">{t('device.title')}</h2>
          <p className="text-sm">{now}</p>
        </div>
        {!open && <Button onClick={() => setOpen(true)}>{t('device.change')}</Button>}
      </div>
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
