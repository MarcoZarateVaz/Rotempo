/**
 * Compensating springs of the 300/400/500/700 heads (1.40, the shop's colour chart, Joker 2026-12-21).
 * The colour says the spring's force in kilos. "How they arrived" stores the key (spring1Color);
 * anything else stored there was typed by hand before the chart and is shown as typed.
 */
export interface SpringColor { key: string; kg: number; part: string; hex: string; ink: string }

export const SPRINGS: SpringColor[] = [
  { key: 'none', kg: 4, part: 'P07D00621300', hex: '#d9dde3', ink: '#14171b' },
  { key: 'yellow', kg: 8, part: 'P07D00621700', hex: '#f5e33b', ink: '#14171b' },
  { key: 'brown', kg: 12, part: 'P56D02555900', hex: '#7a5230', ink: '#ffffff' },
  { key: 'white', kg: 16, part: 'P07D00621900', hex: '#ffffff', ink: '#14171b' },
  { key: 'red', kg: 20, part: 'P03D00363500', hex: '#e8463c', ink: '#ffffff' },
  { key: 'blue', kg: 25, part: 'P52D02240100', hex: '#3d7fd6', ink: '#ffffff' },
  { key: 'green', kg: 32, part: 'P52D02240300', hex: '#4fb25a', ink: '#14171b' },
  { key: 'violet', kg: 61, part: 'P52D02240400', hex: '#5b3b9c', ink: '#ffffff' },
  { key: 'black', kg: 100, part: 'P52D02240700', hex: '#16181c', ink: '#ffffff' },
]

export const springByKey = (key?: string) => SPRINGS.find((s) => s.key === key)

/** "Amarillo · 8 kg" for a chart colour; old hand-typed text as it was; undefined when empty. */
export function springLabel(value: string | undefined, t: (k: string) => string): string | undefined {
  if (!value) return undefined
  const s = springByKey(value)
  return s ? `${t(`springs.${s.key}`)} · ${s.kg} kg` : value
}
