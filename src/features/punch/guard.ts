import { create } from 'zustand'
import { repos } from '../../data/repositories'
import type { PunchOptions } from '../../data/punchService'
import type { TimeEntry } from '../../domain/types'
import { MS_HOUR, startOfDay } from '../../domain/time'
import { isForgotten, isOffShift, lateMs, likelyOut } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'

/**
 * Questions before a punch, so time is never counted or dropped in silence:
 *  - the session has been open since an earlier day: when did they really leave?
 *  - punching in, or leaving, outside the shift: is it overtime? (without it that time counts nothing)
 * The buttons call `punch.*` from here instead of the service; <PunchGuard /> shows the questions.
 */
export type Ask =
  | { kind: 'forgotten'; entry: TimeEntry; suggested?: number }
  | { kind: 'overtimeIn' }
  | { kind: 'overtimeOut'; entry: TimeEntry; ms: number }
/** forgotten: when they left, or 'working' if they never did. overtime: yes or no. null = cancelled. */
export type Answer = number | 'working' | boolean | null

interface GuardState {
  ask: Ask | null
  answer: (a: Answer) => void
}
export const useGuard = create<GuardState>(() => ({ ask: null, answer: () => undefined }))

/** One question at a time: a second tap while one is open does nothing. */
const ask = (q: Ask) => new Promise<Answer>((resolve) => {
  if (useGuard.getState().ask) return resolve(null)
  useGuard.setState({ ask: q, answer: (a) => { useGuard.setState({ ask: null }); resolve(a) } })
})

const schedule = () => useSettings.getState().settings.workSchedule

/** After "yes, overtime", moving between stages the same evening does not ask again. */
const REMEMBER_MS = 4 * MS_HOUR
let saidYes = 0
const remembered = () => saidYes > 0 && Date.now() >= saidYes && Date.now() - saidYes < REMEMBER_MS && startOfDay(saidYes) === startOfDay(Date.now())

interface Settled {
  /** People whose forgotten session was closed at the time they gave. */
  closed: string[]
  /** Whether the work they are leaving was overtime (undefined = nobody asked). */
  overtime?: boolean
}

/** Asks what is needed about sessions about to be closed at `at`. null = cancelled, so the punch must not go on. */
async function settle(list: TimeEntry[], at = Date.now(), { forgotten = true, late = true } = {}): Promise<Settled | null> {
  const out: Settled = { closed: [] }
  for (const e of list) {
    if (e.kind !== 'work' || !e.personId) continue
    let end = at
    let left = false
    if (forgotten && isForgotten(e, at)) {
      const a = await ask({ kind: 'forgotten', entry: e, suggested: likelyOut(e.startAt, schedule()) })
      if (a === null) return null
      if (typeof a === 'number') { end = a; left = true }
    }
    if (e.overtime && !left) out.overtime = true
    const ms = late ? lateMs(e, end, schedule()) : 0
    if (ms) {
      const yes = !left && remembered() ? true : await ask({ kind: 'overtimeOut', entry: e, ms })
      if (yes === null) return null
      if (yes) await repos.punch.markOvertime([e.id])
      if (!left) { out.overtime = !!yes; if (yes) saidYes = Date.now() }
    }
    if (left) { await repos.punch.punchOut([e.personId], end); out.closed.push(e.personId) }
  }
  return out
}

const openWork = async (pred: (e: TimeEntry) => boolean) => (await repos.punch.openEntries()).filter((e) => e.kind === 'work' && pred(e))

export const punch = {
  /** false = cancelled at one of the questions. */
  async in(personIds: string[], jobId: string, opts: PunchOptions = {}): Promise<boolean> {
    const at = opts.at ?? Date.now()
    const s = await settle(await openWork((e) => personIds.includes(e.personId!)), at)
    if (!s) return false
    let overtime = opts.overtime ?? s.overtime
    if (isOffShift(at, schedule())) {
      if (overtime === undefined && remembered()) overtime = true
      if (overtime === undefined) {
        const a = await ask({ kind: 'overtimeIn' })
        if (a === null) return false
        overtime = a === true
      }
      if (overtime) saidYes = Date.now()
    } else overtime = undefined // Inside the shift; if they stay late, it is asked when they leave.
    await repos.punch.punchIn(personIds, jobId, { ...opts, overtime })
    return true
  },
  async out(personIds: string[]): Promise<boolean> {
    const s = await settle(await openWork((e) => personIds.includes(e.personId!)))
    if (!s) return false
    const rest = personIds.filter((p) => !s.closed.includes(p))
    if (rest.length) await repos.punch.punchOut(rest)
    return true
  },
  /** Out at a time picked by hand: the day was already chosen, only overtime may be asked. */
  async outAt(personIds: string[], at: number): Promise<boolean> {
    if (!(await settle(await openWork((e) => personIds.includes(e.personId!)), at, { forgotten: false }))) return false
    await repos.punch.punchOut(personIds, at)
    return true
  },
  /** Finish, skip or mark a stage as done by someone else. `left` are the people who were on it. */
  async closeStage(jobId: string, stageId: string, as: 'done' | 'skipped' | { byOther: string; carryTo?: string }): Promise<{ left: string[]; overtime?: boolean } | null> {
    const s = await settle(await openWork((e) => e.jobId === jobId && e.jobStageId === stageId))
    if (!s) return null
    const left = as === 'done' ? await repos.punch.finishStage(jobId, stageId)
      : as === 'skipped' ? await repos.punch.skipStage(jobId, stageId)
      : await repos.punch.markByOther(jobId, stageId, as.byOther, as.carryTo)
    return { left: [...new Set([...s.closed, ...left])], overtime: s.overtime }
  },
  async removeStage(jobId: string, stageId: string) {
    if (await settle(await openWork((e) => e.jobId === jobId && e.jobStageId === stageId))) await repos.punch.removeStage(jobId, stageId)
  },
  async wait(jobId: string, reasonId: string, note?: string) {
    if (await settle(await openWork((e) => e.jobId === jobId))) await repos.punch.setWaiting(jobId, reasonId, note)
  },
  async finishJob(jobId: string) {
    if (await settle(await openWork((e) => e.jobId === jobId))) await repos.punch.finish(jobId)
  },
  /** Before sending a job: a punch out forgotten on another day would send whole days of work. false = don't send. */
  async beforeSend(jobId: string): Promise<boolean> {
    return !!(await settle(await openWork((e) => e.jobId === jobId), Date.now(), { late: false }))
  },
}
