import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSync } from '../../data/sync'
import { useSettings } from '../../stores/settingsStore'
import { useDevice } from '../../ui/useDevice'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { Mode } from './SyncPanel'

/** The teams a technician can help: the others of the server. None without sync. */
export function useOtherTeams() {
  const { tech } = useDevice()
  const on = useSettings((s) => s.settings.syncOn)
  const { team, teams = [] } = useSync()
  return tech && on ? teams.filter((x) => x.name.toLowerCase() !== team?.toLowerCase()) : []
}

/**
 * Helping another team is the exception (1.67, Joker): a job goes to one's own team unless this is used.
 * `value`: the team it helps now, and then it can go back to one's own.
 */
export function HelpTeamDialog({ open, value: helped, submit, onClose, onPick }: { open: boolean; value?: string; submit: string; onClose: () => void; onPick: (team?: string) => void }) {
  const { t } = useTranslation()
  const known = useOtherTeams()
  // As the server writes it now: only its capitals may have changed.
  const value = helped && (known.find((x) => x.name.toLowerCase() === helped.toLowerCase())?.name ?? helped)
  // The team it helps stays in the list, also if the server no longer has it.
  const teams = !value || known.some((x) => x.name === value) ? known : [...known, { name: value, leads: [] }]
  const mine = useSync((s) => s.team)
  const [picked, setPicked] = useState<string | null>()
  const now = picked === undefined ? value : picked ?? undefined
  const close = () => { setPicked(undefined); onClose() }
  return (
    <Modal open={open} title={t('help.title')} onClose={close}
      footer={<>
        <Button onClick={close}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={now === value} onClick={() => { close(); onPick(now) }}>{submit}</Button>
      </>}>
      <div className="space-y-3">
        <p className="text-sm text-muted">{t('help.about')}</p>
        <div role="group" aria-label={t('help.title')} className="space-y-2">
          {value && <Mode on={!now} title={t('help.mine')} help={mine ?? t('sync.noTeam')} onClick={() => setPicked(null)} />}
          {teams.map((x) => <Mode key={x.name} on={now === x.name} title={x.name} help={x.leads.length ? t('sync.lead', { name: x.leads.join(', ') }) : t('sync.noLead')} onClick={() => setPicked(x.name)} />)}
        </div>
      </div>
    </Modal>
  )
}
