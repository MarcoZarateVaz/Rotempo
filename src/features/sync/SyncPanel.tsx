import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { askServer, syncNow, useSync } from '../../data/sync'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { SpinnerIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'
import { SyncNotice } from './SyncNotice'

/** Settings: automatic sync with the lead, one button. The code is asked for only the first time. */
export function SyncPanel() {
  const { t } = useTranslation()
  const f = useFormat()
  const { settings, update } = useSettings()
  const { busy, lastAt, offline } = useSync()
  const [asking, setAsking] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const on = !!settings.syncOn
  const role = settings.deviceRole === 'tech' ? 'tech' : 'lead'

  const turnOn = async (typed?: string) => {
    setError('')
    setChecking(true)
    const mine = typed ?? settings.syncCode
    const who = await askServer(mine)
    setChecking(false)
    if (who === 'none') return setError(t('sync.none'))
    if (who === 'unknown') { setAsking(true); if (mine) setError(t('sync.badCode')); return }
    if (who.role !== role) { setAsking(true); return setError(t(`sync.wrongRole.${who.role}`, { name: who.name })) }
    await update({ syncOn: true, syncCode: mine })
    setAsking(false)
    setCode('')
  }

  return (
    <section className="card space-y-3" aria-labelledby="sync-h">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0 max-w-prose">
          <h2 id="sync-h" className="font-semibold">{t('sync.title')}</h2>
          <p className="text-sm">{on ? t('sync.on') : t('sync.off')}</p>
        </div>
        {on ? <Button mutates onClick={() => void update({ syncOn: false })}>{t('sync.turnOff')}</Button>
          : !asking && <Button variant="primary" mutates disabled={checking} icon={checking ? SpinnerIcon : undefined} onClick={() => void turnOn()}>{t('sync.turnOn')}</Button>}
      </div>
      <p className="text-sm text-muted">{t(role === 'tech' ? 'sync.helpTech' : 'sync.helpLead')}</p>
      {on && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="mr-auto text-sm">{offline ? t('sync.offline') : lastAt ? t('sync.last', { time: f.time(lastAt) }) : ''}</p>
          <Button disabled={busy} icon={busy ? SpinnerIcon : undefined} onClick={() => void syncNow({ ask: true })}>{t('sync.now')}</Button>
        </div>
      )}
      <SyncNotice />
      {!on && asking && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (code.trim()) void turnOn(code.trim()) }}>
          <label className="label block">{t('sync.code')}
            <input className="input mt-1 font-mono uppercase" value={code} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXXX-XXXXX-XXXXX-XXXXX" onChange={(e) => { setCode(e.target.value); setError('') }} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => { setAsking(false); setError('') }}>{t('common.cancel')}</Button>
            <Button type="submit" variant="primary" mutates disabled={checking || !code.trim()} icon={checking ? SpinnerIcon : undefined}>{t('sync.connect')}</Button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
    </section>
  )
}
