import { MS_MIN } from '../domain/time'
import { useFormat } from './hooks'

/** Hours as a big figure: "12 h 05 min" with small units, so that it stays on one line in a tile of a phone. */
export function Hours({ ms }: { ms: number }) {
  const f = useFormat()
  const small = (u: string) => <small className="mx-1 font-sans text-sm text-muted">{u}</small>
  const m = Math.round(ms / MS_MIN)
  return <span className="whitespace-nowrap">{m >= 60 ? <>{f.number(Math.floor(m / 60))}{small('h')}{String(m % 60).padStart(2, '0')}{small('min')}</> : <>{m}{small('min')}</>}</span>
}
