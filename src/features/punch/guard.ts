import { create } from 'zustand'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import { isComplete } from '../../data/punchService'
import { dayKey } from '../../domain/time'
import { isOvernight, isWorkDay, shiftDay, shiftDayStart, shiftEndOn, shiftStartOn } from '../../domain/schedule'
import type { PunchOptions } from '../../data/punchService'
import type { Job, JobStage, TimeEntry } from '../../domain/types'
import { MS_HOUR, startOfDay } from '../../domain/time'
import { isForgotten, isOffShift, lateMs, openDays, type OpenDay } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'

/**
 * Questions before a punch, so time is never counted or dropped in silence:
 *  - the session has been open since an earlier day: they are taken to have worked the shift each day, without
 *    asking (Joker: nobody should need the phone to punch out). Only a punch in after the shift has to be asked.
 *  - punching in, or leaving, outside the shift: is it overtime? (without it that time counts nothing)
 * The buttons call `punch.*` from here instead of the service; <PunchGuard /> shows the questions.
 */
export type Ask =
  | { kind: 'forgotten'; entry: TimeEntry; days: OpenDay[]; now: number }
  | { kind: 'morning'; resume: Resume; entry?: TimeEntry; days: OpenDay[]; now: number }
  | { kind: 'overtimeIn' }
  | { kind: 'overtimeOut'; entry: TimeEntry; ms: number }
/** What the technician was on last, to go on with it today with one tap. */
export interface Resume {
  job: Job
  stage?: JobStage
  /** 1-based position of the stage, and how many there are. */
  n: number
  total: number
  /** Punch in proposed: the start of the shift, or now if it has not started. */
  from: number
}
export type WorkedDay = { startAt: number; endAt?: number; overtime?: boolean }
/** forgotten: the days as they were (`closed`: the window was closed, so what was taken for granted stays). overtime: yes or no. null = cancelled. */
export type Answer = { days: WorkedDay[]; closed?: boolean; today?: Today } | boolean | null

/** morning: still on it (from when), going to something else, or not working today. */
export type Today = { is: 'yes'; at: number } | { is: 'other' } | { is: 'off' }

interface GuardState {
  ask: Ask | null
  answer: (a: Answer) => void
}
export const useGuard = create<GuardState>(() => ({ ask: null, answer: () => undefined }))

/** The job just finished on a technician's phone, to offer sending it to the lead right away (1.42). */
export const useJustFinished = create<{ jobId: string | null }>(() => ({ jobId: null }))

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
  /** People whose forgotten session was settled and who are not working any more. */
  closed: string[]
  /** Whether the work they are leaving was overtime (undefined = nobody asked). */
  overtime?: boolean
}

/** They came in after the end of the shift, so nobody but them knows when they left. */
export const hourUnknown = (d: OpenDay) => d.end === undefined && !d.running

/** Asks what is needed about sessions about to be closed at `at`. null = cancelled, so the punch must not go on. */
async function settle(...args: Parameters<typeof settleEach>): Promise<Settled | null> {
  settling++
  try { return await settleEach(...args) } finally { settling-- }
}
let settling = 0
async function settleEach(list: TimeEntry[], at = Date.now(), { forgotten = true, late = true } = {}): Promise<Settled | null> {
  const out: Settled = { closed: [] }
  for (const e of list) {
    if (e.kind !== 'work' || !e.personId) continue
    if (forgotten && isForgotten(e, at, e.shift ?? schedule())) {
      const days = openDays(e.startAt, at, e.shift ?? schedule())
      let worked: WorkedDay[] = days.map((d) => ({ startAt: d.start, endAt: d.end }))
      if (days.some(hourUnknown)) {
        const a = await ask({ kind: 'forgotten', entry: e, days, now: at })
        if (!a || a === true) return null
        worked = a.days
        if (a.closed) { await repos.punch.splitForgotten(e.id, worked); return null }
      }
      await repos.punch.splitForgotten(e.id, worked)
      if (worked.every((d) => d.endAt !== undefined)) out.closed.push(e.personId)
      continue
    }
    if (e.overtime) out.overtime = true
    const ms = late ? lateMs(e, at, e.shift ?? schedule()) : 0
    if (ms) {
      const yes = remembered() ? true : await ask({ kind: 'overtimeOut', entry: e, ms })
      if (yes === null) return null
      if (yes) { await repos.punch.markOvertime([e.id]); saidYes = Date.now() }
      out.overtime = !!yes
    }
  }
  return out
}

const openWork = async (pred: (e: TimeEntry) => boolean) => (await repos.punch.openEntries()).filter((e) => e.kind === 'work' && pred(e))

/** "Still working on this?" is asked once a day: the day it was answered, on this phone. */
const ASKED_KEY = `rotempo${__APP_CHANNEL__ === 'beta' ? '-beta' : ''}.morningAsked`
const askedToday = () => { try { return localStorage.getItem(ASKED_KEY) === dayKey(shiftDay(Date.now(), schedule())) } catch { return false } }
const markAsked = () => { try { localStorage.setItem(ASKED_KEY, dayKey(shiftDay(Date.now(), schedule()))) } catch { /* private mode: it asks again */ } }
/** Closed without answering: not asked again until the app is opened (or unlocked) again. */
let putOff = false

/** The job and stage to go on with today, or nothing when the question makes no sense. */
async function resumeToday(personId: string, now: number, forgotten?: TimeEntry): Promise<Resume | undefined> {
  const s = schedule()
  const today = shiftDay(now, s)
  // Not in the small hours; for a night shift, not until it is about to start.
  const early = isOvernight(s) ? shiftStartOn(today, s) - 2 * MS_HOUR : today + 5 * MS_HOUR
  if (putOff || !isWorkDay(today, s) || now >= shiftEndOn(today, s) || now < early) return undefined
  let last = forgotten
  if (!last) {
    if (askedToday()) return undefined
    const all = (await db.timeEntries.where('personId').equals(personId).toArray()).filter((e) => !e.deletedAt && e.kind === 'work')
    // Already punched in today, or still in.
    if (all.some((e) => (e.endAt ?? Infinity) > shiftDayStart(now, s))) return undefined
    last = all.sort((a, b) => b.startAt - a.startAt)[0]
  }
  const job = last && (await db.jobs.get(last.jobId))
  if (!last || !job || job.deletedAt || job.status === 'done' || job.status === 'shipped') return undefined
  // On hold: there is nothing to go on with until it is taken off.
  if ((await repos.punch.openEntries()).some((e) => e.jobId === job.id && e.kind === 'pause')) return undefined
  const from = Math.min(now, shiftStartOn(today, s))
  if (job.timingMode !== 'stages') return { job, n: 0, total: 0, from }
  const stages = (await db.jobStages.where('jobId').equals(job.id).sortBy('order')).filter((x) => !x.deletedAt)
  if (!stages.length) return { job, n: 0, total: 0, from }
  // The stage they were on, or the job's current one if that one was finished.
  const stage = stages.find((x) => x.id === last.jobStageId && !isComplete(x)) ?? stages.find((x) => x.status === 'active') ?? stages.find((x) => !isComplete(x))
  return stage && { job, stage, n: stages.indexOf(stage) + 1, total: stages.length, from }
}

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
  /** They were already working before punching in: the open session starts at `at` instead. false = cancelled. */
  async moveIn(entry: TimeEntry, at: number): Promise<boolean> {
    let overtime = entry.overtime
    if (!overtime && isOffShift(at, entry.shift ?? schedule())) {
      const a = remembered() || (await ask({ kind: 'overtimeIn' }))
      if (a === null) return false
      overtime = a === true
      if (overtime) saidYes = Date.now()
    }
    await repos.punch.movePunchIn(entry.id, at, overtime)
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
  async finishJob(jobId: string, whole = false) {
    if (!(await settle(await openWork((e) => e.jobId === jobId)))) return
    await repos.punch.finish(jobId, whole)
    if (useSettings.getState().settings.deviceRole === 'tech') useJustFinished.setState({ jobId })
  },
  /** The app is locked or was put away: what was closed without answering may be asked again. */
  reopened() { putOff = false },
  /**
   * On opening the app (a technician's phone), one question: do they go on today with what they were doing?
   * Work left open keeps counting the shift of each day, also if they never answer.
   */
  async review(personId: string) {
    // An answer is still being saved: the session looks open for a moment more.
    if (settling) return
    settling++
    try {
      const now = Date.now()
      const entry = (await openWork((e) => e.personId === personId)).find((e) => isForgotten(e, now, schedule()))
      const resume = await resumeToday(personId, now, entry)
      if (!resume) return
      const days = entry ? openDays(entry.startAt, now, schedule()).filter((d) => !d.running) : []
      const a = await ask({ kind: 'morning', resume, entry, days, now })
      if (!a || a === true) return
      if (a.closed) { putOff = true; return }
      const today: WorkedDay[] = []
      if (a.today?.is === 'yes') {
        const { at } = a.today
        // Well before the shift: the same question as any other punch in at that hour.
        const overtime = isOffShift(at, schedule()) && (remembered() || (await ask({ kind: 'overtimeIn' })) === true)
        if (overtime) saidYes = Date.now()
        today.push({ startAt: at, ...(overtime ? { overtime } : {}) })
      }
      if (entry) await repos.punch.splitForgotten(entry.id, [...a.days, ...today])
      else if (today[0]) await repos.punch.punchIn([personId], resume.job.id, { stageId: resume.stage?.id, at: today[0].startAt, overtime: today[0].overtime })
      markAsked()
    } finally { settling-- }
  },
  /** Before sending a job: a punch out forgotten on another day would send whole days of work. false = don't send. */
  async beforeSend(jobId: string): Promise<boolean> {
    return !!(await settle(await openWork((e) => e.jobId === jobId), Date.now(), { late: false }))
  },
}
