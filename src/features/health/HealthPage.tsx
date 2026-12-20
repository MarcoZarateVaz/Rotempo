import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { jobHealth, pct, type HealthStatus, type JobHealth } from '../../domain/health'
import { addDays, decimalHours, formatHours, MS_DAY, MS_MIN, startOfWeek } from '../../domain/time'
import { buildTimesheet } from '../../domain/timesheet'
import { waitingMs } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'
import { AlertIcon, ArrowIcon, CheckIcon, CogIcon, HealthIcon, HourglassIcon, TableIcon, XIcon } from '../../ui/icons'
import { ShopTabs } from '../shop/ShopTabs'
import { Beeswarm, type SwarmGroup, type SwarmView } from './Beeswarm'

const PERIODS = [30, 90, 180, 365, 0] as const
const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)']
const rise = (d: number) => ({ '--rise-delay': `${d}s` }) as CSSProperties

const STATUS_CHIP: Record<HealthStatus, { cls: string; Icon: typeof CheckIcon }> = {
  done: { cls: 'chip-ok', Icon: CheckIcon },
  prog: { cls: 'chip-neutral', Icon: CogIcon },
  wait: { cls: 'chip-warn', Icon: HourglassIcon },
  late: { cls: 'chip-alert', Icon: AlertIcon },
}

function StatusChip({ s }: { s: HealthStatus }) {
  const { t } = useTranslation()
  const { cls, Icon } = STATUS_CHIP[s]
  return <span className={`chip ${cls}`}><Icon size={12} />{t(`health.status.${s}`)}</span>
}

/**
 * Shop health: every job as a dot by how far it is from its model's average,
 * plus headline figures, a watchlist and a job panel. Built from the real data.
 */
export function HealthPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const now = useNow(60_000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>(90)
  const [view, setView] = useState<SwarmView>('combined')
  const [segment, setSegment] = useState('all')
  const [selected, setSelected] = useState<string | null>(null)
  const [table, setTable] = useState(false)
  const [tip, setTip] = useState<{ r: JobHealth; x: number; y: number } | null>(null)

  const raw = useLiveQuery(async () => ({
    jobs: (await db.jobs.toArray()).filter((j) => !j.deletedAt),
    stages: await db.jobStages.toArray(),
    entries: (await db.timeEntries.toArray()).filter((e) => !e.deletedAt),
    people: await db.people.toArray(),
  }), [])

  const from = period ? now - period * MS_DAY : 0
  const rows = useMemo(() => {
    if (!raw) return []
    const inPeriod = raw.jobs.filter((j) => j.receivedAt >= from || (j.status !== 'done' && j.status !== 'shipped'))
    return jobHealth({ ...raw, schedule }, inPeriod, now)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw, schedule, from])

  if (!raw || !names.data) return null
  const h = (ms: number) => formatHours(ms, f.locale)
  const types = names.data.jobTypes.filter((x) => !x.deletedAt).sort((a, b) => a.order - b.order)
  // Colour follows the part type (catalog order), never its rank; past three types fold into "other".
  const groups: SwarmGroup[] = types.slice(0, 3).map((x, i) => ({ id: x.id, name: names.jobType(x.id), color: SERIES[i]! }))
  const other: SwarmGroup = { id: 'other', name: t('health.otherTypes'), color: 'var(--series-other)' }
  if (types.length > 3) groups.push(other)
  const groupOf = (r: JobHealth) => groups.find((g) => g.id === r.job.jobTypeId) ?? other

  const plotted = rows.filter((r) => r.dev !== undefined)
  const noRef = rows.length - plotted.length
  const open = rows.filter((r) => r.status !== 'done')
  const highlighted = segment === 'all' ? plotted.length : plotted.filter((r) => groupOf(r).id === segment).length

  // Headline figures.
  const ws = startOfWeek(now)
  const sheet = (a: number, b: number) => buildTimesheet(raw.entries, a, b, now, () => true, schedule).reduce((s, r) => s + r.workMs, 0)
  const weekMs = sheet(ws, addDays(ws, 7))
  const lastWeekMs = sheet(addDays(ws, -7), ws)
  const withDue = rows.filter((r) => r.status === 'done' && r.job.dueAt)
  const onTime = withDue.filter((r) => (r.job.closedAt ?? r.job.shippedAt ?? now) <= r.job.dueAt!).length
  const periodEntries = raw.entries.filter((e) => e.startAt >= from)
  const waitBy = new Map<string, number>()
  for (const e of periodEntries) if (e.kind === 'pause') waitBy.set(e.pauseReasonId ?? '', (waitBy.get(e.pauseReasonId ?? '') ?? 0) + waitingMs(e, now, schedule))
  const waitTotal = [...waitBy.values()].reduce((a, b) => a + b, 0)
  const topWait = [...waitBy].sort((a, b) => b[1] - a[1])[0]
  const otEntries = periodEntries.filter((e) => e.kind === 'work' && e.overtime)
  const otMs = rows.reduce((a, r) => a + r.overtimeMs, 0)
  const totalMH = rows.reduce((a, r) => a + r.manHours, 0)

  // Big KPI hours: "12 h 05 min" with small units so it fits the tile on a phone.
  const small = (u: string) => <small className="mx-1 font-sans text-sm text-muted">{u}</small>
  const hm = (ms: number) => {
    const m = Math.round(ms / MS_MIN)
    return m >= 60 ? <>{f.number(Math.floor(m / 60))}{small('h')}{String(m % 60).padStart(2, '0')}{small('min')}</> : <>{m}{small('min')}</>
  }
  const stats: Array<[string, ReactNode, string, ReactNode, string?]> = [
    [t('health.kpi.open'), open.length, '', t('health.kpi.openSub', { wait: open.filter((r) => r.status === 'wait').length, late: open.filter((r) => r.status === 'late').length })],
    [t('health.kpi.week'), hm(weekMs), '', t('health.kpi.weekSub', { hours: formatHours(lastWeekMs, f.locale) })],
    [t('health.kpi.onTime'), withDue.length ? Math.round((100 * onTime) / withDue.length) : '—', withDue.length ? '%' : '', t('health.kpi.onTimeSub', { count: withDue.length })],
    [t('health.kpi.wait'), hm(waitTotal), '', topWait && waitTotal ? t('health.kpi.waitSub', { reason: names.reason(topWait[0]), pct: Math.round((100 * topWait[1]) / waitTotal) }) : '—'],
    [t('health.kpi.overtime'), hm(otMs), '', t('health.kpi.overtimeSub', { count: new Set(otEntries.map((e) => e.personId)).size })],
  ]

  const watch = rows.filter((r) => r.status === 'late' || r.status === 'wait' || (r.dev ?? 0) > 0.35)
    .sort((a, b) => Number(b.status === 'late') - Number(a.status === 'late') || (b.dev ?? 0) - (a.dev ?? 0)).slice(0, 8)
  const sel = rows.find((r) => r.job.id === selected) ?? null
  const title = (r: JobHealth) => `${names.jobType(r.job.jobTypeId)}${r.job.modelId ? ` · ${names.model(r.job.modelId)}` : ''}${r.job.quantity > 1 ? ` ×${r.job.quantity}` : ''}`
  const ref = (r: JobHealth) => r.job.orderNumber || f.date(r.job.receivedAt)
  const dot = (g: SwarmGroup) => <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: g.color }} />

  return (
    <div className="space-y-0">
      <div className="mb-4"><ShopTabs /></div>
      <header className="rise flex flex-wrap items-baseline justify-between gap-3" style={rise(0)}>
        <div>
          <h1 className="flex items-center gap-2.5 font-serif text-3xl font-semibold leading-tight tracking-tight">
            <HealthIcon size={26} strokeWidth={2.25} />{t('health.title')}
          </h1>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
            {t('health.kicker', { jobs: rows.length, hours: f.number(Math.round(decimalHours(totalMH))) })} / {period ? t('stats.lastDays', { count: period }) : t('stats.allTime')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label={t('stats.period')} className="input w-auto" value={period} onChange={(e) => setPeriod(Number(e.target.value) as typeof period)}>
            {PERIODS.map((p) => <option key={p} value={p}>{p ? t('stats.lastDays', { count: p }) : t('stats.allTime')}</option>)}
          </select>
          <Button icon={TableIcon} aria-pressed={table} className={table ? '!bg-text !text-surface-2' : ''} onClick={() => setTable(!table)}>{t('health.tableView')}</Button>
        </div>
      </header>

      <section aria-label={t('health.kpiAria')} className="rise mt-6 grid grid-cols-2 border-y border-border lg:grid-cols-5" style={rise(0.12)}>
        {stats.map(([label, value, unit, sub], i) => (
          <div key={label} className={`py-4 pr-3 ${i % 2 ? 'pl-3' : ''} max-lg:[&:nth-child(n+3)]:border-t max-lg:border-border lg:pl-4 lg:first:pl-0 lg:[&+&]:border-l`}>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">{label}</p>
            <p className="mt-1.5 font-serif text-[2.1rem] leading-none tracking-tight tabular-nums">{value}{unit && <small className="ml-1 font-sans text-sm text-muted">{unit}</small>}</p>
            <p className="mt-1.5 font-mono text-xs text-muted">{sub}</p>
          </div>
        ))}
      </section>

      <section className="rise mt-10" style={rise(0.24)} aria-labelledby="swarm-h">
        <h2 id="swarm-h" className="sr-only">{t('health.chartTitle')}</h2>
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <Pills label={t('health.view')} value={view} onChange={(v) => setView(v as SwarmView)}
              options={[['combined', t('health.combined')], ['split', t('health.byType')]]} />
            <Pills label={t('jobs.type')} value={segment} onChange={setSegment}
              options={[['all', t('common.all')], ...groups.map((g): [string, ReactNode] => [g.id, <>{dot(g)}{g.name}</>])]} />
          </div>
          <span className="font-mono text-[11px] text-muted">
            {segment === 'all' ? t('health.count', { count: plotted.length }) : t('health.countOf', { n: highlighted, total: plotted.length })}
          </span>
        </div>

        {table ? (
          <div className="card mt-3 overflow-x-auto">
            <table className="w-full min-w-[46rem] text-sm">
              <thead><tr className="border-b border-border text-left text-muted">
                <th className="py-2 pr-2">{t('jobs.orderNumber')}</th><th className="py-2 pr-2">{t('health.typeModel')}</th><th className="py-2 pr-2">{t('jobs.status')}</th>
                <th className="py-2 pr-2 text-right">{t('jobs.quantity')}</th><th className="py-2 pr-2 text-right">{t('jobs.manHours')}</th>
                <th className="py-2 pr-2 text-right">{t('health.perPiece')}</th><th className="py-2 pr-2 text-right">{t('health.reference')}</th>
                <th className="py-2 pr-2 text-right">{t('health.deviation')}</th><th className="py-2 text-right">{t('jobs.waitHours')}</th>
              </tr></thead>
              <tbody>
                {[...rows].sort((a, b) => (b.dev ?? -9) - (a.dev ?? -9)).map((r) => (
                  <tr key={r.job.id} className="border-b border-border/50">
                    <td className="py-2 pr-2"><Link className="font-mono underline-offset-2 hover:underline" to={`/admin/jobs/${r.job.id}`}>{ref(r)}</Link></td>
                    <td className="py-2 pr-2"><span className="inline-flex items-center gap-2">{dot(groupOf(r))}{title(r)}</span></td>
                    <td className="py-2 pr-2"><StatusChip s={r.status} /></td>
                    <td className="py-2 pr-2 text-right font-mono">{r.job.quantity}</td>
                    <td className="py-2 pr-2 text-right font-mono">{formatHours(r.manHours, f.locale)}</td>
                    <td className="py-2 pr-2 text-right font-mono">{formatHours(r.perPiece, f.locale)}</td>
                    <td className="py-2 pr-2 text-right font-mono">{r.reference ? formatHours(r.reference, f.locale) : '—'}</td>
                    <td className="py-2 pr-2 text-right font-mono">{r.dev !== undefined ? pct(r.dev) : '—'}</td>
                    <td className="py-2 text-right font-mono">{r.waitMs ? formatHours(r.waitMs, f.locale) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-border bg-surface-2 px-4 pb-3 pt-4 shadow-panel sm:px-5">
            {plotted.length ? (
              <Beeswarm rows={plotted} groups={groups} groupOf={groupOf} view={view} highlight={segment} selectedId={selected}
                onSelect={setSelected} onHover={(r, e) => setTip(r && e ? { r, x: e.clientX, y: e.clientY } : null)}
                label={(r) => `${ref(r)}, ${title(r)}, ${t(`health.status.${r.status}`)}, ${pct(r.dev!)}`} />
            ) : <p className="py-10 text-center text-muted">{t('health.empty')}</p>}
            <p className="text-center text-[11.5px] text-muted">{t('health.axis')}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-border pt-3 text-[12.5px] text-muted">
              {groups.map((g) => <span key={g.id} className="inline-flex items-center gap-1.5">{dot(g)}{g.name}</span>)}
              <span className="inline-flex items-center gap-1.5 sm:ml-auto"><i aria-hidden className="h-2.5 w-2.5 rounded-full bg-muted" />{t('health.legendDone')}</span>
              <span className="inline-flex items-center gap-1.5"><i aria-hidden className="h-2.5 w-2.5 rounded-full border-2 border-muted" />{t('health.legendOpen')}</span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="28" height="16" aria-hidden><circle cx="5" cy="10" r="4" fill="none" stroke="currentColor" /><circle cx="20" cy="8" r="7" fill="none" stroke="currentColor" /></svg>
                {t('health.legendSize')}
              </span>
            </div>
            {noRef > 0 && <p className="mt-2 text-xs text-muted">{t('health.noReference', { count: noRef })}</p>}
          </div>
        )}
      </section>

      <section className="rise mt-10" style={rise(0.38)} aria-labelledby="watch-h">
        <h2 id="watch-h" className="font-serif text-xl font-semibold tracking-tight">{t('health.watch')}</h2>
        <p className="mb-3 text-sm text-muted">{t('health.watchHelp')}</p>
        {!watch.length ? <p className="card text-muted">{t('health.watchEmpty')}</p> : (
          <ul className="border-t border-border">
            {watch.map((r) => (
              <li key={r.job.id} className="border-b border-border">
                <button type="button" onClick={() => setSelected(r.job.id)}
                  className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-surface-2 md:grid-cols-[7.5rem_minmax(0,1.3fr)_7rem_minmax(0,1.5fr)_5rem] md:gap-4 ${selected === r.job.id ? 'bg-surface-2' : ''}`}>
                  <span className="font-mono text-sm font-semibold">{ref(r)}</span>
                  <span className="flex min-w-0 items-center gap-2">{dot(groupOf(r))}<span className="truncate">{title(r)}</span></span>
                  <span className="max-md:hidden"><StatusChip s={r.status} /></span>
                  <span className="max-md:hidden"><DevBar dev={r.dev} /></span>
                  <span className="text-right font-mono text-sm">{r.dev !== undefined ? pct(r.dev) : '—'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {tip && <Tooltip tip={tip} title={title(tip.r)} reference={ref(tip.r)} h={h} />}
      <JobPanel row={sel} onClose={() => setSelected(null)} title={sel ? title(sel) : ''} reference={sel ? ref(sel) : ''} groupColor={sel ? groupOf(sel).color : ''} />
    </div>
  )
}

function Pills({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Array<[string, ReactNode]> }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      <span className="mr-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">{label}</span>
      {options.map(([id, node]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13.5px] transition-colors ${value === id ? 'border-border bg-surface-2 font-semibold text-text shadow-panel' : 'border-transparent text-muted hover:bg-surface-3 hover:text-text'}`}>
          {node}
        </button>
      ))}
    </div>
  )
}

function DevBar({ dev }: { dev?: number }) {
  if (dev === undefined) return <span className="block h-2 rounded bg-surface-3" />
  const span = 1.7
  const mid = (0.5 / span) * 100
  const end = ((Math.max(-0.5, Math.min(1.2, dev)) + 0.5) / span) * 100
  return (
    <span className="relative block h-2 rounded bg-surface-3">
      <span className="absolute -inset-y-1 w-px bg-border-strong" style={{ left: `${mid}%` }} />
      <span className={`absolute inset-y-0 rounded ${dev < 0 ? 'bg-ok' : 'bg-alert'}`} style={{ left: `${Math.min(mid, end)}%`, width: `${Math.abs(end - mid)}%` }} />
    </span>
  )
}

function Tooltip({ tip, title, reference, h }: { tip: { r: JobHealth; x: number; y: number }; title: string; reference: string; h: (ms: number) => string }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: tip.x + 14, top: tip.y + 14 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setPos({
      left: tip.x + 14 + r.width > innerWidth - 8 ? tip.x - r.width - 14 : tip.x + 14,
      top: tip.y + 14 + r.height > innerHeight - 8 ? tip.y - r.height - 14 : tip.y + 14,
    })
  }, [tip.x, tip.y])
  const row = (k: string, v: string) => <div className="flex justify-between gap-4 text-muted"><span>{k}</span><span className="font-mono text-text">{v}</span></div>
  // On <body>: while the page's entrance animation runs, a transform on the page would move
  // anything position: fixed inside it.
  return createPortal(
    <div ref={ref} role="tooltip" className="pointer-events-none fixed z-50 min-w-48 rounded-lg border border-border bg-surface-2 px-3 py-2 text-[12.5px] shadow-panel" style={pos}>
      <div className="mb-1 flex items-center justify-between gap-3"><b className="font-mono">{reference}</b><StatusChip s={tip.r.status} /></div>
      <p className="mb-1">{title}</p>
      {row(t('health.perPiece'), h(tip.r.perPiece))}
      {row(t(tip.r.basis === 'type' ? 'health.referenceType' : 'health.referenceModel'), tip.r.reference ? h(tip.r.reference) : '—')}
      {row(t('health.deviation'), tip.r.dev !== undefined ? pct(tip.r.dev) : '—')}
    </div>,
    document.body,
  )
}

function JobPanel({ row, onClose, title, reference, groupColor }: { row: JobHealth | null; onClose: () => void; title: string; reference: string; groupColor: string }) {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const people = useLiveQuery(() => db.people.toArray(), [])
  const asideRef = useRef<HTMLElement>(null)
  const last = useRef<Element | null>(null)
  useEffect(() => {
    if (!row) return
    last.current = document.activeElement
    asideRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    return () => { removeEventListener('keydown', onKey); (last.current as HTMLElement | null)?.focus?.() }
  }, [row, onClose])
  const h = (ms: number) => formatHours(ms, f.locale)
  const max = row ? Math.max(1, ...row.stages.map((s) => Math.max(s.real, s.avg ?? 0))) * 1.1 : 1
  const kv = (k: string, v: ReactNode) => <div className="bg-surface px-3 py-2.5"><dt className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">{k}</dt><dd className="mt-0.5 font-mono text-base font-semibold">{v}</dd></div>
  // On <body>, like the tooltip: the page's entrance animation must not move the drawer.
  return createPortal(
    <>
      <div aria-hidden onClick={onClose} className={`fixed inset-0 z-40 bg-black/30 transition-opacity duration-300 ${row ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />
      <aside ref={asideRef} aria-hidden={!row} aria-labelledby="panel-title" role="dialog"
        className={`fixed inset-y-0 right-0 z-50 w-[min(28rem,100vw)] overflow-y-auto border-l border-border bg-surface-2 p-6 shadow-2xl transition-transform duration-[380ms] ease-[cubic-bezier(.2,.75,.15,1)] motion-reduce:transition-none ${row ? 'translate-x-0' : 'translate-x-[105%]'}`}>
        {row && (
          <>
            <Button variant="ghost" icon={XIcon} className="absolute right-3 top-3 px-2.5" onClick={onClose} aria-label={t('common.close')} />
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">{reference}</p>
            <h3 id="panel-title" className="mt-1 font-serif text-2xl font-semibold tracking-tight">{title}</h3>
            <div className="mt-1 flex items-center gap-2"><StatusChip s={row.status} /><i aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: groupColor }} /></div>
            <dl className="my-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border">
              {kv(t('jobs.manHours'), h(row.manHours))}
              {kv(t('health.perPiece'), h(row.perPiece))}
              {kv(t(row.basis === 'type' ? 'health.referenceType' : 'health.referenceModel'), row.reference ? h(row.reference) : '—')}
              {kv(t('health.deviation'), <span className={row.dev === undefined ? '' : row.dev > 0.25 ? 'text-alert' : row.dev < -0.1 ? 'text-ok' : ''}>{row.dev !== undefined ? pct(row.dev) : '—'}</span>)}
              {kv(t('jobs.waitHours'), row.waitMs ? h(row.waitMs) : '—')}
              {kv(t('jobs.extraHours'), row.overtimeMs ? h(row.overtimeMs) : '—')}
            </dl>
            {row.stages.length > 0 && (
              <>
                <h4 className="eyebrow mb-2 mt-5">{t('health.stagesTitle')}</h4>
                {row.stages.map((s) => (
                  <div key={s.jobStageId} className="grid grid-cols-[8.5rem_1fr_auto] items-center gap-3 py-1 text-[13px]">
                    <span className="truncate">{names.stage(s.stageTemplateId)}</span>
                    <span className="relative h-2.5 rounded bg-surface-3">
                      <span className="absolute inset-y-0 left-0 rounded" style={{ width: `${(s.real / max) * 100}%`, background: groupColor }} />
                      {s.avg !== undefined && <span className="absolute -inset-y-1 w-0.5 rounded bg-text" style={{ left: `${(s.avg / max) * 100}%` }} />}
                    </span>
                    <span className={`whitespace-nowrap text-right font-mono ${s.real ? '' : 'text-muted'}`}>{s.real ? h(s.real) : t('health.pending')}</span>
                  </div>
                ))}
              </>
            )}
            <h4 className="eyebrow mb-2 mt-5">{t('health.crew', { count: row.crew.length })}</h4>
            {row.crew.length ? (
              <div className="flex flex-wrap gap-1.5">
                {row.crew.map((c) => <span key={c.personId ?? '-'} className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[12.5px]">{people?.find((p) => p.id === c.personId)?.name ?? '—'} <span className="font-mono text-muted">{h(c.ms)}</span></span>)}
              </div>
            ) : <p className="text-sm text-muted">{t('punch.nobody')}</p>}
            <Link to={`/admin/jobs/${row.job.id}`} className="mt-6 inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline">{t('health.openJob')}<ArrowIcon size={16} /></Link>
          </>
        )}
      </aside>
    </>,
    document.body,
  )
}
