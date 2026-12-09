import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { decimalHours, formatHours } from '../../domain/time'
import { perPieceTotals, describe } from '../../domain/stats'
import { delayCauses, frequentFailures, warehouseErrors, weeklyWork } from '../../domain/insights'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { useSettings } from '../../stores/settingsStore'
import { BarList } from '../../ui/BarList'

/** Trends, average times, delay causes, warehouse errors and frequent failures. */
export function DashboardInsights() {
  const { t } = useTranslation()
  const f = useFormat()
  const now = useNow(60000)
  const names = useNames()
  const company = useSettings((s) => s.settings.dataMode === 'company')
  const schedule = useSettings((s) => s.settings.workSchedule)
  const data = useLiveQuery(async () => ({
    jobs: await db.jobs.toArray(),
    entries: await db.timeEntries.toArray(),
    reasons: await db.pauseReasons.toArray(),
    people: await db.people.toArray(),
    parts: await db.parts.toArray(),
    sheets: (await db.itemSheets.toArray()).filter((s) => s.phase === 'arrival'),
  }), [])
  if (!data || !names.ready) return null
  const hours = (ms: number) => `${f.number(decimalHours(ms), 1)} h`
  const weeks = weeklyWork(data.entries, now, 8, schedule).map((b) => ({ key: b.key, label: t('insights.weekOf', { date: f.date(Number(b.key)) }), value: b.value }))
  const nonWorking = new Set(data.reasons.filter((r) => r.category === 'nonWorking').map((r) => r.id))
  const delays = delayCauses(data.entries, now, (id) => nonWorking.has(id), now - 90 * 864e5, schedule).map((b) => ({ ...b, label: names.reason(b.key) }))
  const totals = perPieceTotals({ jobs: data.jobs, stages: [], entries: data.entries, people: data.people, schedule }, {}, now)
  const byType = new Map<string, number[]>()
  for (const r of totals) (byType.get(r.job.jobTypeId) ?? byType.set(r.job.jobTypeId, []).get(r.job.jobTypeId)!).push(r.perPiece)
  const avg = [...byType].map(([id, v]) => ({ key: id, label: `${names.jobType(id)} (n=${v.length})`, value: describe(v)?.median ?? 0 })).sort((a, b) => b.value - a.value)
  const wh = warehouseErrors(data.parts)
  const failures = frequentFailures(data.sheets).map((b) => ({ ...b, label: b.key }))
  return (
    <section aria-labelledby="ins-h" className="space-y-3">
      <h2 id="ins-h" className="text-lg font-semibold">{t('insights.title')}</h2>
      <div className="grid gap-3 lg:grid-cols-2">
        <BarList title={t('insights.weekly')} rows={weeks} format={hours} empty={t('insights.empty')} />
        <BarList title={t('insights.avgByType')} rows={avg} format={(v) => formatHours(v, f.locale)} empty={t('insights.emptyFinished')} />
        <BarList title={t('insights.delays')} rows={delays} format={hours} empty={t('insights.empty')} />
        {company && (
          <div className="space-y-3">
            <BarList title={t('insights.warehouse', { wrong: wh.wrong, total: wh.total })} rows={wh.reasons.map((b) => ({ ...b, label: b.key }))} format={(v) => f.number(v)} empty={t('insights.noWarehouseErrors')} />
            {wh.waitMinutes > 0 && <p className="text-sm text-muted">{t('insights.partsWait', { hours: f.number(wh.waitMinutes / 60, 1) })}</p>}
          </div>
        )}
        {company && <BarList title={t('insights.failures')} rows={failures} format={(v) => f.number(v)} empty={t('insights.empty')} />}
      </div>
    </section>
  )
}
