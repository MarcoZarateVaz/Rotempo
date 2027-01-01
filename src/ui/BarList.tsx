/**
 * Single-series horizontal bars (no legend needed): label, bar on a track, value text.
 * Values are always printed so the chart never relies on colour or length alone;
 * the row's title gives the hover tooltip. Text uses text tokens, the bar uses steel.
 */
export function BarList({ title, rows, format, empty }: { title: string; rows: Array<{ key: string; label: string; value: number }>; format: (v: number) => string; empty: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value))
  return (
    <figure className="card">
      <figcaption className="mb-3 text-sm font-semibold">{title}</figcaption>
      {!rows.length || max === 0 ? <p className="text-sm text-muted">{empty}</p> : (
        <ul className="cascade space-y-2">
          {rows.map((r) => (
            <li key={r.key} title={`${r.label}: ${format(r.value)}`} className="group grid grid-cols-[minmax(6rem,10rem)_1fr_auto] items-center gap-3 text-sm">
              <span className="min-w-0 break-words leading-tight text-muted group-hover:text-text">{r.label}</span>
              <span className="h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                <span className="grow-x block h-full rounded-full bg-steel transition-colors group-hover:bg-text" style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
              <span className="min-w-[4.5rem] text-right font-mono text-xs tabular-nums">{format(r.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}
