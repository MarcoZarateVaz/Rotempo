import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { useFormat } from '../../ui/hooks'
import { dailyHoursMs } from '../../domain/worktime'
import { holidayName } from '../../domain/companyHolidays'
import { localDayKey } from '../../domain/schedule'
import { formatHours } from '../../domain/time'
import { Collapsible } from '../../ui/Collapsible'
import { Button } from '../../ui/Button'
import { PlusIcon, XIcon } from '../../ui/icons'
import { WeekdayHint } from '../../ui/WeekdayHint'

/** Work schedule: only time inside it counts; overtime is added by hand on each stage. */
export function WorkPanel() {
  const { t } = useTranslation()
  const f = useFormat()
  const { settings, update } = useSettings()
  const s = settings.workSchedule
  const setS = (patch: Partial<typeof s>) => void update({ workSchedule: { ...s, ...patch } })
  // Monday-first week; label from a known Monday (2024-01-01).
  const days = [1, 2, 3, 4, 5, 6, 0]
  const [holiday, setHoliday] = useState('')
  const holidays = [...(s.holidays ?? [])].sort()
  const addHoliday = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(holiday)) return
    if (!holidays.includes(holiday)) setS({ holidays: [...holidays, holiday].sort() })
    setHoliday('')
  }
  const fmtDay = (key: string) => {
    const [y, m, d] = key.split('-').map(Number)
    return new Date(y!, m! - 1, d!).toLocaleDateString(f.locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  }
  const today = localDayKey(Date.now())
  const coming = holidays.filter((h) => h >= today)
  const past = holidays.filter((h) => h < today)
  const years = [...new Set(coming.map((h) => h.slice(0, 4)))]
  const dayLabel = (h: string) => {
    const name = holidayName(h)
    return name ? `${fmtDay(h)} · ${t(`schedule.holidayNames.${name}`)}` : fmtDay(h)
  }
  const dayList = (days: string[]) => (
    <ul className="flex flex-wrap gap-2">
      {days.map((h) => {
        const label = dayLabel(h)
        return (
          <li key={h} className="chip chip-neutral max-w-full gap-1 whitespace-normal pr-0.5">
            {label}
            <button type="button" className="grid min-h-8 min-w-8 place-items-center rounded hover:bg-surface-3"
              aria-label={`${t('common.delete')}: ${label}`} onClick={() => setS({ holidays: holidays.filter((x) => x !== h) })}>
              <XIcon size={14} aria-hidden />
            </button>
          </li>
        )
      })}
    </ul>
  )
  const dayName = (d: number) => new Date(2024, 0, d === 0 ? 7 : d).toLocaleDateString(f.locale, { weekday: 'short' })
  return (
    <section className="card space-y-4" aria-labelledby="work-h">
      <h2 id="work-h" className="font-semibold">{t('schedule.title')}</h2>
      <p className="text-sm text-muted">{t('schedule.help', { hours: formatHours(dailyHoursMs(s), f.locale) })}</p>
      <fieldset>
        <legend className="label mb-1">{t('schedule.workDays')}</legend>
        <div className="flex flex-wrap gap-2">
          {days.map((d) => (
            <label key={d} className={`min-h-11 min-w-14 inline-flex items-center justify-center gap-1 rounded-lg border px-2 ${s.workDays.includes(d) ? 'border-accent bg-accent text-on-accent' : 'border-border'}`}>
              <input type="checkbox" className="sr-only" checked={s.workDays.includes(d)}
                onChange={(e) => setS({ workDays: e.target.checked ? [...s.workDays, d].sort() : s.workDays.filter((x) => x !== d) })} />
              {dayName(d)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-4">
        {(['start', 'end', 'mealStart', 'mealEnd'] as const).map((k) => (
          <label key={k} className="label">{t(`schedule.${k}`)}
            <input type="time" className="input mt-1" value={s[k] ?? ''} onChange={(e) => setS({ [k]: e.target.value || undefined })} />
          </label>
        ))}
      </div>
      <Collapsible id="settings.holidays" title={t('schedule.holidays')} className="rounded-lg border border-border px-3 py-1"
        summary={coming[0] && t('schedule.nextHoliday', { day: dayLabel(coming[0]) })}>
        <div className="min-w-0 space-y-2 pb-2">
        <p className="text-sm text-muted">{t('schedule.holidaysHelp')}</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="label">{t('schedule.holidayDate')}
            <input type="date" className="input mt-1" value={holiday} onChange={(e) => setHoliday(e.target.value)} />
            <WeekdayHint value={holiday} />
          </label>
          <Button icon={PlusIcon} disabled={!holiday} onClick={addHoliday}>{t('schedule.addHoliday')}</Button>
        </div>
        {years.map((y) => (
          <div key={y} className="space-y-1">
            <h3 className="label">{y}</h3>
            {dayList(coming.filter((h) => h.startsWith(y)))}
          </div>
        ))}
        {past.length > 0 && (
          <details>
            <summary className="min-h-11 cursor-pointer content-center text-sm text-muted">{t('schedule.pastHolidays', { n: past.length })}</summary>
            {dayList(past)}
          </details>
        )}
        </div>
      </Collapsible>
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span>{t('schedule.wakeLock')}</span>
        <input type="checkbox" className="h-6 w-6" checked={settings.wakeLock} onChange={(e) => void update({ wakeLock: e.target.checked })} />
      </label>
    </section>
  )
}
