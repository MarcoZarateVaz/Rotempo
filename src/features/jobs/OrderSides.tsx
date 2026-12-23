import { SlidingMark } from '../../ui/Moving'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { isFinished } from '../../data/sendState'
import { orderCards, cardKey } from '../../domain/orderCards'
import { formatHours } from '../../domain/time'
import { effectiveMs } from '../../domain/worktime'
import type { Job } from '../../domain/types'
import { useSettings } from '../../stores/settingsStore'
import { useFormat } from '../../ui/hooks'
import { CheckIcon } from '../../ui/icons'
import { useNames } from '../../ui/useNames'

/** Every job of this one's card, itself included. Undefined while it loads. */
export function useSides(job?: Job | null): Job[] | undefined {
  return useLiveQuery(async () => (job ? orderCards((await db.jobs.toArray()).filter((j) => !j.deletedAt && cardKey(j) === cardKey(job)))[0] ?? [] : []), [job?.id, job?.orderNumber, job?.setId])
}

/** Hours of each job (everyone's time added up, as in the PDF). */
export function useJobHours(jobs: readonly Job[], now: number): Map<string, number> {
  const schedule = useSettings((s) => s.settings.workSchedule)
  const ids = jobs.map((j) => j.id)
  const entries = useLiveQuery(async () => (await db.timeEntries.where('jobId').anyOf(ids).toArray()).filter((e) => !e.deletedAt && e.kind === 'work'), [ids.join()])
  const out = new Map(ids.map((id) => [id, 0]))
  for (const e of entries ?? []) if (out.has(e.jobId)) out.set(e.jobId, out.get(e.jobId)! + effectiveMs(e, now, schedule))
  return out
}

/** What each side is called: its type, or its model too when two sides are of the same type. */
export function useSideName(sides: readonly Job[]) {
  const names = useNames()
  return (j: Job) => {
    const type = names.jobType(j.jobTypeId)
    const same = sides.filter((x) => x.jobTypeId === j.jobTypeId).length > 1
    return `${(same && names.model(j.modelId)) || type} ×${j.quantity}`
  }
}

/** The sides of a card, always in sight so none is forgotten: touch one to turn the card to it. */
export function SideTabs({ sides, value, onPick, now }: { sides: Job[]; value: string; onPick: (id: string) => void; now: number }) {
  const { t } = useTranslation()
  const f = useFormat()
  const hours = useJobHours(sides, now)
  const name = useSideName(sides)
  return (
    <div role="group" aria-label={t('sides.title')} data-testid="sides" className="relative grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-1 rounded-2xl border border-border bg-surface-3 p-1">
      <SlidingMark id="sides" className="rounded-xl bg-accent" />
      {sides.map((j) => {
        const on = j.id === value, done = isFinished(j)
        return (
          <button key={j.id} type="button" aria-pressed={on} onClick={() => { if (!on) onPick(j.id) }}
            className={`relative min-h-14 min-w-0 rounded-xl px-1 py-1.5 text-center leading-tight transition-colors ${on ? 'font-bold text-on-accent' : 'font-semibold text-muted hover:bg-surface-2 hover:text-text'}`}>
            <span className="block break-words text-[0.9375rem]">{name(j)}</span>
            <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums">
              {done && <><CheckIcon size={12} aria-hidden /><span className="sr-only">{t(`status.${j.status}`)}: </span></>}{formatHours(hours.get(j.id) ?? 0, f.locale)}
            </span>
          </button>
        )
      })}
    </div>
  )
}
