import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent as RME } from 'react'
import { useTranslation } from 'react-i18next'
import { pct, type JobHealth } from '../../domain/health'

export type SwarmView = 'combined' | 'split'
export interface SwarmGroup { id: string; name: string; color: string }

interface Props {
  rows: JobHealth[]
  groups: SwarmGroup[]
  groupOf: (r: JobHealth) => SwarmGroup
  view: SwarmView
  highlight: string
  selectedId: string | null
  onSelect: (id: string) => void
  onHover: (r: JobHealth | null, e?: { clientX: number; clientY: number }) => void
  label: (r: JobHealth) => string
}

const X0 = -0.5
const X1 = 1.2

/**
 * Beeswarm: one dot per job on the deviation axis (left = faster than its model's
 * average), sized by man-hours, filled when finished and hollow when open. In the
 * split view each part type gets its own row. Dots glide between layouts.
 */
export function Beeswarm({ rows, groups, groupOf, view, highlight, selectedId, onSelect, onHover, label }: Props) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(0)
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  // First paint without transitions so dots do not fly in from the corner.
  useEffect(() => {
    if (!W || ready) return
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)))
    return () => cancelAnimationFrame(id)
  }, [W, ready])

  const narrow = W < 560
  const M = narrow ? { l: 12, r: 12 } : { l: 104, r: 24 }
  const x = (d: number) => M.l + ((Math.max(X0, Math.min(X1, d)) - X0) / (X1 - X0)) * (W - M.l - M.r)
  const maxMH = Math.max(1, ...rows.map((r) => r.manHours))
  const radius = (r: JobHealth) => (4.5 + Math.sqrt(r.manHours / maxMH) * 13) * (narrow ? 0.62 : 1)

  const layout = useMemo(() => {
    if (!W) return null
    const TOP = 34
    const bands: Array<{ g?: SwarmGroup; top: number; mid: number }> = []
    const pos = new Map<string, { cx: number; cy: number }>()
    const lists = view === 'split'
      ? groups.map((g) => ({ g, list: rows.filter((r) => groupOf(r).id === g.id) })).filter((x) => x.list.length)
      : [{ g: undefined, list: rows }]
    let y = TOP
    for (const { g, list } of lists) {
      // Classic beeswarm: each dot (sorted by x) takes the free spot closest to the row centre.
      const placed: Array<{ id: string; cx: number; cy: number; r: number }> = []
      for (const r of [...list].sort((a, b) => (a.dev ?? 0) - (b.dev ?? 0))) {
        const cx = x(r.dev ?? 0)
        const rad = radius(r)
        let off = 0
        for (let step = 0; step < 600; step++) {
          const o = (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 1.5
          if (placed.every((p) => (p.cx - cx) ** 2 + (p.cy - o) ** 2 >= (p.r + rad + 2) ** 2)) { off = o; break }
        }
        placed.push({ id: r.job.id, cx, cy: off, r: rad })
      }
      const lo = Math.min(0, ...placed.map((p) => p.cy - p.r))
      const hi = Math.max(0, ...placed.map((p) => p.cy + p.r))
      const pad = g ? (narrow ? 26 : 14) : 8
      const shift = y + pad - lo
      for (const p of placed) pos.set(p.id, { cx: p.cx, cy: p.cy + shift })
      bands.push({ g, top: y, mid: shift })
      y += pad + (hi - lo) + 8
    }
    return { pos, bands, H: y + 28 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, view, W, groups])

  const ticks = narrow ? [-0.5, 0, 0.5, 1] : [-0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]
  const hover = (r: JobHealth) => (e: RME) => onHover(r, e)

  return (
    <div ref={box} className="w-full">
      {layout && (
        <svg viewBox={`0 0 ${W} ${layout.H}`} className={`block h-auto w-full overflow-visible ${ready ? '' : 'swarm-static'}`}
          role="img" aria-label={t('health.chartAria')}>
          {ticks.map((tk) => (
            <g key={tk}>
              <line x1={x(tk)} x2={x(tk)} y1={28} y2={layout.H - 22} stroke={tk === 0 ? 'var(--border-strong)' : 'var(--border)'}
                strokeWidth={tk === 0 ? 1.5 : 1} strokeDasharray={tk === 0 ? undefined : '2 4'} />
              <text x={x(tk)} y={layout.H - 4} textAnchor="middle" fontSize={11} fill="var(--text-muted)" className="font-mono">{tk === 0 ? t('health.average') : pct(tk)}</text>
            </g>
          ))}
          <text x={x(0) - 10} y={14} textAnchor="end" fontSize={12} fill="var(--text-muted)">← {t('health.faster')}</text>
          <text x={x(0) + 10} y={14} fontSize={12} fill="var(--text-muted)">{t('health.slower')} →</text>
          {layout.bands.map((b, k) => b.g && (
            <g key={b.g.id}>
              {k > 0 && <line x1={0} x2={W} y1={b.top} y2={b.top} stroke="var(--border)" />}
              <circle cx={narrow ? 16 : M.l - 22} cy={(narrow ? b.top + 15 : b.mid + 4) - 4} r={5} style={{ fill: b.g.color }} />
              <text x={narrow ? 26 : 0} y={narrow ? b.top + 15 : b.mid + 4} fontSize={13} fontWeight={600} fill="var(--text)">{b.g.name}</text>
            </g>
          ))}
          {rows.map((r, i) => {
            const p = layout.pos.get(r.job.id)
            if (!p) return null
            const g = groupOf(r)
            const done = r.status === 'done'
            const on = highlight === 'all' || g.id === highlight
            return (
              <circle key={r.job.id} r={radius(r)} className="swarm-dot" tabIndex={0} role="button" aria-label={label(r)}
                data-selected={selectedId === r.job.id ? '' : undefined}
                style={{
                  transform: `translate(${p.cx}px, ${p.cy}px)`, opacity: on ? 1 : 0.14, animationDelay: `${0.3 + i * 0.015}s`,
                  fill: done ? g.color : `color-mix(in srgb, ${g.color} 18%, var(--surface-2))`,
                  stroke: done ? 'var(--surface-2)' : g.color, strokeWidth: done ? 2 : 2.25,
                }}
                onMouseEnter={hover(r)} onMouseMove={hover(r)} onMouseLeave={() => onHover(null)}
                onFocus={(e) => { const b = e.currentTarget.getBoundingClientRect(); onHover(r, { clientX: b.right, clientY: b.top }) }}
                onBlur={() => onHover(null)}
                onClick={() => onSelect(r.job.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(r.job.id) } }} />
            )
          })}
        </svg>
      )}
    </div>
  )
}
