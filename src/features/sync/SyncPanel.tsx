import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { askServer, syncNow, useSync } from '../../data/sync'
import { useSettings } from '../../stores/settingsStore'
import { Button } from '../../ui/Button'
import { CheckCircleIcon, CircleIcon, SpinnerIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'
import { SyncNotice } from './SyncNotice'

/** Settings: the two ways of working, offline with files or synced through the server (1.65, Joker). The code is asked for only the first time. */
export function SyncPanel() {
  const { t } = useTranslation()
  const f = useFormat()
  const { settings, update } = useSettings()
  const { busy, lastAt, offline, phone, team, allTeams } = useSync()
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
      <h2 id="sync-h" className="font-semibold">{t('sync.title')}</h2>
      <div role="group" aria-labelledby="sync-h" className="space-y-2">
        <Mode on={!on} title={t('sync.mode.off')} help={t('sync.mode.offHelp')} onClick={() => { setAsking(false); setError(''); void update({ syncOn: false }) }} />
        <Mode on={on} busy={checking} title={t('sync.mode.on')} help={t(role === 'tech' ? 'sync.helpTech' : 'sync.helpLead')} onClick={() => { if (!on && !checking) void turnOn() }} />
      </div>
      {on && phone && <p className="text-sm">{t('sync.phone', { name: phone })}<br />{allTeams ? t('sync.allTeams') : t('sync.team', { team: team ?? t('sync.noTeam') })}</p>}
      {on && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="mr-auto text-sm">{offline ? t('sync.offline') : lastAt ? t('sync.last', { time: f.moment(lastAt) }) : ''}</p>
          <Button disabled={busy} icon={busy ? SpinnerIcon : undefined} onClick={() => void syncNow({ ask: true, all: true })}>{t('sync.now')}</Button>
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
            <Button type="submit" variant="primary" disabled={checking || !code.trim()} icon={checking ? SpinnerIcon : undefined}>{t('sync.connect')}</Button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
    </section>
  )
}

function Mode({ on, busy, title, help, onClick }: { on: boolean; busy?: boolean; title: string; help: string; onClick: () => void }) {
  const Icon = busy ? SpinnerIcon : on ? CheckCircleIcon : CircleIcon
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors ${on ? 'border-ok bg-surface-3' : 'border-border hover:bg-surface-3'}`}>
      <Icon size={22} aria-hidden className={`mt-0.5 shrink-0 ${on ? 'text-ok' : 'text-muted'}`} />
      <span className="min-w-0"><b className="block font-semibold">{title}</b><span className="block text-sm text-muted">{help}</span></span>
    </button>
  )
}
