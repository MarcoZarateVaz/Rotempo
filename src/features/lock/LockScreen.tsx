import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import { useLock } from '../../stores/lockStore'
import { PinPad } from '../../ui/PinPad'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { LanguageSwitcher } from '../../ui/LanguageSwitcher'
import { biometricAvailable, verifyBiometric } from '../../security/webauthn'
import { eraseAllData } from '../../data/maintenance'
import { db } from '../../data/db'
import { useSettings } from '../../stores/settingsStore'

interface Props {
  /** Admin re-auth prompt instead of full lock. */
  admin?: boolean
  onCancel?: () => void
}

export function LockScreen({ admin, onCancel }: Props) {
  const { t } = useTranslation()
  const unlock = useLock((s) => s.unlock)
  const theme = useSettings((s) => s.settings.theme)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [lockedUntil, setLockedUntil] = useState<number | undefined>()
  const [now, setNow] = useState(Date.now())
  const [bioId, setBioId] = useState<string | undefined>()
  const [forgot, setForgot] = useState(false)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    void repos.security.get().then(async (s) => {
      setLockedUntil(s.lockedUntil)
      if (s.webauthnCredentialId && (await biometricAvailable())) setBioId(s.webauthnCredentialId)
    })
  }, [])
  useEffect(() => {
    if (!lockedUntil) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [lockedUntil])

  const waiting = lockedUntil && lockedUntil > now ? Math.ceil((lockedUntil - now) / 1000) : 0

  const submit = async () => {
    if (waiting || checking || pin.length < 4) return
    setChecking(true)
    const r = await repos.security.verify(pin)
    setChecking(false)
    setPin('')
    if (r.ok) return unlock(admin)
    setLockedUntil(r.lockedUntil)
    setNow(Date.now())
    setError(t('pin.wrong', { count: r.attempts }))
  }

  const bio = async () => {
    if (bioId && (await verifyBiometric(bioId))) unlock(admin)
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-surface p-6" role="dialog" aria-modal="true" aria-label={t('pin.enter')}>
      <div className="absolute right-3 top-3"><LanguageSwitcher /></div>
      <img src={theme === 'dark' ? './logo-dark.svg' : './logo-light.svg'} alt="Rotempo" width={195} height={48} className="h-12 w-auto" />
      <h1 className="text-xl font-semibold">{admin ? t('pin.adminEnter') : t('pin.enter')}</h1>
      {!admin && <p className="-mt-4 text-sm text-muted">{t('pin.timerKeepsRunning')}</p>}
      <PinPad value={pin} onChange={(v) => { setPin(v); setError('') }} onSubmit={() => void submit()} disabled={!!waiting || checking} label={t('pin.enter')} />
      <p role="alert" className="min-h-6 text-center text-alert">
        {waiting ? t('pin.waitSeconds', { count: waiting }) : error}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {bioId && <Button onClick={() => void bio()}>{t('pin.useBiometric')}</Button>}
        {admin && onCancel && <Button onClick={onCancel}>{t('common.cancel')}</Button>}
        {!admin && <Button variant="ghost" onClick={() => setForgot(true)}>{t('pin.forgot')}</Button>}
      </div>
      <ConfirmDialog
        open={forgot}
        danger
        title={t('pin.forgotTitle')}
        message={t('pin.forgotMessage')}
        confirmLabel={t('pin.forgotConfirm')}
        typeToConfirm={t('common.eraseWord')}
        onCancel={() => setForgot(false)}
        onConfirm={async () => {
          await eraseAllData(db)
          location.reload()
        }}
      />
    </div>
  )
}
