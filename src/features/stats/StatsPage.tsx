import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { estimate, stageStats, totalStats, type Stat, type StatsFilter } from '../../domain/stats'
import { formatHours, MS_DAY } from '../../domain/time'
import { useFormat } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'

const PERIODS = [0, 30, 90, 180, 365] as const

/** Averages by type, model and stage + estimator (model + quantity = time with range). */
export function StatsPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const [typeId, setTypeId] = useState('')
  const [modelId, setModelId] = useState('')
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>(0)
  const [includeFlagged, setIncludeFlagged] = useState(false)
  const [qty, setQty] = useState(1)
  const input = useLiveQuery(async () => ({
    jobs: await db.jobs.toArray(), stages: await db.jobStages.toArray(), entries: await db.timeEntries.toArray(),
  }), [])
  const filter: StatsFilter = useMemo(() => ({
    jobTypeId: typeId || undefined, modelId: modelId || undefined, excludeFlagged: !includeFlagged,
    from: period ? Date.now() - period * MS_DAY : undefined,
  }), [typeId, modelId, period, includeFlagged])
  if (!input || !names.data) return null

  const total = totalStats(input, filter)
  const byStage = stageStats(input, filter)
  const types = names.data.jobTypes.filter((x) => !x.deletedAt)
  const models = names.data.models.filter((m) => !m.deletedAt && (!typeId || m.jobTypeId === typeId))
  const h = (ms: number) => formatHours(ms, f.locale)

  // Breakdown by model (when no model selected).
  const modelRows = !modelId ? models.map((m) => ({ m, s: totalStats(input, { ...filter, jobTypeId: m.jobTypeId, modelId: m.id }) })).filter((r) => r.s) : []
  const est = typeId ? estimate(input, typeId, modelId || undefined, qty) : null

  const statCells = (s: Stat) => (
    <>
      <td className="py-2 pr-2 text-right tabular-nums">{h(s.mean)}</td>
      <td className="py-2 pr-2 text-right tabular-nums">{h(s.median)}</td>
      <td className="py-2 pr-2 text-right tabular-nums">{h(s.min)}</td>
      <td className="py-2 pr-2 text-right tabular-nums">{h(s.max)}</td>
      <td className="py-2 text-right tabular-nums">{s.n}</td>
    </>
  )
  const head = (first: string) => (
    <thead><tr className="border-b border-border text-left text-muted">
      <th className="py-2 pr-2">{first}</th><th className="py-2 pr-2 text-right">{t('stats.mean')}</th><th className="py-2 pr-2 text-right">{t('stats.median')}</th>
      <th className="py-2 pr-2 text-right">{t('stats.min')}</th><th className="py-2 pr-2 text-right">{t('stats.max')}</th><th className="py-2 text-right">{t('stats.n')}</th>
    </tr></thead>
  )

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('stats.title')}</h1>
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="label">{t('jobs.type')}
          <select className="input mt-1" value={typeId} onChange={(e) => { setTypeId(e.target.value); setModelId('') }}>
            <option value="">{t('common.all')}</option>
            {types.map((x) => <option key={x.id} value={x.id}>{names.jobType(x.id)}</option>)}
          </select>
        </label>
        <label className="label">{t('jobs.model')}
          <select className="input mt-1" value={modelId} onChange={(e) => setModelId(e.target.value)}>
            <option value="">{t('common.all')}</option>
            {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="label">{t('stats.period')}
          <select className="input mt-1" value={period} onChange={(e) => setPeriod(Number(e.target.value) as typeof period)}>
            {PERIODS.map((p) => <option key={p} value={p}>{p ? t('stats.lastDays', { count: p }) : t('stats.allTime')}</option>)}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 self-end">
          <input type="checkbox" className="h-5 w-5" checked={includeFlagged} onChange={(e) => setIncludeFlagged(e.target.checked)} />
          {t('stats.includeFlagged')}
        </label>
      </div>

      <section className="card">
        <h2 className="mb-1 font-semibold">{t('stats.perPieceTotal')}</h2>
        <p className="mb-2 text-sm text-muted">{t('stats.totalHelp')}</p>
        {total ? (
          <table className="w-full text-sm">{head('')}<tbody><tr><td className="py-2 pr-2">{t('stats.allJobs')}</td>{statCells(total)}</tr></tbody></table>
        ) : <p className="text-muted">{t('stats.noData')}</p>}
      </section>

      {modelRows.length > 0 && (
        <section className="card overflow-x-auto">
          <h2 className="mb-2 font-semibold">{t('stats.byModel')}</h2>
          <table className="w-full min-w-[32rem] text-sm">{head(t('jobs.model'))}
            <tbody>{modelRows.map(({ m, s }) => <tr key={m.id} className="border-b border-border/50"><td className="py-2 pr-2">{names.jobType(m.jobTypeId)} · {m.name}</td>{statCells(s!)}</tr>)}</tbody>
          </table>
        </section>
      )}

      <section className="card overflow-x-auto">
        <h2 className="mb-1 font-semibold">{t('stats.byStage')}</h2>
        <p className="mb-2 text-sm text-muted">{t('stats.stageHelp')}</p>
        {byStage.size ? (
          <table className="w-full min-w-[32rem] text-sm">{head(t('sessions.stage'))}
            <tbody>
              {names.data.stages.filter((s) => byStage.has(s.id)).sort((a, b) => a.order - b.order).map((s) => (
                <tr key={s.id} className="border-b border-border/50"><td className="py-2 pr-2">{names.stage(s.id)}</td>{statCells(byStage.get(s.id)!)}</tr>
              ))}
            </tbody>
          </table>
        ) : <p className="text-muted">{t('stats.noData')}</p>}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">{t('stats.estimator')}</h2>
        {!typeId ? <p className="text-muted">{t('stats.pickType')}</p> : (
          <>
            <label className="label max-w-40">{t('jobs.quantity')}
              <input type="number" min={1} className="input mt-1" value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
            </label>
            {est && est.source !== 'none' ? (
              <div className="rounded-lg border-2 border-accent p-4">
                <p className="text-3xl font-bold tabular-nums">{h(est.estimate)}</p>
                <p>{t('stats.range', { low: h(est.low), high: h(est.high) })}</p>
                <p className="text-sm text-muted">{t(est.source === 'model' ? 'stats.basedOnModel' : 'stats.basedOnType', { count: est.basedOn })}</p>
              </div>
            ) : <p className="text-muted">{t('stats.noData')}</p>}
          </>
        )}
      </section>
    </div>
  )
}
