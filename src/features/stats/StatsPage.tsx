import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import {
  crewStats, estimate, personStageStats, stageStats, totalStats, waitByReason, type Stat, type StatsFilter, type StatsInput,
} from '../../domain/stats'
import { formatHours, MS_DAY } from '../../domain/time'
import { useSettings } from '../../stores/settingsStore'
import { useFormat } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { ShopTabs } from '../shop/ShopTabs'
import { QuantityInput } from '../../ui/QuantityInput'

const PERIODS = [0, 30, 90, 180, 365] as const

/**
 * Averages by part type (head, spindle, chuck…) and model, by stage, by team size and by
 * person, plus waiting time and the estimator. Times are man-hours per piece unless a
 * column says "duration" (the team working side by side counts once).
 */
export function StatsPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [typeId, setTypeId] = useState('')
  const [modelId, setModelId] = useState('')
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>(0)
  const [includeFlagged, setIncludeFlagged] = useState(false)
  const [qty, setQty] = useState(1)
  const raw = useLiveQuery(async () => ({
    jobs: await db.jobs.toArray(), stages: await db.jobStages.toArray(), entries: await db.timeEntries.toArray(), people: await db.people.toArray(),
  }), [])
  const filter: StatsFilter = useMemo(() => ({
    jobTypeId: typeId || undefined, modelId: modelId || undefined, excludeFlagged: !includeFlagged,
    from: period ? Date.now() - period * MS_DAY : undefined,
  }), [typeId, modelId, period, includeFlagged])
  if (!raw || !names.data) return null
  const input: StatsInput = { ...raw, schedule }

  const h = (ms: number) => formatHours(ms, f.locale)
  const total = totalStats(input, filter)
  const byStage = stageStats(input, filter)
  const byCrew = crewStats(input, filter)
  const byPerson = personStageStats(input, filter)
  const waits = waitByReason(input, filter)
  const types = names.data.jobTypes.filter((x) => !x.deletedAt)
  const models = names.data.models.filter((m) => !m.deletedAt && (!typeId || m.jobTypeId === typeId))
  const stageTpls = names.data.stages.filter((s) => byStage.has(s.id)).sort((a, b) => a.order - b.order)
  const typeRows = !typeId ? types.map((x) => ({ id: x.id, label: names.jobType(x.id), s: totalStats(input, { ...filter, jobTypeId: x.id }) })).filter((r) => r.s) : []
  const modelRows = !modelId ? models.map((m) => ({ id: m.id, label: `${names.jobType(m.jobTypeId)} · ${m.name}`, s: totalStats(input, { ...filter, jobTypeId: m.jobTypeId, modelId: m.id }) })).filter((r) => r.s) : []
  const people = raw.people.filter((p) => byPerson.has(p.id)).sort((a, b) => a.name.localeCompare(b.name))
  const est = typeId ? estimate(input, typeId, modelId || undefined, qty) : null
  const scope = [typeId && names.jobType(typeId), modelId && names.model(modelId)].filter(Boolean).join(' · ') || t('stats.allTypes')

  const num = 'py-2 pr-2 text-right tabular-nums'
  const statCells = (s: Stat) => (
    <>
      <td className={num}>{h(s.mean)}</td>
      <td className={num}>{h(s.median)}</td>
      <td className={num}>{h(s.min)}</td>
      <td className={num}>{h(s.max)}</td>
      <td className="py-2 text-right tabular-nums">{s.n}</td>
    </>
  )
  const head = (first: string) => (
    <thead><tr className="border-b border-border text-left text-muted">
      <th className="py-2 pr-2">{first}</th><th className="py-2 pr-2 text-right">{t('stats.mean')}</th><th className="py-2 pr-2 text-right">{t('stats.median')}</th>
      <th className="py-2 pr-2 text-right">{t('stats.min')}</th><th className="py-2 pr-2 text-right">{t('stats.max')}</th><th className="py-2 text-right">{t('stats.n')}</th>
    </tr></thead>
  )
  const section = (title: string, help: string | null, body: ReactNode) => (
    <section className="card">
      <h2 className="mb-1 font-semibold">{title}</h2>
      {help && <p className="mb-2 text-sm text-muted">{help}</p>}
      <div className="scroll-x">{body}</div>
    </section>
  )
  const noData = <p className="text-muted">{t('stats.noData')}</p>

  return (
    <div className="space-y-4">
      <ShopTabs />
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
      <p className="text-sm text-muted">{t('stats.scope', { scope })} {t('stats.hoursHelp')}</p>

      {section(t('stats.perPieceTotal'), t('stats.totalHelp'), total ? (
        <table className="w-full min-w-[32rem] text-sm">{head('')}<tbody><tr><td className="py-2 pr-2">{scope}</td>{statCells(total)}</tr></tbody></table>
      ) : noData)}

      {typeRows.length > 0 && section(t('stats.byType'), null, (
        <table className="w-full min-w-[32rem] text-sm">{head(t('jobs.type'))}
          <tbody>{typeRows.map((r) => <tr key={r.id} className="border-b border-border/50"><td className="py-2 pr-2">{r.label}</td>{statCells(r.s!)}</tr>)}</tbody>
        </table>
      ))}

      {modelRows.length > 0 && section(t('stats.byModel'), null, (
        <table className="w-full min-w-[32rem] text-sm">{head(t('jobs.model'))}
          <tbody>{modelRows.map((r) => <tr key={r.id} className="border-b border-border/50"><td className="py-2 pr-2">{r.label}</td>{statCells(r.s!)}</tr>)}</tbody>
        </table>
      ))}

      {section(t('stats.byStage'), t('stats.stageHelp'), byStage.size ? (
        <table className="w-full min-w-[36rem] text-sm">
          <thead><tr className="border-b border-border text-left text-muted">
            <th className="py-2 pr-2">{t('sessions.stage')}</th>
            <th className="py-2 pr-2 text-right">{t('stats.elapsed')}</th>
            <th className="py-2 pr-2 text-right">{t('stats.manHours')}</th>
            <th className="py-2 pr-2 text-right">{t('stats.median')} HH</th>
            <th className="py-2 pr-2 text-right">{t('stats.crewAvg')}</th>
            <th className="py-2 text-right">{t('stats.n')}</th>
          </tr></thead>
          <tbody>
            {stageTpls.map((s) => {
              const st = byStage.get(s.id)!
              return (
                <tr key={s.id} className="border-b border-border/50">
                  <td className="py-2 pr-2">{names.stage(s.id)}</td>
                  <td className={num}>{h(st.elapsed.mean)}</td>
                  <td className={num}>{h(st.manHours.mean)}</td>
                  <td className={num}>{h(st.manHours.median)}</td>
                  <td className={num}>{f.number(st.crew, 1)}</td>
                  <td className="py-2 text-right tabular-nums">{st.manHours.n}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      ) : noData)}

      {section(t('stats.byCrew'), t('stats.crewHelp'), byCrew.size ? (
        <table className="w-full min-w-[32rem] text-sm">
          <thead><tr className="border-b border-border text-left text-muted">
            <th className="py-2 pr-2">{t('sessions.stage')}</th>
            <th className="py-2 pr-2">{t('stats.crewSize')}</th>
            <th className="py-2 pr-2 text-right">{t('stats.elapsed')}</th>
            <th className="py-2 pr-2 text-right">{t('stats.manHours')}</th>
            <th className="py-2 text-right">{t('stats.n')}</th>
          </tr></thead>
          <tbody>
            {stageTpls.filter((s) => byCrew.has(s.id)).flatMap((s) => [...byCrew.get(s.id)!].sort((a, b) => a[0] - b[0]).map(([size, st], i) => (
              <tr key={`${s.id}-${size}`} className={i === 0 ? 'border-t border-border' : ''}>
                <td className="py-2 pr-2 font-medium">{i === 0 ? names.stage(s.id) : ''}</td>
                <td className="py-2 pr-2">{t('stats.crewOf', { count: size })}</td>
                <td className={num}>{h(st.elapsed.mean)}</td>
                <td className={num}>{h(st.manHours.mean)}</td>
                <td className="py-2 text-right tabular-nums">{st.manHours.n}</td>
              </tr>
            )))}
          </tbody>
        </table>
      ) : noData)}

      {section(t('stats.byPerson'), t('stats.personHelp'), people.length ? (
        <table className="w-full text-sm" style={{ minWidth: `${12 + people.length * 8}rem` }}>
          <thead><tr className="border-b border-border text-left text-muted">
            <th className="py-2 pr-2">{t('sessions.stage')}</th>
            {people.map((p) => <th key={p.id} className="py-2 pr-2 text-right">{p.name}</th>)}
          </tr></thead>
          <tbody>
            {stageTpls.map((s) => (
              <tr key={s.id} className="border-b border-border/50">
                <td className="py-2 pr-2">{names.stage(s.id)}</td>
                {people.map((p) => {
                  const st = byPerson.get(p.id)?.get(s.id)
                  return <td key={p.id} className={num}>{st ? <>{h(st.mean)} <span className="text-xs text-muted">({st.n})</span></> : <span className="text-muted">—</span>}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      ) : noData)}

      {section(t('stats.waiting'), t('stats.waitHelp'), waits.length ? (
        <table className="w-full text-sm">
          <tbody>{waits.map((w) => (
            <tr key={w.key} className="border-b border-border/50"><td className="py-2 pr-2">{names.reason(w.key)}</td><td className={num}>{h(w.value)}</td></tr>
          ))}</tbody>
        </table>
      ) : noData)}

      <section className="card space-y-3">
        <h2 className="font-semibold">{t('stats.estimator')}</h2>
        {!typeId ? <p className="text-muted">{t('stats.pickType')}</p> : (
          <>
            <QuantityInput className="max-w-56" label={t('jobs.quantity')} value={qty} onChange={setQty} />
            {est && est.source !== 'none' ? (
              <div className="rounded-lg border-2 border-accent p-4">
                <p className="text-3xl font-bold tabular-nums">{h(est.estimate)}</p>
                <p>{t('stats.range', { low: h(est.low), high: h(est.high) })}</p>
                <p className="text-sm text-muted">{t(est.source === 'model' ? 'stats.basedOnModel' : 'stats.basedOnType', { count: est.basedOn })}</p>
              </div>
            ) : noData}
          </>
        )}
      </section>
    </div>
  )
}
