import { useTranslation } from 'react-i18next'
import { DeviceSetup } from './DeviceSetup'

/**
 * A phone that had Rotempo before 1.40 (one shared board) has no role yet. The first time it opens
 * the new version it asks, once, who uses it, before anything else.
 */
export function RoleScreen() {
  const { t } = useTranslation()
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center gap-4 p-4" data-testid="role-prompt">
      <h1 className="text-2xl font-bold tracking-tight">{t('device.question')}</h1>
      <p className="font-medium">{t('device.newVersion')}</p>
      <DeviceSetup onDone={() => undefined} />
    </main>
  )
}
