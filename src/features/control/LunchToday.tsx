import { useTranslation } from 'react-i18next'
import { db } from '../../data/db'
import { markChanged } from '../../data/sendState'
import { shiftDay } from '../../domain/schedule'
import { dayKey } from '../../domain/time'
import { mealWindow } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'
import { useFormat } from '../../ui/hooks'
import { Button } from '../../ui/Button'
import { UtensilsIcon } from '../../ui/icons'

/**
 * "Hoy no tomé lunch" (1.57, Joker): the lunch break is not taken off the owner's time today. Only theirs and only
 * today; tomorrow it is taken off again by itself. Nothing to show on a day off or without a lunch break set.
 */
export function LunchToday({ ownerId, now }: { ownerId: string; now: number }) {
  const { t } = useTranslation()
  const f = useFormat()
  const schedule = useSettings((s) => s.settings.workSchedule)
  const today = shiftDay(now, schedule)
  const meal = mealWindow(today, { ...schedule, noLunch: undefined })
  if (!meal) return null
  const day = dayKey(today)
  const skipped = !!schedule.noLunch?.some((x) => x.day === day && x.personId === ownerId)

  const set = async (skip: boolean) => {
    const { settings, update } = useSettings.getState()
    const rest = (settings.workSchedule.noLunch ?? []).filter((x) => x.day !== day || x.personId !== ownerId)
    await update({ workSchedule: { ...settings.workSchedule, noLunch: skip ? [...rest, { day, personId: ownerId }] : rest } })
    // The hours of the jobs they were on at lunch are others now: one already sent has to go to the lead again.
    const jobs = (await db.timeEntries.where('personId').equals(ownerId).toArray())
      .filter((e) => !e.deletedAt && e.kind === 'work' && e.startAt < meal[1] && (e.endAt ?? Date.now()) > meal[0])
    for (const id of new Set(jobs.map((e) => e.jobId))) markChanged(id)
  }

  if (!skipped) return <Button mutates variant="ghost" icon={UtensilsIcon} className="self-center font-normal text-muted" onClick={() => void set(true)}>{t('lunch.skip')}</Button>
  return (
    <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 py-1 pl-4 pr-1 text-sm" data-testid="no-lunch">
      <p><b className="font-semibold">{t('lunch.skipped')}</b> {t('lunch.counts', { from: f.time(meal[0]), to: f.time(meal[1]) })}</p>
      <Button mutates variant="ghost" className="shrink-0" aria-label={t('lunch.undoLabel')} onClick={() => void set(false)}>{t('lunch.undo')}</Button>
    </div>
  )
}
