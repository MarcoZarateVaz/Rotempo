import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '../../i18n'
import { useSettings } from '../../stores/settingsStore'
import { Logo } from '../../ui/Logo'
import { useLock } from '../../stores/lockStore'
import { repos } from '../../data/repositories'
import { isValidPin } from '../../security/crypto'
import { PinPad } from '../../ui/PinPad'
import { Button } from '../../ui/Button'
import { ImportBackupDialog } from '../backup/BackupDialogs'
import { ShieldIcon } from '../../ui/icons'
import { requestPersistence } from '../../domain/storage'
import { DeviceSetup } from '../device/DeviceSetup'

type Step = 'language' | 'device' | 'pin' | 'confirm' | 'backup'

/** First-run assistant: language, who uses the phone, PIN with confirmation, and how backups work. */
export function SetupWizard() {
  const { t } = useTranslation()
  const { settings, update } = useSettings()
  const refreshHasPin = useLock((s) => s.refreshHasPin)
  const unlock = useLock((s) => s.unlock)
  const [step, setStep] = useState<Step>('language')
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [error, setError] = useState('')
  const [importOpen, setImportOpen] = useState(false)

  const steps: Step[] = ['language', 'device', 'pin', 'confirm', 'backup']
  const idx = steps.indexOf(step)

  const finish = async () => {
    // Ask the browser not to clear our data when space runs low (called from the tap, as browsers require).
    void requestPersistence().catch(() => false)
    await update({ setupCompleted: true })
    await refreshHasPin()
    unlock()
  }

  return (
    <main className="mx-auto flex min-h-full max-w-lg flex-col gap-6 p-6">
      <div className="self-center"><Logo className="h-12" /></div>
      <p className="text-center text-sm text-muted" aria-live="polite">{t('setup.step', { n: idx + 1, total: steps.length })}</p>

      {step === 'language' && (
        <section className="flex flex-col gap-3">
          <h1 className="text-2xl font-bold">{t('setup.welcome')}</h1>
          <p>{t('setup.chooseLanguage')}</p>
          {LANGUAGES.map((l) => (
            <Button key={l} big variant={settings.language === l ? 'primary' : 'secondary'} lang={l} onClick={() => void update({ language: l })}>
              {t(`lang.${l}`)}
            </Button>
          ))}
          <Button big variant="primary" className="mt-4" onClick={() => setStep('device')}>{t('common.next')}</Button>
        </section>
      )}

      {step === 'device' && (
        <section className="flex flex-col gap-4">
          <h1 className="text-2xl font-bold">{t('device.question')}</h1>
          <DeviceSetup onDone={() => setStep('pin')} />
          <div><Button onClick={() => setStep('language')}>{t('common.back')}</Button></div>
        </section>
      )}

      {step === 'pin' && (
        <section className="flex flex-col gap-4">
          <h1 className="text-2xl font-bold">{t('setup.createPin')}</h1>
          <p className="text-sm text-muted">{t('setup.pinHelp')}</p>
          <PinPad value={pin} onChange={(v) => { setPin(v); setError('') }} label={t('setup.createPin')}
            onSubmit={(v) => (isValidPin(v) ? setStep('confirm') : setError(t('setup.pinInvalid')))} />
          {error && <p role="alert" className="text-center text-alert">{error}</p>}
          <div className="flex justify-between">
            <Button onClick={() => setStep('device')}>{t('common.back')}</Button>
            <Button variant="primary" disabled={!isValidPin(pin)} onClick={() => setStep('confirm')}>{t('common.next')}</Button>
          </div>
        </section>
      )}

      {step === 'confirm' && (
        <section className="flex flex-col gap-4">
          <h1 className="text-2xl font-bold">{t('setup.confirmPin')}</h1>
          <PinPad value={pin2} onChange={(v) => { setPin2(v); setError('') }} label={t('setup.confirmPin')}
            onSubmit={async (v) => {
              if (v !== pin) { setError(t('setup.pinMismatch')); setPin2(''); return }
              await repos.security.setPin(pin)
              setStep('backup')
            }} />
          {error && <p role="alert" className="text-center text-alert">{error}</p>}
          <div className="flex justify-between">
            <Button onClick={() => { setPin(''); setPin2(''); setStep('pin') }}>{t('common.back')}</Button>
            <Button variant="primary" disabled={pin2.length < 4} onClick={async () => {
              if (pin2 !== pin) { setError(t('setup.pinMismatch')); setPin2(''); return }
              await repos.security.setPin(pin)
              setStep('backup')
            }}>{t('common.next')}</Button>
          </div>
        </section>
      )}

      {step === 'backup' && (
        <section className="flex flex-col gap-4">
          <h1 className="flex items-center gap-2 text-2xl font-bold"><ShieldIcon /> {t('setup.backupTitle')}</h1>
          <ul className="list-disc space-y-2 pl-5">
            <li>{t('setup.backup1')}</li>
            <li>{t('setup.backup2')}</li>
            <li>{t('setup.backup3')}</li>
            <li>{t('setup.backup4')}</li>
          </ul>
          <Button big variant="primary" onClick={() => void finish()}>{t('setup.start')}</Button>
          <Button onClick={() => setImportOpen(true)}>{t('setup.restoreExisting')}</Button>
          <ImportBackupDialog open={importOpen} onClose={() => setImportOpen(false)} onRestored={() => void finish()} />
        </section>
      )}
    </main>
  )
}
