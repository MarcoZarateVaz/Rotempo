import { useState } from 'react'
import { NextChevronIcon, PrevIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { addDays, dayKey, startOfWeek, formatHours } from '../../domain/time'
import { buildTimesheet } from '../../domain/timesheet'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'

/**
 * Weekly hours sheet (like a payroll time card): hours per day, person and job.
 * Only time inside the schedule counts; overtime-marked sessions add extra hours.
 */
export function TimesheetPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const now = useNow(30_000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [weekStart, setWeekStart] = useState(() => startOfWeek(Date.now()))
  // A technician's phone opens on their own hours.
  const owner = useSettings((s) => (s.settings.deviceRole === 'tech' ? s.settings.ownerPersonId : undefined))
  const [personId, setPersonId] = useState(owner ?? '')
  const weekEnd = addDays(weekStart, 7)
  const data = useLiveQuery(async () => ({
    entries: (await db.timeEntries.where('startAt').below(weekEnd).toArray()).filter((e) => !e.deletedAt && (e.endAt ?? Date.now()) > weekStart),
    reasons: await db.pauseReasons.toArray(),
    jobs: await db.jobs.toArray(),
    people: (await db.people.toArray()).filter((p) => !p.deletedAt).sort((a, b) => a.name.localeCompare(b.name)),
  }), [weekStart, weekEnd])
  if (!data) return null
  const cat = new Map(data.reasons.map((r) => [r.id, r.category]))
  const all = buildTimesheet(data.entries, weekStart, weekEnd, now, (e) => cat.get(e.pauseReasonId ?? '') !== 'nonWorking', schedule)
  // With a person picked, show only their punches (job waiting time has no person).
  const rows = personId ? all.filter((r) => r.personId === personId) : all
  const jobs = new Map(data.jobs.map((j) => [j.id, j]))
  const person = (id?: string) => data.people.find((p) => p.id === id)?.name ?? ''
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const sum = (k: 'workMs' | 'extraMs' | 'waitMs', list = rows) => list.reduce((a, r) => a + r[k], 0)
  const hrs = (ms: number) => (ms ? formatHours(ms, f.locale) : '')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold tracking-tight">{t('timesheet.title')}</h1>
        <Button className="px-2.5" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label={t('timesheet.prev')}><PrevIcon /></Button>
        <span className="min-w-48 text-center font-mono text-sm font-medium">{f.date(weekStart)} – {f.date(addDays(weekStart, 6))}</span>
        <Button className="px-2.5" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label={t('timesheet.next')}><NextChevronIcon /></Button>
        <Button onClick={() => setWeekStart(startOfWeek(Date.now()))}>{t('timesheet.thisWeek')}</Button>
      </div>
      <label className="label max-w-xs">{t('timesheet.person')}
        <select className="input mt-1" value={personId} onChange={(e) => setPersonId(e.target.value)}>
          <option value="">{t('timesheet.allPeople')}</option>
          {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-3 gap-3">
        <div className="card"><p className="text-xs uppercase text-muted">{t('timesheet.weekWork')}</p><p className="text-2xl font-bold tabular-nums">{formatHours(sum('workMs'), f.locale)}</p></div>
        <div className="card"><p className="text-xs uppercase text-muted">{t('timesheet.weekExtra')}</p><p className="text-2xl font-bold tabular-nums">{formatHours(sum('extraMs'), f.locale)}</p></div>
        <div className="card"><p className="text-xs uppercase text-muted">{t('timesheet.weekWait')}</p><p className="text-2xl font-bold tabular-nums">{formatHours(sum('waitMs'), f.locale)}</p></div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th className="py-2 pr-2">{t('timesheet.day')}</th>
              <th className="py-2 pr-2">{t('timesheet.person')}</th>
              <th className="py-2 pr-2">{t('timesheet.job')}</th>
              <th className="py-2 pr-2">{t('timesheet.inOut')}</th>
              <th className="py-2 pr-2 text-right">{t('timesheet.hours')}</th>
              <th className="py-2 pr-2 text-right">{t('timesheet.extra')}</th>
              <th className="py-2 text-right">{t('timesheet.wait')}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => {
              const key = dayKey(d)
              const list = rows.filter((r) => r.day === key)
              return [
                ...list.map((r, i) => {
                  const job = jobs.get(r.jobId)
                  return (
                    <tr key={`${key}-${r.personId ?? ''}-${r.jobId}`} className="border-b border-border/50">
                      <td className="py-2 pr-2 font-medium">{i === 0 ? f.weekday(d) : ''}</td>
                      <td className="py-2 pr-2">{r.personId ? person(r.personId) : <span className="text-muted">{t('timesheet.jobWaiting')}</span>}</td>
                      <td className="py-2 pr-2">{job ? <Link className="underline-offset-2 hover:underline" to={`/admin/jobs/${job.id}`}>{names.jobTitle(job)}{job.orderNumber ? ` · ${job.orderNumber}` : ''}</Link> : '—'}</td>
                      <td className="py-2 pr-2 tabular-nums">{f.time(r.firstStart)} – {f.time(r.lastEnd)}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{hrs(r.workMs)}</td>
                      <td className="py-2 pr-2 text-right tabular-nums text-warn">{hrs(r.extraMs)}</td>
                      <td className="py-2 text-right tabular-nums text-muted">{hrs(r.waitMs)}</td>
                    </tr>
                  )
                }),
                <tr key={`${key}-total`} className="border-b-2 border-border bg-surface-2">
                  <td className="py-2 pr-2 font-medium">{list.length ? '' : f.weekday(d)}</td>
                  <td className="py-2 pr-2 text-muted" colSpan={3}>{list.length ? t('timesheet.dayTotal') : t('timesheet.noHours')}</td>
                  <td className="py-2 pr-2 text-right font-bold tabular-nums">{hrs(sum('workMs', list))}</td>
                  <td className="py-2 pr-2 text-right tabular-nums text-warn">{hrs(sum('extraMs', list))}</td>
                  <td className="py-2 text-right tabular-nums text-muted">{hrs(sum('waitMs', list))}</td>
                </tr>,
              ]
            })}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted">{t('timesheet.help')}</p>
    </div>
  )
}
