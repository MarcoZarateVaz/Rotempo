import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fromLocalInput, toLocalInput } from '../../domain/time'
import { useFormat } from '../../ui/hooks'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { PunchOutIcon } from '../../ui/icons'
import { WeekdayHint } from '../../ui/WeekdayHint'
import { useSettings } from '../../stores/settingsStore'
import { isForgotten, likelyOut } from '../../domain/worktime'
import { punch } from './guard'

interface Props {
  /** People to punch out with their names and when they punched in; null closes the dialog. */
  people: Array<{ id: string; name: string; since: number }> | null
  onClose: () => void
}

/** Punch people out now, or at an earlier time when someone forgot to punch out. */
export function PunchOutDialog({ people, onClose }: Props) {
  const { t } = useTranslation()
  const f = useFormat()
  const [at, setAt] = useState('')
  // The field shows minutes only; untouched it means "right now", to the second.
  const [initialAt, setInitialAt] = useState('')
  const [error, setError] = useState('')
  const open = !!people?.length
  const since = Math.max(0, ...(people ?? []).map((p) => p.since))
  const schedule = useSettings((s) => s.settings.workSchedule)
  // In since an earlier day: propose the end of that shift instead of now, or days would be counted.
  const forgotten = open && isForgotten({ startAt: since }, Date.now(), schedule)
  const suggested = forgotten ? likelyOut(since, schedule) : undefined
  useEffect(() => {
    if (!open) return
    const nowInput = toLocalInput(Date.now())
    setAt(forgotten ? (suggested ? toLocalInput(suggested) : '') : nowInput)
    setInitialAt(forgotten ? '' : nowInput)
    setError('')
  }, [open, forgotten, suggested])

  const save = async () => {
    if (!people?.length) return
    if (forgotten && !at) return setError(t('guard.timeRequired'))
    const when = !at || at === initialAt ? Date.now() : fromLocalInput(at)
    if (Number.isNaN(when) || when > Date.now() + 60_000) return setError(t('punch.futureTime'))
    if (when < since - 60_000) return setError(t('punch.beforeIn', { time: f.dateTime(since) }))
    if (await punch.outAt(people.map((p) => p.id), when)) onClose()
  }

  return (
    <Modal open={open} title={t('punch.punchOutTitle')} onClose={onClose}
      footer={<><Button big onClick={onClose}>{t('common.cancel')}</Button><Button big mutates variant="danger" icon={PunchOutIcon} onClick={() => void save()}>{t('punch.out')}</Button></>}>
      <div className="space-y-4">
        <ul className="space-y-1">
          {people?.map((p) => (
            <li key={p.id} className="flex flex-wrap items-baseline gap-x-2">
              <b className="font-semibold">{p.name}</b>
              <span className="text-sm text-muted">{t('punch.since', { time: f.dateTime(p.since) })}</span>
            </li>
          ))}
        </ul>
        <label className="label">{t('punch.outAt')}
          <input type="datetime-local" className="input mt-1" value={at} max={toLocalInput(Date.now())} onChange={(e) => setAt(e.target.value)} />
            <WeekdayHint value={at} />
          <span className="mt-1 block text-xs font-normal">{forgotten ? t(suggested ? 'guard.suggested' : 'guard.timeRequired') : t('punch.atHelp')}</span>
        </label>
        {error && <p role="alert" className="text-alert">{error}</p>}
      </div>
    </Modal>
  )
}
