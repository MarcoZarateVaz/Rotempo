import { useTranslation } from 'react-i18next'
import { useSync } from '../../data/sync'
import { useSettings } from '../../stores/settingsStore'

/** Sync is on and something needs a person. Without a connection it says nothing: it goes on by itself later. */
export function SyncNotice() {
  const { t } = useTranslation()
  const on = useSettings((s) => s.settings.syncOn)
  const tech = useSettings((s) => s.settings.deviceRole === 'tech')
  const problem = useSync((s) => s.problem)
  if (!on || !problem) return null
  return <p role="alert" className="notice notice-warn order-last basis-full text-sm" data-testid="sync-problem">{t(`sync.problem.${problem === 'failed' && tech ? 'notSent' : problem}`)}</p>
}
