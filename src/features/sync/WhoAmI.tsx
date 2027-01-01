import { useTranslation } from 'react-i18next'
import { useSync } from '../../data/sync'
import { useSettings } from '../../stores/settingsStore'
import { useDevice } from '../../ui/useDevice'
import { useFormat } from '../../ui/hooks'

/** Who uses this device (1.67, Joker): name and role, team and its lead, as the server says. Offline, only what the device knows. */
export function WhoAmI() {
  const { t } = useTranslation()
  const f = useFormat()
  const on = useSettings((s) => s.settings.syncOn)
  const { tech, owner } = useDevice()
  const { phone, team, allTeams, leads = [], teams = [] } = useSync()
  const name = (on && phone) || owner?.name
  if (!name) return null
  const list = (a: string[]) => new Intl.ListFormat(f.locale).format(a)
  return (
    <div className="card space-y-1 !py-3" data-testid="who-am-i">
      <p className="flex flex-wrap items-center gap-2"><b className="min-w-0 break-words text-lg leading-snug">{name}</b>
        <span className="chip chip-ok">{t(`people.roles.${tech ? 'technician' : allTeams ? 'manager' : 'area_lead'}`)}</span></p>
      {on && (allTeams
        ? teams.length ? teams.map((x) => <p key={x.name} className="text-sm text-muted">{t('sync.team', { team: x.name })} · {x.leads.length ? t('sync.lead', { name: list(x.leads) }) : t('sync.noLead')}</p>)
          : <p className="text-sm text-muted">{t('sync.every')}</p>
        : <p className="text-sm text-muted">{[t('sync.team', { team: team ?? t('sync.noTeam') }), tech && (leads.length ? t('sync.lead', { name: list(leads) }) : t('sync.noLead'))].filter(Boolean).join(' · ')}</p>)}
    </div>
  )
}
