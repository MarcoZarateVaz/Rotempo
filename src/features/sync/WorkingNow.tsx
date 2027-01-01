import { useTranslation } from 'react-i18next'
import type { Job } from '../../domain/types'
import { dayKey } from '../../domain/time'
import { useFormat, useNow } from '../../ui/hooks'

/** On the lead's phone: who was punched in on it when their phone last sent it. Only today: nobody stays in overnight. */
export function WorkingNow({ jobs }: { jobs: Job[] }) {
  const { t } = useTranslation()
  const f = useFormat()
  const today = dayKey(useNow(60_000))
  const on = jobs.flatMap((j) => Object.entries(j.sources ?? {}).map(([k, s]) => [`${j.id}|${k}`, s] as const)).filter(([, s]) => s.who && s.since && dayKey(s.since) === today)
  if (!on.length) return null
  return <span className="mt-1 block text-sm text-ok" data-testid="working-now">{on.map(([k, s]) => <span key={k} className="block">{t('sync.workingSince', { name: s.who, time: f.time(s.since!) })}</span>)}</span>
}
