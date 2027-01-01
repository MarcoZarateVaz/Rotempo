import { useTranslation } from 'react-i18next'
import { useSync } from '../../data/sync'
import { useSettings } from '../../stores/settingsStore'
import { useDevice } from '../../ui/useDevice'
import { NextChevronIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'

/** Who uses this device (1.67, Joker): name and role, team and its lead, as the server says. Offline, only what the device knows. */
export function WhoAmI() {
  const { t } = useTranslation()
  const f = useFormat()
  const on = useSettings((s) => s.settings.syncOn)
  const { tech, owner } = useDevice()
  const { phone, team, allTeams, leads = [], techs, teams = [] } = useSync()
  const name = (on && phone) || owner?.name
  if (!name) return null
  const list = (a: string[]) => new Intl.ListFormat(f.locale).format(a)
  const techsLine = (a: string[]) => (a.length ? t('sync.techs', { names: list(a) }) : t('sync.noTechs'))
  return (
    <div className="card space-y-1 !py-3" data-testid="who-am-i">
      <p className="flex flex-wrap items-center gap-2"><b className="min-w-0 break-words text-lg leading-snug">{name}</b>
        <span className="chip chip-ok">{t(`people.roles.${tech ? 'technician' : allTeams ? 'manager' : 'area_lead'}`)}</span></p>
      {on && !allTeams && <p className="text-sm text-muted">{[t('sync.team', { team: team ?? t('sync.noTeam') }), tech && (leads.length ? t('sync.lead', { name: list(leads) }) : t('sync.noLead'))].filter(Boolean).join(' · ')}</p>}
      {on && !allTeams && !tech && techs && <p className="text-sm text-muted">{techsLine(techs)}</p>}
      {on && allTeams && !teams.length && <p className="text-sm text-muted">{t('sync.every')}</p>}
      {/* The manager: one row per lead, and touching it, their technicians. */}
      {on && allTeams && teams.length > 0 && (
        <ul className="divide-y divide-border" aria-label={t('sync.leads')}>
          {teams.map((x) => (
            <li key={x.name}><details className="group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1 break-words"><b className="block font-semibold leading-snug">{x.leads.length ? list(x.leads) : t('sync.noLead')}</b>
                  <span className="block text-sm text-muted">{t('sync.team', { team: x.name || t('sync.noTeam') })}</span></span>
                <NextChevronIcon size={18} aria-hidden className="shrink-0 text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" />
              </summary>
              <p className="pb-3 text-sm">{techsLine(x.techs ?? [])}</p>
            </details></li>
          ))}
        </ul>
      )}
    </div>
  )
}
