/**
 * Single-series horizontal bars (no legend needed): label, thin bar, value text.
 * Values are always printed so the chart never relies on colour or length alone;
 * the row's title gives the hover tooltip. Text uses text tokens, the bar uses steel.
 */
export function BarList({ title, rows, format, empty }: { title: string; rows: Array<{ key: string; label: string; value: number }>; format: (v: number) => string; empty: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value))
  return (
    <figure className="card">
      <figcaption className="mb-2 font-semibold">{title}</figcaption>
      {!rows.length || max === 0 ? <p className="text-sm text-muted">{empty}</p> : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.key} title={`${r.label}: ${format(r.value)}`} className="grid grid-cols-[minmax(6rem,10rem)_1fr_auto] items-center gap-2 text-sm">
              <span className="truncate">{r.label}</span>
              <span className="h-3 rounded-r bg-surface-2" aria-hidden>
                <span className="block h-3 rounded-r-[4px] bg-steel" style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
              <span className="tabular-nums text-muted">{format(r.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}
