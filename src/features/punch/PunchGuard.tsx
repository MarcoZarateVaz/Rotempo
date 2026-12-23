import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { addDays, formatHours, fromLocalInput, toLocalInput } from '../../domain/time'
import { isOvernight, shiftDay, shiftEndOn } from '../../domain/schedule'
import { effectiveMs, type OpenDay } from '../../domain/worktime'
import { router } from '../../app/router'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow } from '../../ui/hooks'
import { useDevice } from '../../ui/useDevice'
import { useCovered } from '../../ui/lockLayer'
import { useNames } from '../../ui/useNames'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { CheckIcon, TimerIcon } from '../../ui/icons'
import { SendAfterFinish } from '../jobs/ShareJob'
import { hourUnknown, punch, useGuard, type Answer, type Ask, type Today, type WorkedDay } from './guard'

/** The questions asked before a punch (see guard.ts). Mounted once, over any screen. */
export function PunchGuard() {
  const { t } = useTranslation()
  const f = useFormat()
  const names = useNames()
  const shift = useSettings((s) => s.settings.workSchedule)
  const { ask, answer } = useGuard()
  const entry = ask && 'entry' in ask ? ask.entry : undefined
  const info = useLiveQuery(async () => (entry ? { job: await db.jobs.get(entry.jobId), person: await db.people.get(entry.personId ?? '') } : undefined), [entry])
  // A technician's phone: as soon as the app is opened, the punch outs forgotten and what they go on with today.
  const { owner } = useDevice()
  // Looks again every minute, and right after the PIN with the hour of that moment.
  const tick = useNow(60_000)
  const covered = useCovered()
  const ownerId = owner?.id
  useEffect(() => { if (covered) punch.reopened() }, [covered])
  useEffect(() => {
    if (covered) return
    // Left unanswered since another day: its days are not these any more, so it is asked anew.
    if (ask && 'now' in ask && shiftDay(ask.now, shift) !== shiftDay(Date.now(), shift)) return answer(null)
    if (ownerId && !ask) void punch.review(ownerId)
  }, [ownerId, covered, ask, answer, tick, shift])

  const where = info?.job ? [names.jobTitle(info.job), info.job.orderNumber].filter(Boolean).join(' · ') : ''
  const hours = { start: shift.start, end: shift.end }

  return (
    <>
      {(ask?.kind === 'forgotten' || ask?.kind === 'morning') && <DaysDialog key={`${ask.kind}${ask.now}`} ask={ask} job={where} answer={answer} />}
      {!ask && <SendAfterFinish />}
      <Modal sheet open={ask?.kind === 'overtimeIn' || ask?.kind === 'overtimeOut'} title={t('guard.overtimeTitle')} onClose={() => answer(null)}
        footer={<>
          <Button big onClick={() => answer(null)}>{t('common.cancel')}</Button>
          <Button big onClick={() => answer(false)}>{t('guard.overtimeNo')}</Button>
          <Button big variant="primary" icon={TimerIcon} onClick={() => answer(true)}>{t('guard.overtimeYes')}</Button>
        </>}>
        <div className="space-y-2">
          <p>{ask?.kind === 'overtimeOut' ? t('guard.overtimeOutText', { ...hours, name: info?.person?.name ?? '', hours: formatHours(ask.ms, f.locale) }) : t('guard.overtimeInText', hours)}</p>
          <p className="text-sm text-muted">{t('guard.overtimeHelp')}</p>
        </div>
      </Modal>
    </>
  )
}

/** Yes = left at the end of the shift. `time` ("16:30") is used with No; `off` = did not work that day. */
interface Row { yes: boolean; time: string; off?: boolean }

/**
 * "Did you leave at 4:00?", one row per day left open. All of them start as yes, so it is usually one tap.
 * In the morning it asks "Still working on this?" instead: the days are taken for granted, and only shown to correct them.
 */
function DaysDialog({ ask, job, answer }: { ask: Extract<Ask, { kind: 'forgotten' | 'morning' }>; job: string; answer: (a: Answer) => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const shift = useSettings((s) => s.settings.workSchedule)
  const { days, now, entry } = ask
  const resume = ask.kind === 'morning' ? ask.resume : undefined
  const names = useNames()
  /** Punch in of today, only when they change it. */
  const [from, setFrom] = useState<string | null>(null)
  const [badFrom, setBadFrom] = useState(false)
  /** The rows are on show. In the morning only when asked for, or when there is an hour only they know. */
  const [fixing, setFixing] = useState(!resume || days.some(hourUnknown))
  const [rows, setRows] = useState<Row[]>(() => days.map((d) => ({ yes: d.end !== undefined || !!d.running, time: '' })))
  const [tried, setTried] = useState(false)
  const set = (i: number, r: Partial<Row>) => setRows((all) => all.map((x, k) => (k === i ? { ...x, ...r } : x)))
  const hour = (at: number) => new Date(at).toLocaleTimeString(f.locale, { hour: 'numeric', minute: '2-digit' })

  /** The day as answered; null = did not work, undefined = the time is missing or impossible. */
  const worked = (d: OpenDay, r: Row): WorkedDay | null | undefined => {
    if (d.running) return { startAt: d.start }
    if (r.off) return null
    if (r.yes) return { startAt: d.start, endAt: d.end }
    let endAt = r.time ? fromLocalInput(`${toLocalInput(d.start).slice(0, 10)}T${r.time}`) : NaN
    // A night shift ends the next morning.
    if (isOvernight(shift) && endAt <= d.start) endAt = addDays(endAt, 1)
    if (Number.isNaN(endAt) || endAt <= d.start || endAt > now + 60_000) return undefined
    // Past the end of the shift it is overtime: they said so themselves, no need to ask again.
    return { startAt: d.start, endAt, ...(endAt > shiftEndOn(shiftDay(d.start, shift), shift) ? { overtime: true } : {}) }
  }
  const result = days.map((d, i) => worked(d, rows[i]!))
  const ms = (w: WorkedDay | null | undefined, i: number) => (w ? effectiveMs({ ...w, overtime: w.overtime || (i === 0 && entry?.overtime), personId: entry?.personId }, now, shift) : 0)
  /** Full days in a row without opening the app: maybe they were not there at all (1.42). */
  const away = days.filter((d, i) => i > 0 && !d.running)
  const allOff = days.every((d, i) => i === 0 || !!d.running || !!rows[i]!.off)
  const setAway = (off: boolean) => setRows((all) => all.map((x, k) => (k > 0 && !days[k]!.running ? { yes: !off && days[k]!.end !== undefined, time: '', off } : x)))
  const allYes = rows.every((r) => r.yes && !r.off)
  const asked = days.filter((d) => !d.running).length

  const save = () => {
    if (result.some((w) => w === undefined)) return setTried(true)
    answer({ days: result.filter((w): w is WorkedDay => !!w) })
  }
  const saveToday = (is: Today['is']) => {
    if (result.some((w) => w === undefined)) return setTried(true)
    let today: Today = { is: 'off' }
    if (is === 'other') today = { is }
    if (is === 'yes') {
      let at = from === null ? resume!.from : fromLocalInput(`${toLocalInput(now).slice(0, 10)}T${from}`)
      // After midnight on a night shift, 22:00 was yesterday.
      if (isOvernight(shift) && at > Date.now()) at = addDays(at, -1)
      if (Number.isNaN(at) || at > Date.now()) return setBadFrom(true)
      today = { is, at }
    }
    answer({ days: result.filter((w): w is WorkedDay => !!w), today })
    if (is === 'other') void router.navigate('/work')
  }
  // In the morning, closing leaves everything as it is: work left open goes on counting the shift.
  // Otherwise the end of the shift is taken for granted. Coming in after it, only the punch in is known.
  const dismiss = () => answer({ closed: true, days: resume ? [] : days.map((d) => ({ startAt: d.start, endAt: d.running ? undefined : d.end ?? d.start })) })

  const dayName = (at: number) => {
    const ago = Math.round((shiftDay(now, shift) - shiftDay(at, shift)) / 86_400_000)
    if (ago <= 2) return t(`guard.day${ago}`)
    const w = new Date(at).toLocaleDateString(f.locale, { weekday: 'long' })
    return w.charAt(0).toUpperCase() + w.slice(1)
  }
  const choice = (on: boolean, tone: string, label: ReactNode, onClick: () => void) => (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`flex min-h-12 items-center justify-center gap-1.5 rounded-lg border px-2 font-semibold ${on ? tone : 'border-border bg-surface-3 text-text'}`}>{on && <CheckIcon size={16} aria-hidden />}{label}</button>
  )
  const end = hour(shiftEndOn(shiftDay(now, shift), shift))
  return (
    <Modal sheet open title={resume ? t('guard.stillOn') : t('guard.daysTitle', { time: end })} onClose={dismiss}
      footer={resume ? <>
        <Button variant="go" icon={CheckIcon} className="min-h-14 w-full text-lg" onClick={() => saveToday('yes')}>{t('guard.stillYes')}</Button>
        <Button className="w-full" onClick={() => saveToday('other')}>{t('guard.stillOther')}</Button>
        <Button className="w-full" onClick={() => saveToday('off')}>{t('guard.stillOff')}</Button>
      </> : <Button big variant={allYes ? 'go' : 'primary'} icon={CheckIcon} className="w-full" onClick={save}>{allYes ? t(asked > 1 ? 'guard.confirmAll' : 'guard.confirm') : t('common.save')}</Button>}>
      <div className="space-y-3">
        {resume && (
          <div className="rounded-xl border border-border p-3" data-testid="resume">
            <p className="font-mono text-xl font-bold tracking-tight">{resume.job.orderNumber || t('jobs.noOrder')}</p>
            <p className="text-sm text-muted">{names.jobTitle(resume.job)}</p>
            <p className="mt-1.5 text-lg font-semibold">{resume.stage ? `${t('quick.stageOf', { n: resume.n, total: resume.total })} · ${names.stage(resume.stage.stageTemplateId)}` : t('quick.wholeJob')}</p>
            <div className="mt-2 border-t border-border pt-2">
              {from === null ? (
                <p className="flex items-center justify-between gap-2"><span>{t('guard.todayIn')} <b className="font-semibold">{hour(resume.from)}</b></span>
                  <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => setFrom(toLocalInput(resume.from).slice(11))}>{t('guard.changeTime')}</button></p>
              ) : (
                <label className="label block">{t('punch.inAt')}
                  <input type="time" className="input mt-1" value={from} onChange={(e) => { setFrom(e.target.value); setBadFrom(false) }} />
                </label>
              )}
              {badFrom && <p role="alert" className="mt-1 text-sm text-alert">{t('guard.badIn')}</p>}
            </div>
          </div>
        )}
        {resume && days.length > 0 && !fixing && (
          <p className="flex items-center justify-between gap-3 text-sm text-muted">
            <span>{t('guard.assumed', { days: new Intl.ListFormat(f.locale).format(days.filter((_, i) => !rows[i]!.off).map((d, i) => (i ? dayName(d.start).toLocaleLowerCase(f.locale) : dayName(d.start)))), time: end })}</span>
            <button type="button" className="min-h-11 shrink-0 underline underline-offset-4" onClick={() => setFixing(true)}>{t('guard.fix')}</button>
          </p>
        )}
        {resume && !fixing && away.length > 0 && (allOff
          ? <p className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm font-medium" data-testid="away">
              <span>{t('guard.awaySet', { days: new Intl.ListFormat(f.locale).format(away.map((d) => dayName(d.start).toLocaleLowerCase(f.locale))) })}</span>
              <button type="button" className="min-h-11 shrink-0 font-normal underline underline-offset-4" onClick={() => setAway(false)}>{t('timer.undo')}</button>
            </p>
          : <Button className="w-full" onClick={() => setAway(true)}>{t('guard.away', { count: away.length, days: new Intl.ListFormat(f.locale).format(away.map((d) => dayName(d.start).toLocaleLowerCase(f.locale))) })}</Button>)}
        {fixing && <>
        {resume && <h3 className="font-semibold">{t('guard.daysTitle', { time: end })}</h3>}
        {entry && !resume && <p className="text-sm text-muted">{job && <>{job}<br /></>}{t('guard.daysIn', { time: f.dateTime(entry.startAt) })}</p>}
        <ul className="space-y-2">
          {days.map((d, i) => {
            const r = rows[i]!
            const w = result[i]
            return (
              <li key={d.start} className="rounded-xl border border-border p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <p><b className="font-semibold">{dayName(d.start)}</b> <span className="text-sm text-muted">{f.weekday(d.start)}</span></p>
                  <span className="readout shrink-0 text-sm">{w === undefined ? '—' : formatHours(ms(w, i), f.locale)}</span>
                </div>
                {d.running ? (
                  <p className="mt-1.5 flex items-center gap-2 text-sm font-medium text-ok"><span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-ok" />{t('guard.running', { time: hour(d.start) })}</p>
                ) : (
                  <div role="group" aria-label={dayName(d.start)}>
                    {d.end !== undefined && (
                      <div className="mt-2 grid grid-cols-[2fr_1fr] gap-2">
                        {choice(r.yes && !r.off, 'border-transparent bg-ok text-on-ok', t('guard.yes', { time: hour(d.end) }), () => set(i, { yes: true, off: false }))}
                        {choice(!r.yes || !!r.off, 'border-transparent bg-accent text-on-accent', t('guard.no'), () => set(i, { yes: false, off: false }))}
                      </div>
                    )}
                    {!r.yes && !r.off && (
                      <label className="label mt-2 block">{t('guard.leftAt')}
                        <input type="time" className="input mt-1" value={r.time} onChange={(e) => set(i, { time: e.target.value })} />
                      </label>
                    )}
                    {!r.yes && !r.off && (r.time || tried) && w === undefined && <p role="alert" className="mt-1 text-sm text-alert">{t(r.time ? 'guard.badTime' : 'guard.timeRequired')}</p>}
                    {/* The first day has a real punch in, so they did work. */}
                    {!r.yes && i > 0 && (r.off ? <p className="mt-2 text-sm font-medium">{t('guard.dayOffSet')}</p>
                      : <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => set(i, { off: true })}>{t('guard.dayOff')}</button>)}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        <p className="text-right font-semibold">{t('guard.total', { hours: formatHours(result.reduce((a, w, i) => a + ms(w, i), 0), f.locale) })}</p>
        </>}
      </div>
    </Modal>
  )
}
