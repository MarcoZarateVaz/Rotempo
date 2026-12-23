interface P { look: string; state: 'on' | 'off' | 'wait'; n: number; total: number; stage: string; of: string; time: string; today: string }

/** Prototype: the stage, its place in the job and the timer, drawn in each proposed style. */
export function LookReadout({ look, state, n, total, stage, of, time, today }: P) {
  const list = Array.from({ length: total }, (_, i) => (i + 1 < n ? 'done' : i + 1 === n ? 'now' : 'next'))
  if (look === 'b') return <Dial {...{ state, list, stage, of, time, today }} />
  return (
    <div className="lk-read">
      <div className="flex items-baseline justify-between gap-3">
        <p className="lk-stage" data-testid="my-stage">{stage}</p>
        <p className="lk-of">{of}</p>
      </div>
      <div aria-hidden className="lk-track">{list.map((s, i) => <i key={i} data-s={s} />)}</div>
      <p className="lk-time" data-testid="my-timer" aria-label={time}>{[...time].map((c, i) => <span key={i} className={c === ':' ? 'sep' : 'dig'}>{c}</span>)}</p>
      <p className="lk-today">{today}</p>
    </div>
  )
}

const pt = (deg: number, r: number) => { const a = (deg - 90) * Math.PI / 180; return `${(150 + r * Math.cos(a)).toFixed(2)} ${(150 + r * Math.sin(a)).toFixed(2)}` }
const arc = (a: number, b: number, r: number) => `M${pt(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${pt(b, r)}`

/** A gauge like the shop's torque wrench: one mark per stage over 270 degrees. */
function Dial({ list, stage, of, time, today }: { state: string; list: string[]; stage: string; of: string; time: string; today: string }) {
  const step = 270 / list.length
  return (
    <div className="lk-dial">
      <svg viewBox="0 0 300 262" aria-hidden>
        {list.map((s, i) => <path key={i} data-s={s} className="seg" d={arc(-135 + i * step + 1.6, -135 + (i + 1) * step - 1.6, 134)} />)}
        {Array.from({ length: 61 }, (_, i) => { const a = -135 + i * 4.5; return <path key={i} className={i % 5 ? 'tick' : 'tick big'} d={`M${pt(a, 120)}L${pt(a, i % 5 ? 115 : 111)}`} /> })}
      </svg>
      <div className="lk-in">
        <p className="lk-stage" data-testid="my-stage">{stage}</p>
        <p className="lk-time" data-testid="my-timer" aria-label={time}>{[...time].map((c, i) => <span key={i} className={c === ':' ? 'sep' : 'dig'}>{c}</span>)}</p>
        <p className="lk-today">{today}</p>
      </div>
      <p className="lk-of">{of}</p>
    </div>
  )
}
