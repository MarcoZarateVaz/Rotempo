import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { addDays, formatHours, startOfWeek } from '../../domain/time'
import { teamsOf, teamWeek } from '../../domain/team'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { NextChevronIcon, PrevIcon } from '../../ui/icons'
import { HoursTabs } from './HoursTabs'

/** Everyone's week on the lead's phone (1.42): hours per day, and when each one last sent a job. */
export function TeamPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const now = useNow(60_000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [weekStart, setWeekStart] = useState(() => startOfWeek(Date.now()))
  const [team, setTeam] = useState('')
  const weekEnd = addDays(weekStart, 7)
  const data = useLiveQuery(async () => ({
    // One day more: the last night shift of the week ends on the next Monday.
    entries: (await db.timeEntries.where('startAt').below(addDays(weekEnd, 1)).toArray()).filter((e) => !e.deletedAt && (e.endAt ?? Date.now()) > weekStart),
    jobs: await db.jobs.toArray(),
    people: await db.people.toArray(),
  }), [weekStart, weekEnd])
  if (!data) return null
  const teams = teamsOf(data.people)
  const rows = teamWeek(data.people, data.entries, data.jobs, weekStart, now, schedule).filter((r) => !team || r.person.team?.trim() === team)
  const hrs = (ms: number) => formatHours(ms, f.locale)
  const letters = Array.from({ length: 7 }, (_, i) => new Date(addDays(weekStart, i)).toLocaleDateString(f.locale, { weekday: 'narrow' }))
  /** "8" or "7:30": seven of them fit on a phone. */
  const short = (ms: number) => { const m = Math.round(ms / 60_000); return m ? `${Math.floor(m / 60)}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''}` : '·' }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{t('timesheet.title')}</h1>
      <HoursTabs />
      <div className="flex flex-wrap items-center gap-2">
        <Button className="px-2.5" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label={t('timesheet.prev')}><PrevIcon /></Button>
        <span className="flex-1 text-center text-sm font-medium sm:min-w-48 sm:flex-none">{f.weekday(weekStart)} – {f.weekday(addDays(weekStart, 6))}</span>
        <Button className="px-2.5" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label={t('timesheet.next')}><NextChevronIcon /></Button>
        <Button onClick={() => setWeekStart(startOfWeek(Date.now()))}>{t('timesheet.thisWeek')}</Button>
      </div>
      {teams.length > 0 && (
        <label className="label max-w-xs">{t('people.team')}
          <select className="input mt-1" value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="">{t('common.all')}</option>
            {teams.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
      )}
      <p className="text-sm text-muted">{t('team.help')}</p>
      {!rows.length && <p className="card text-muted">{t('team.none')}</p>}
      <ul className="grid gap-2 lg:grid-cols-2" aria-label={t('team.title')}>
        {rows.map((r) => (
          <li key={r.person.id} className="card !py-3" data-testid="team-row">
            <div className="flex items-baseline gap-2">
              <Link to={`/admin/timesheet?person=${r.person.id}&week=${weekStart}`} className="mr-auto min-w-0 break-words font-semibold underline-offset-4 hover:underline">{r.person.name}</Link>
              {r.person.team && !team && <span className="shrink-0 text-xs text-muted">{r.person.team}</span>}
              <span className="shrink-0 font-bold tabular-nums">{hrs(r.workMs)}</span>
            </div>
            <ol className="mt-2 grid grid-cols-7 gap-1 text-center" aria-label={t('timesheet.days')}>
              {r.days.map((ms, i) => (
                <li key={i} aria-label={`${f.weekday(addDays(weekStart, i))}: ${ms ? hrs(ms) : t('timesheet.noHours')}`} className={`rounded-md py-1 ${ms ? 'bg-surface-3' : ''}`}>
                  <span aria-hidden className="block text-xs text-muted">{letters[i]}</span>
                  <span aria-hidden className={`block text-sm tabular-nums ${ms ? 'font-semibold' : 'text-muted'}`}>{short(ms)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-sm text-muted">
              {r.sentAt ? t('team.lastSent', { date: f.dateTime(r.sentAt) }) : t('team.neverSent')}
              {r.extraMs > 0 && <span className="text-warn"> · +{hrs(r.extraMs)} {t('timesheet.extra').toLowerCase()}</span>}
            </p>
            {r.going.length > 0 && <p className="text-sm text-muted">{t('team.going', { jobs: r.going.map((j) => j.orderNumber || names.jobTitle(j)).join(', ') })}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}
