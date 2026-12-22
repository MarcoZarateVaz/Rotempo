import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { useLock } from '../../stores/lockStore'
import { repos } from '../../data/repositories'
import { isValidPin } from '../../security/crypto'
import { biometricAvailable, registerBiometric } from '../../security/webauthn'
import type { LockTimeoutMin } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { ShieldIcon } from '../../ui/icons'

const TIMEOUTS: LockTimeoutMin[] = [5, 15, 30, 60, 120, 240, 480]

export function SecurityPanel() {
  const { t } = useTranslation()
  const { settings, update } = useSettings()
  const { hasPin, refreshHasPin, lock } = useLock()
  const [changeOpen, setChangeOpen] = useState(false)
  const [bioSupported, setBioSupported] = useState(false)
  const [bioOn, setBioOn] = useState(false)
  const [explain, setExplain] = useState(false)

  useEffect(() => {
    void biometricAvailable().then(setBioSupported)
    void repos.security.get().then((s) => setBioOn(!!s.webauthnCredentialId))
  }, [])

  const toggleBio = async () => {
    if (bioOn) {
      await repos.security.setWebauthn(undefined)
      setBioOn(false)
      return
    }
    try {
      const id = await registerBiometric('Rotempo')
      await repos.security.setWebauthn(id)
      setBioOn(true)
    } catch {
      /* user cancelled */
    }
  }

  return (
    <section className="card space-y-4" aria-labelledby="sec-h">
      <h2 id="sec-h" className="flex items-center gap-2 font-semibold"><ShieldIcon /> {t('security.title')}</h2>

      <label className="flex min-h-11 items-center justify-between gap-3">
        <span>{t('security.lockEnabled')}</span>
        <input type="checkbox" className="h-6 w-6" checked={settings.lockEnabled && hasPin} disabled={!hasPin}
          onChange={(e) => void update({ lockEnabled: e.target.checked })} />
      </label>

      <label className="block">
        <span className="label">{t('security.lockAfter')}</span>
        <select className="input mt-1" value={settings.lockTimeoutMin} disabled={!settings.lockEnabled}
          onChange={(e) => void update({ lockTimeoutMin: Number(e.target.value) as LockTimeoutMin })}>
          {[...new Set([...TIMEOUTS, settings.lockTimeoutMin])].filter(Boolean).sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m >= 60 ? t('security.hours', { count: m / 60 }) : t('security.minutes', { count: m })}</option>)}
          <option value={0}>{t('security.onlyOnOpen')}</option>
        </select>
      </label>

      <label className="flex min-h-11 items-center justify-between gap-3">
        <span>{t('security.adminRequiresPin')}</span>
        <input type="checkbox" className="h-6 w-6" checked={settings.adminRequiresPin}
          onChange={(e) => void update({ adminRequiresPin: e.target.checked })} />
      </label>

      {bioSupported && hasPin && (
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span>{t('security.biometric')}<br /><span className="text-sm text-muted">{t('security.biometricHelp')}</span></span>
          <input type="checkbox" className="h-6 w-6" checked={bioOn} onChange={() => void toggleBio()} />
        </label>
      )}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setChangeOpen(true)}>{hasPin ? t('security.changePin') : t('security.createPin')}</Button>
        {hasPin && settings.lockEnabled && <Button onClick={lock}>{t('security.lockNow')}</Button>}
        <Button variant="ghost" onClick={() => setExplain(true)}>{t('security.whatPinProtects')}</Button>
      </div>

      <ChangePinDialog open={changeOpen} requireCurrent={hasPin} onClose={() => setChangeOpen(false)}
        onDone={async () => { await refreshHasPin(); await update({ lockEnabled: true }); setChangeOpen(false) }} />

      <Modal open={explain} title={t('security.whatPinProtects')} onClose={() => setExplain(false)}
        footer={<Button onClick={() => setExplain(false)}>{t('common.close')}</Button>}>
        <div className="space-y-3 text-sm">
          <p><b>{t('security.protectsTitle')}</b> {t('security.protects')}</p>
          <p><b>{t('security.notProtectsTitle')}</b> {t('security.notProtects')}</p>
          <p>{t('security.deviceEncryption')}</p>
        </div>
      </Modal>
    </section>
  )
}

function ChangePinDialog({ open, requireCurrent, onClose, onDone }: { open: boolean; requireCurrent: boolean; onClose: () => void; onDone: () => Promise<void> }) {
  const { t } = useTranslation()
  const [current, setCurrent] = useState('')
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [error, setError] = useState('')
  const reset = () => { setCurrent(''); setPin(''); setPin2(''); setError('') }
  const save = async () => {
    if (requireCurrent) {
      const r = await repos.security.verify(current)
      if (!r.ok) return setError(r.lockedUntil ? t('pin.waitSeconds', { count: Math.ceil((r.lockedUntil - Date.now()) / 1000) }) : t('security.currentWrong'))
    }
    if (!isValidPin(pin)) return setError(t('setup.pinInvalid'))
    if (pin !== pin2) return setError(t('setup.pinMismatch'))
    await repos.security.setPin(pin)
    reset()
    await onDone()
  }
  const field = (label: string, v: string, set: (s: string) => void, auto: string) => (
    <label className="label">{label}
      <input type="password" inputMode="numeric" pattern="\d*" maxLength={8} className="input mt-1 tracking-widest" value={v}
        autoComplete={auto} onChange={(e) => { set(e.target.value.replace(/\D/g, '')); setError('') }} />
    </label>
  )
  return (
    <Modal open={open} title={requireCurrent ? t('security.changePin') : t('security.createPin')} onClose={() => { reset(); onClose() }}
      footer={<><Button onClick={() => { reset(); onClose() }}>{t('common.cancel')}</Button><Button variant="primary" onClick={() => void save()}>{t('common.save')}</Button></>}>
      <div className="space-y-3">
        {requireCurrent && field(t('security.currentPin'), current, setCurrent, 'current-password')}
        {field(t('security.newPin'), pin, setPin, 'new-password')}
        {field(t('setup.confirmPin'), pin2, setPin2, 'new-password')}
        {error && <p role="alert" className="text-alert">{error}</p>}
      </div>
    </Modal>
  )
}
