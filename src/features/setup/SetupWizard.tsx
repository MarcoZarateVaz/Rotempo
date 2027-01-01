import { useEffect, useRef, useState } from 'react'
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
import { saveDevice } from '../../data/device'
import { askServer, type ServerName } from '../../data/sync'
import { CodeForm } from '../sync/CodeForm'
import { Mode } from '../sync/SyncPanel'

type Step = 'language' | 'mode' | 'device' | 'pin' | 'confirm' | 'backup'

/** First-run assistant: language, how jobs are passed on (only where there is a sync server, 1.66), who uses the phone, PIN with confirmation, and how backups work. */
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

  const server = useRef<ReturnType<typeof askServer>>(undefined)
  const [hasServer, setHasServer] = useState(false)
  const [synced, setSynced] = useState(false)
  const [who, setWho] = useState<ServerName>()
  useEffect(() => { server.current ??= askServer(); void server.current.then((a) => setHasServer(a !== 'none')) }, [])
  const offline = async () => { setSynced(false); setWho(undefined); await update({ syncOn: false, syncCode: undefined }); setStep('device') }
  // The code says it all: whose phone it is, their job and their team.
  const connect = async (code: string) => {
    const me = await askServer(code)
    if (me === 'none') return t('sync.none')
    if (me === 'unknown') return t('sync.badCode')
    await saveDevice(me.role, me.name)
    await update({ syncOn: true, syncCode: code })
    setWho(me)
  }

  const steps: Step[] = ['language', ...(hasServer ? ['mode'] as const : []), ...(synced ? [] : ['device'] as const), 'pin', 'confirm', 'backup']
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
        <section className="swap-in flex flex-col gap-3">
          <h1 className="text-2xl font-bold">{t('setup.welcome')}</h1>
          <p>{t('setup.chooseLanguage')}</p>
          {LANGUAGES.map((l) => (
            <Button key={l} big aria-pressed={settings.language === l} className={settings.language === l ? '!border-ok !bg-ok/10 !font-semibold' : ''} lang={l} onClick={() => void update({ language: l })}>
              {t(`lang.${l}`)}
            </Button>
          ))}
          <Button big variant="primary" className="mt-4" onClick={async () => setStep((await server.current) === 'none' ? 'device' : 'mode')}>{t('common.next')}</Button>
        </section>
      )}

      {step === 'mode' && (
        <section className="swap-in flex flex-col gap-4">
          <h1 className="text-2xl font-bold">{t('setup.mode')}</h1>
          <Mode on={synced} title={t('sync.mode.on')} help={t('setup.syncedHelp')} onClick={() => setSynced(true)} />
          {synced && !who && <CodeForm onCode={connect} />}
          {synced && who && (
            <div role="status" className="mini-down card space-y-1">
              <p className="text-lg font-semibold">{who.name}</p>
              <p>{t(`people.roles.${who.all ? 'manager' : who.role === 'lead' ? 'area_lead' : 'technician'}`)}</p>
              <p className="text-sm text-muted">{who.all ? t('sync.every') : t('sync.team', { team: who.team ?? t('sync.noTeam') })}</p>
            </div>
          )}
          <Mode on={false} title={t('sync.mode.off')} help={t('sync.mode.offHelp')} onClick={() => void offline()} />
          <div className="flex justify-between">
            <Button onClick={() => setStep('language')}>{t('common.back')}</Button>
            {who && <Button variant="primary" onClick={() => setStep('pin')}>{t('common.next')}</Button>}
          </div>
        </section>
      )}

      {step === 'device' && (
        <section className="swap-in flex flex-col gap-4">
          <h1 className="text-2xl font-bold">{t('device.question')}</h1>
          <DeviceSetup onDone={() => setStep('pin')} />
          <div><Button onClick={() => setStep(hasServer ? 'mode' : 'language')}>{t('common.back')}</Button></div>
        </section>
      )}

      {step === 'pin' && (
        <section className="swap-in flex flex-col gap-4">
          <h1 className="text-2xl font-bold">{t('setup.createPin')}</h1>
          <p className="text-sm text-muted">{t('setup.pinHelp')}</p>
          <PinPad value={pin} onChange={(v) => { setPin(v); setError('') }} label={t('setup.createPin')}
            onSubmit={(v) => (isValidPin(v) ? setStep('confirm') : setError(t('setup.pinInvalid')))} />
          {error && <p role="alert" className="text-center text-alert">{error}</p>}
          <div className="flex justify-between">
            <Button onClick={() => setStep(synced ? 'mode' : 'device')}>{t('common.back')}</Button>
            <Button variant="primary" disabled={!isValidPin(pin)} onClick={() => setStep('confirm')}>{t('common.next')}</Button>
          </div>
        </section>
      )}

      {step === 'confirm' && (
        <section className="swap-in flex flex-col gap-4">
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
        <section className="swap-in flex flex-col gap-4">
          <h1 className="flex items-center gap-2 text-2xl font-bold"><ShieldIcon /> {t('setup.backupTitle')}</h1>
          <ul className="list-disc space-y-2 pl-5">
            <li>{t(synced ? 'sync.notOnlyHere' : 'setup.backup1')}</li>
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
