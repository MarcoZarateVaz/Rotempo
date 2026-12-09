import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { useFormat } from '../../ui/hooks'
import { dailyHoursMs } from '../../domain/worktime'
import { formatHours } from '../../domain/time'

/** Work schedule: only time inside it counts (plus marked overtime); also drives the forgotten punch-out alert. */
export function WorkPanel() {
  const { t } = useTranslation()
  const f = useFormat()
  const { settings, update } = useSettings()
  const s = settings.workSchedule
  const setS = (patch: Partial<typeof s>) => void update({ workSchedule: { ...s, ...patch } })
  // Monday-first week; label from a known Monday (2024-01-01).
  const days = [1, 2, 3, 4, 5, 6, 0]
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
      <label className="label max-w-xs">{t('schedule.longTimer')}
        <select className="input mt-1" value={settings.longTimerWarnMin} onChange={(e) => void update({ longTimerWarnMin: Number(e.target.value) })}>
          {[0, 60, 120, 240, 360, 480, 600].map((m) => <option key={m} value={m}>{m ? t('schedule.hours', { count: m / 60 }) : t('schedule.never')}</option>)}
        </select>
      </label>
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span>{t('schedule.wakeLock')}</span>
        <input type="checkbox" className="h-6 w-6" checked={settings.wakeLock} onChange={(e) => void update({ wakeLock: e.target.checked })} />
      </label>
    </section>
  )
}
