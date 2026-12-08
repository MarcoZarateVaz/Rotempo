import { useTranslation } from 'react-i18next'
import type { TimeEntry } from '../../domain/types'
import { useSettings } from '../../stores/settingsStore'
import { passedShiftEnd } from '../../domain/schedule'
import { formatHours } from '../../domain/time'
import { useFormat } from '../../ui/hooks'
import { Button } from '../../ui/Button'
import { AlertIcon } from '../../ui/icons'
import { repos } from '../../data/repositories'

/** Warns when a session has been running too long or past the end of the shift. */
export function TimerWarnings({ entry, now }: { entry: TimeEntry; now: number }) {
  const { t } = useTranslation()
  const { longTimerWarnMin, workSchedule } = useSettings((s) => s.settings)
  const f = useFormat()
  const running = now - entry.startAt
  const shiftEnd = passedShiftEnd(entry.startAt, now, workSchedule)
  const tooLong = longTimerWarnMin > 0 && running > longTimerWarnMin * 60_000
  if (!shiftEnd && !tooLong) return null
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border-2 border-accent bg-surface-2 p-4">
      <p className="flex items-start gap-2 font-semibold">
        <AlertIcon className="shrink-0 text-accent" />
        {shiftEnd ? t('timer.pastShift', { time: f.time(shiftEnd) }) : t('timer.tooLong', { duration: formatHours(running, f.locale) })}
      </p>
      {shiftEnd && (
        <Button big variant="primary" mutates onClick={() => void repos.timer.stop(entry.jobId, shiftEnd)}>
          {t('timer.cutAt', { time: f.time(shiftEnd) })}
        </Button>
      )}
    </div>
  )
}
