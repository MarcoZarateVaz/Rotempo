import { useState } from 'react'
import { NextChevronIcon, PrevIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { addDays, dayKey, decimalHours, startOfWeek, formatHours } from '../../domain/time'
import { buildTimesheet, totalsByDay } from '../../domain/timesheet'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'

/** Weekly hours sheet (like a payroll time card): hours per day and per job. */
export function TimesheetPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const now = useNow(30_000)
  const [weekStart, setWeekStart] = useState(() => startOfWeek(Date.now()))
  const weekEnd = addDays(weekStart, 7)
  const data = useLiveQuery(async () => ({
    entries: (await db.timeEntries.where('startAt').below(weekEnd).toArray()).filter((e) => !e.deletedAt && (e.endAt ?? Date.now()) > weekStart),
    reasons: await db.pauseReasons.toArray(),
    jobs: await db.jobs.toArray(),
  }), [weekStart, weekEnd])
  if (!data) return null
  const cat = new Map(data.reasons.map((r) => [r.id, r.category]))
  const rows = buildTimesheet(data.entries, weekStart, weekEnd, now, (e) => cat.get(e.pauseReasonId ?? '') !== 'nonWorking')
  const totals = totalsByDay(rows)
  const jobs = new Map(data.jobs.map((j) => [j.id, j]))
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const weekWork = [...totals.values()].reduce((a, b) => a + b.workMs, 0)
  const weekWait = [...totals.values()].reduce((a, b) => a + b.waitMs, 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold tracking-tight">{t('timesheet.title')}</h1>
        <Button className="px-2.5" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label={t('timesheet.prev')}><PrevIcon /></Button>
        <span className="min-w-48 text-center font-mono text-sm font-medium">{f.date(weekStart)} – {f.date(addDays(weekStart, 6))}</span>
        <Button className="px-2.5" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label={t('timesheet.next')}><NextChevronIcon /></Button>
        <Button onClick={() => setWeekStart(startOfWeek(Date.now()))}>{t('timesheet.thisWeek')}</Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="card"><p className="text-xs uppercase text-muted">{t('timesheet.weekWork')}</p><p className="text-2xl font-bold tabular-nums">{f.number(decimalHours(weekWork))} h</p><p className="text-sm text-muted">{formatHours(weekWork, f.locale)}</p></div>
        <div className="card"><p className="text-xs uppercase text-muted">{t('timesheet.weekWait')}</p><p className="text-2xl font-bold tabular-nums">{f.number(decimalHours(weekWait))} h</p></div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th className="py-2 pr-2">{t('timesheet.day')}</th>
              <th className="py-2 pr-2">{t('timesheet.job')}</th>
              <th className="py-2 pr-2">{t('timesheet.inOut')}</th>
              <th className="py-2 pr-2 text-right">{t('timesheet.hours')}</th>
              <th className="py-2 text-right">{t('timesheet.wait')}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => {
              const key = dayKey(d)
              const list = rows.filter((r) => r.day === key)
              const tot = totals.get(key)
              return [
                ...list.map((r, i) => {
                  const job = jobs.get(r.jobId)
                  return (
                    <tr key={`${key}-${r.jobId}`} className="border-b border-border/50">
                      <td className="py-2 pr-2 font-medium">{i === 0 ? f.weekday(d) : ''}</td>
                      <td className="py-2 pr-2">{job ? <Link className="underline-offset-2 hover:underline" to={`/admin/jobs/${job.id}`}>{names.jobTitle(job)}{job.orderNumber ? ` · ${job.orderNumber}` : ''}</Link> : '—'}</td>
                      <td className="py-2 pr-2 tabular-nums">{f.time(r.firstStart)} – {f.time(r.lastEnd)}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{f.number(decimalHours(r.workMs))}</td>
                      <td className="py-2 text-right tabular-nums text-muted">{r.waitMs ? f.number(decimalHours(r.waitMs)) : ''}</td>
                    </tr>
                  )
                }),
                <tr key={`${key}-total`} className="border-b-2 border-border bg-surface-2">
                  <td className="py-2 pr-2 font-medium">{list.length ? '' : f.weekday(d)}</td>
                  <td className="py-2 pr-2 text-muted" colSpan={2}>{list.length ? t('timesheet.dayTotal') : t('timesheet.noHours')}</td>
                  <td className="py-2 pr-2 text-right font-bold tabular-nums">{f.number(decimalHours(tot?.workMs ?? 0))}</td>
                  <td className="py-2 text-right tabular-nums text-muted">{tot?.waitMs ? f.number(decimalHours(tot.waitMs)) : ''}</td>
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
