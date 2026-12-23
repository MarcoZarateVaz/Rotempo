import type { ReactNode } from 'react'

/** A stage on the dial. `now`: the one the time runs on (or would). `seen`: another one, being looked at. `other`: done by someone else. */
export interface DialStage { key: string; state: 'done' | 'other' | 'now' | 'seen' | 'next'; label?: string }

const FROM = -135, SWEEP = 270, GAP = 3.2
const point = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return `${(150 + r * Math.cos(a)).toFixed(2)} ${(150 + r * Math.sin(a)).toFixed(2)}` }
const arc = (from: number, to: number, r: number) => `M${point(from, r)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to, r)}`
const TICKS = Array.from({ length: 61 }, (_, i) => { const a = FROM + i * 4.5, big = i % 5 === 0; return { big, d: `M${point(a, 120)}L${point(a, big ? 111 : 115)}` } })

/**
 * The timer inside a gauge like the shop's torque wrench (1.51, Joker): one mark per stage, filled as they are finished.
 * A job timed as a whole has no stages: its ring is a single mark. The words are always there too, never colour alone.
 */
export function StageDial({ stages, label, on, children, foot }: { stages: DialStage[]; /** Name of the list of stages, for screen readers. */ label?: string; on: boolean; children: ReactNode; foot?: ReactNode }) {
  const marks: DialStage[] = stages.length ? stages : [{ key: 'whole', state: on ? 'now' : 'next' }]
  const step = SWEEP / marks.length
  const gap = marks.length > 1 ? Math.min(GAP, step / 4) / 2 : 0
  return (
    <div className="dial">
      <svg viewBox="0 0 300 262" aria-hidden>
        {marks.map((s, i) => <path key={s.key} data-state={s.state} className="dial-mark" d={arc(FROM + i * step + gap, FROM + (i + 1) * step - gap, 134)} />)}
        {TICKS.map((t) => <path key={t.d} className={t.big ? 'dial-tick dial-tick-big' : 'dial-tick'} d={t.d} />)}
      </svg>
      {label && stages.length > 0 && (
        <ol aria-label={label} className="sr-only">
          {stages.map((s) => <li key={s.key} aria-current={s.state === 'now' || s.state === 'seen' ? 'step' : undefined}>{s.label}</li>)}
        </ol>
      )}
      <div className="dial-face">{children}</div>
      {foot && <div className="dial-foot">{foot}</div>}
    </div>
  )
}

/** Every digit takes the same room, so the timer does not shake as it runs. */
export function Digits({ time }: { time: string }) {
  return <>{[...time].map((c, i) => <span key={i} className={c === ':' ? 'digit-sep' : 'digit'}>{c}</span>)}</>
}
