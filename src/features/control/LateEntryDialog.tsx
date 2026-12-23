import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Job, TimeEntry } from '../../domain/types'
import { afterLimit, entryLimit } from '../../domain/lateEntry'
import { isOvernight, isWorkDay, shiftDay, shiftStartOn } from '../../domain/schedule'
import { addDays, formatHours, fromLocalInput, MS_MIN, toLocalInput } from '../../domain/time'
import { effectiveMs } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { WeekdayHint } from '../../ui/WeekdayHint'
import { CheckIcon } from '../../ui/icons'
import { punch } from '../punch/guard'

/**
 * A punch in they forgot (1.45): the hour they really started today, and the time runs from there.
 * With `mine`, they are already in on this job and only the hour of that punch in is corrected.
 */
export function LateEntryDialog({ ownerId, job, stageId, where, mine, today, jobs, onClose }: {
  ownerId: string; job: Job; stageId?: string; /** Job and stage, as text. */ where: string
  mine?: TimeEntry; /** Their sessions that touch today, on any job. */ today: TimeEntry[]; jobs: Job[]; onClose: () => void
}) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const now = useNow(1000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const limit = entryLimit(today, now, mine?.id)
  // A first guess: where their last session ended, or the start of the shift.
  const [time, setTime] = useState(() => {
    const day = shiftDay(now, schedule)
    const start = isWorkDay(day, schedule) ? shiftStartOn(day, schedule) : now
    return toLocalInput(mine?.startAt ?? Math.min(now, Math.max(start, limit?.at ?? 0))).slice(11)
  })
  const [saving, setSaving] = useState(false)

  let typed = fromLocalInput(`${toLocalInput(now).slice(0, 10)}T${time}`)
  // After midnight on a night shift, 22:00 was yesterday.
  if (isOvernight(schedule) && typed > now) typed = addDays(typed, -1)
  const at = typed > now ? undefined : afterLimit(typed, limit)
  const ok = at !== undefined && !Number.isNaN(at)
  const unchanged = !!mine && toLocalInput(mine.startAt).slice(11) === time

  const other = limit && jobs.find((j) => j.id === limit.entry.jobId)
  const otherName = other ? other.orderNumber || names.jobTitle(other) : t('lateIn.anotherJob')
  const running = limit?.entry.endAt === undefined
  const problem = Number.isNaN(typed) ? undefined
    : typed > now ? t('guard.badIn')
    : !ok && limit ? t(running ? 'lateIn.running' : 'lateIn.taken', { job: otherName, time: f.time(running ? limit.at - MS_MIN : limit.at) })
    : undefined

  const save = async () => {
    if (!ok || saving) return
    setSaving(true)
    try {
      if (mine ? await punch.moveIn(mine, at) : await punch.in([ownerId], job.id, { stageId, at })) onClose()
    } finally { setSaving(false) }
  }

  return (
    <Modal sheet open title={t(mine ? 'lateIn.fixTitle' : 'lateIn.title')} onClose={onClose}
      footer={<>
        <Button big onClick={onClose}>{t('common.cancel')}</Button>
        <Button big mutates variant="go" icon={CheckIcon} disabled={!ok || unchanged || saving} onClick={() => void save()}>
          {ok ? t(mine ? 'lateIn.fixAt' : 'lateIn.inAt', { time: f.time(at) }) : t('punch.in')}
        </Button>
      </>}>
      <div className="space-y-3">
        <p className="font-semibold">{where}</p>
        <label className="label block">{t('punch.inAt')}
          <input type="time" className="input mt-1 text-lg" value={time} onChange={(e) => setTime(e.target.value)} />
          {!Number.isNaN(typed) && <WeekdayHint value={toLocalInput(typed)} />}
        </label>
        {problem && <p role="alert" className="text-sm text-alert">{problem}</p>}
        {ok && <p data-testid="late-in-total">{t('lateIn.soFar', { hours: formatHours(effectiveMs({ startAt: at, overtime: mine?.overtime, personId: ownerId }, now, schedule), f.locale) })}</p>}
        {ok && limit && running && <p className="text-sm text-muted">{t('lateIn.leaves', { job: otherName, time: f.time(at) })}</p>}
      </div>
    </Modal>
  )
}
