import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { formatHours, fromLocalInput, toLocalInput } from '../../domain/time'
import { useSettings } from '../../stores/settingsStore'
import { useFormat } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { PunchOutIcon, TimerIcon } from '../../ui/icons'
import { WeekdayHint } from '../../ui/WeekdayHint'
import { useGuard } from './guard'

/** The questions asked before a punch (see guard.ts). Mounted once, over any screen. */
export function PunchGuard() {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const shift = useSettings((s) => s.settings.workSchedule)
  const { ask, answer } = useGuard()
  const [at, setAt] = useState('')
  const [error, setError] = useState('')
  const entry = ask && ask.kind !== 'overtimeIn' ? ask.entry : undefined
  const info = useLiveQuery(async () => (entry ? { job: await db.jobs.get(entry.jobId), person: await db.people.get(entry.personId ?? '') } : undefined), [entry])
  useEffect(() => {
    setAt(ask?.kind === 'forgotten' && ask.suggested ? toLocalInput(ask.suggested) : '')
    setError('')
  }, [ask])

  const saveOut = () => {
    const when = fromLocalInput(at)
    if (!at || Number.isNaN(when)) return setError(t('guard.timeRequired'))
    if (when > Date.now() + 60_000) return setError(t('punch.futureTime'))
    if (when < entry!.startAt - 60_000) return setError(t('punch.beforeIn', { time: f.dateTime(entry!.startAt) }))
    answer(when)
  }
  const where = info?.job ? [names.jobTitle(info.job), info.job.orderNumber].filter(Boolean).join(' · ') : ''
  const hours = { start: shift.start, end: shift.end }

  return (
    <>
      <Modal sheet open={ask?.kind === 'forgotten'} title={t('guard.forgottenTitle')} onClose={() => answer(null)}
        footer={<>
          <Button big onClick={() => answer(null)}>{t('common.cancel')}</Button>
          <Button big variant="primary" icon={PunchOutIcon} onClick={saveOut}>{t('guard.saveOut')}</Button>
        </>}>
        {ask?.kind === 'forgotten' && (
          <div className="space-y-4">
            <p>{t('guard.forgottenText', { name: info?.person?.name ?? '', time: f.dateTime(ask.entry.startAt) })}</p>
            {where && <p className="text-sm text-muted">{where}</p>}
            <label className="label">{t('punch.outAt')}
              <input type="datetime-local" className="input mt-1" value={at} min={toLocalInput(ask.entry.startAt)} max={toLocalInput(Date.now())} onChange={(e) => { setAt(e.target.value); setError('') }} />
              <WeekdayHint value={at} />
              {ask.suggested && <span className="mt-1 block text-xs font-normal">{t('guard.suggested')}</span>}
            </label>
            {error && <p role="alert" className="text-alert">{error}</p>}
            <Button className="w-full" onClick={() => answer('working')}>{t('guard.stillWorking')}</Button>
          </div>
        )}
      </Modal>
      <Modal sheet open={ask?.kind === 'overtimeIn' || ask?.kind === 'overtimeOut'} title={t('guard.overtimeTitle')} onClose={() => answer(null)}
        footer={<>
          <Button big onClick={() => answer(null)}>{t('common.cancel')}</Button>
          <Button big onClick={() => answer(false)}>{t('guard.overtimeNo')}</Button>
          <Button big variant="primary" icon={TimerIcon} onClick={() => answer(true)}>{t('guard.overtimeYes')}</Button>
        </>}>
        <div className="space-y-2">
          <p>{ask?.kind === 'overtimeOut' ? t('guard.overtimeOutText', { ...hours, name: info?.person?.name ?? '', hours: formatHours(ask.ms, f.locale) }) : t('guard.overtimeInText', hours)}</p>
          <p className="text-sm text-muted">{t('guard.overtimeHelp')}</p>
        </div>
      </Modal>
    </>
  )
}
