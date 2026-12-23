import { useState } from 'react'
import { NextChevronIcon, PrevIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { addDays, dayKey, startOfWeek, formatHours } from '../../domain/time'
import { buildTimesheet } from '../../domain/timesheet'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { HoursTabs } from '../team/HoursTabs'

/**
 * Weekly hours of ONE person (1.40, Joker: "por persona"): one card per day with the jobs they worked,
 * in and out, hours and overtime. Waiting time of the jobs (no person) is not shown here.
 * A technician's phone shows its owner; the lead's phone picks the person.
 * Only time inside the schedule counts; overtime-marked sessions add extra hours.
 */
export function TimesheetPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const now = useNow(30_000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  // From the team's week: that person, that week.
  const [search] = useSearchParams()
  const [weekStart, setWeekStart] = useState(() => startOfWeek(Number(search.get('week')) || Date.now()))
  const owner = useSettings((s) => (s.settings.deviceRole === 'tech' ? s.settings.ownerPersonId : undefined))
  const [picked, setPicked] = useState(() => search.get('person') ?? '')
  const weekEnd = addDays(weekStart, 7)
  const data = useLiveQuery(async () => ({
    entries: (await db.timeEntries.where('startAt').below(addDays(weekEnd, 1)).toArray()).filter((e) => !e.deletedAt && e.kind === 'work' && (e.endAt ?? Date.now()) > weekStart),
    jobs: await db.jobs.toArray(),
    people: (await db.people.toArray()).filter((p) => !p.deletedAt).sort((a, b) => a.name.localeCompare(b.name)),
  }), [weekStart, weekEnd])
  if (!data) return null
  // People with time this week first, then the active ones; the first technician opens by default.
  const withTime = new Set(data.entries.map((e) => e.personId))
  const people = data.people.filter((p) => p.active || withTime.has(p.id))
  const personId = owner ?? (picked || ((people.find((p) => withTime.has(p.id) && p.role === 'technician') ?? people.find((p) => withTime.has(p.id)) ?? people[0])?.id ?? ''))
  const rows = buildTimesheet(data.entries.filter((e) => e.personId === personId), weekStart, weekEnd, now, () => false, schedule)
    .filter((r) => r.personId === personId)
  const jobs = new Map(data.jobs.map((j) => [j.id, j]))
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
    // Days still to come have nothing to show (1.50).
    .filter((d) => d <= now || rows.some((r) => r.day === dayKey(d)))
  const sum = (k: 'workMs' | 'extraMs', list = rows) => list.reduce((a, r) => a + r[k], 0)
  const hrs = (ms: number) => formatHours(ms, f.locale)

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{t('timesheet.title')}</h1>
      {!owner && <HoursTabs />}
      <div className="flex flex-wrap items-center gap-2">
        <Button className="px-2.5" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label={t('timesheet.prev')}><PrevIcon /></Button>
        <span className="flex-1 text-center text-sm font-medium sm:flex-none sm:min-w-48">{f.weekday(weekStart)} – {f.weekday(addDays(weekStart, 6))}</span>
        <Button className="px-2.5" disabled={weekEnd > now} onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label={t('timesheet.next')}><NextChevronIcon /></Button>
        <Button onClick={() => setWeekStart(startOfWeek(Date.now()))}>{t('timesheet.thisWeek')}</Button>
      </div>
      {!owner && (
        <label className="label max-w-xs">{t('timesheet.person')}
          <select className="input mt-1" value={personId} onChange={(e) => setPicked(e.target.value)}>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div className="card"><p className="text-xs uppercase text-muted">{t('timesheet.weekWork')}</p><p className="text-2xl font-bold tabular-nums">{hrs(sum('workMs'))}</p></div>
        <div className="card"><p className="text-xs uppercase text-muted">{t('timesheet.weekExtra')}</p><p className="text-2xl font-bold tabular-nums">{hrs(sum('extraMs'))}</p></div>
      </div>
      <ol className="space-y-2" aria-label={t('timesheet.days')}>
        {days.map((d) => {
          const list = rows.filter((r) => r.day === dayKey(d))
          return (
            <li key={d} className={`card !py-3 ${list.length ? '' : 'opacity-70'}`}>
              <div className="flex items-baseline gap-2">
                <h2 className="mr-auto font-semibold">{f.weekday(d)}</h2>
                {list.length ? (
                  <span className="font-bold tabular-nums">{hrs(sum('workMs', list))}{sum('extraMs', list) > 0 && <span className="ml-2 text-sm font-normal text-warn">+{hrs(sum('extraMs', list))} {t('timesheet.extra').toLowerCase()}</span>}</span>
                ) : <span className="text-sm text-muted">{t('timesheet.noHours')}</span>}
              </div>
              {list.length > 0 && (
                <ul className="mt-2 divide-y divide-border">
                  {list.map((r) => {
                    const job = jobs.get(r.jobId)
                    return (
                      <li key={r.jobId} className="flex flex-wrap items-baseline gap-x-3 py-2 text-sm">
                        <span className="w-full">{job ? <Link className="underline-offset-2 hover:underline" to={`/admin/jobs/${job.id}`}>{[job.orderNumber, names.jobTitle(job)].filter(Boolean).join(' · ')}</Link> : '—'}</span>
                        <span className="mr-auto tabular-nums text-muted">{f.time(r.firstStart)} – {f.time(r.lastEnd)}</span>
                        <span className="w-24 text-right tabular-nums">{hrs(r.workMs)}{r.extraMs > 0 && <span className="block text-warn">+{hrs(r.extraMs)}</span>}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
      <p className="text-sm text-muted">{t('timesheet.help')}</p>
    </div>
  )
}
