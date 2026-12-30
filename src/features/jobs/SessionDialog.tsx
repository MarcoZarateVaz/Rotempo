import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import type { TimeEntry } from '../../domain/types'
import { overlapping } from '../../domain/lateEntry'
import { addDays, fromLocalInput, toLocalInput, MS_HOUR, MS_MIN, startOfDay } from '../../domain/time'
import { addWorkTime, dayWindows, shiftOf } from '../../domain/worktime'
import { repos } from '../../data/repositories'
import { useSettings } from '../../stores/settingsStore'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { useFormat } from '../../ui/hooks'
import { useNames } from '../../ui/useNames'
import { WeekdayHint } from '../../ui/WeekdayHint'

interface Props {
  open: boolean
  /** Job the session belongs to; omitted = pick it in the dialog (manual capture from the punch board). */
  jobId?: string
  entry?: TimeEntry
  /** Stage preselected for a new session (from a stage's times on the board). */
  stageId?: string
  onClose: () => void
}

const today = () => toLocalInput(Date.now()).slice(0, 10)

/**
 * Manual time capture and correction: who, which job and stage, and either a start
 * and end or just a duration (laid out from the start of that day along the schedule).
 * A new work session for several people creates one session per person.
 */
export function SessionDialog({ open, jobId, entry, stageId: presetStage, onClose }: Props) {
  const { t } = useTranslation()
  const names = useNames()
  const f = useFormat()
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [job, setJob] = useState('')
  const [kind, setKind] = useState<'work' | 'pause'>('work')
  const [who, setWho] = useState<string[]>([])
  const [stageId, setStageId] = useState('')
  const [reasonId, setReasonId] = useState('')
  const [mode, setMode] = useState<'range' | 'duration'>('range')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [day, setDay] = useState(today())
  const [hours, setHours] = useState('')
  const [minutes, setMinutes] = useState('')
  const [overtime, setOvertime] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  /** The hours that were warned about as counted twice: saving them again goes ahead. */
  const [anyway, setAnyway] = useState('')

  const data = useLiveQuery(async () => ({
    people: (await repos.people.list()),
    jobs: (await db.jobs.toArray()).filter((j) => !j.deletedAt).sort((a, b) => b.updatedAt - a.updatedAt),
    reasons: (await db.pauseReasons.orderBy('order').toArray()).filter((r) => !r.deletedAt && r.category !== 'nonWorking'),
  }), [])
  const stages = useLiveQuery(async () => (job ? (await db.jobStages.where('jobId').equals(job).sortBy('order')).filter((s) => !s.deletedAt) : []), [job])

  useEffect(() => {
    if (!open) return
    const now = Date.now()
    setJob(entry?.jobId ?? jobId ?? '')
    setKind(entry?.kind ?? 'work')
    setWho(entry?.personId ? [entry.personId] : [])
    setStageId(entry?.jobStageId ?? presetStage ?? '')
    setReasonId(entry?.pauseReasonId ?? '')
    setMode('range')
    setStart(toLocalInput(entry?.startAt ?? now - MS_HOUR))
    setEnd(entry?.endAt ? toLocalInput(entry.endAt) : entry ? '' : toLocalInput(now))
    setDay(today())
    setHours('')
    setMinutes('')
    setOvertime(!!entry?.overtime)
    setNote(entry?.note ?? '')
    setError('')
    setAnyway('')
  }, [open, entry, jobId, presetStage])

  // Default stage for a new session: the job's active stage, else the first pending one.
  useEffect(() => {
    if (!stages || entry?.jobStageId) return
    setStageId((cur) => (stages.some((s) => s.id === cur) ? cur : (stages.find((s) => s.status === 'active') ?? stages.find((s) => s.status !== 'done') ?? stages[0])?.id ?? ''))
  }, [stages, entry])
  useEffect(() => {
    if (!reasonId && data?.reasons[0]) setReasonId(data.reasons[0].id)
  }, [data, reasonId])

  const toggle = (id: string) => setWho((w) => (entry ? [id] : w.includes(id) ? w.filter((x) => x !== id) : [...w, id]))

  const save = async () => {
    if (!job) return setError(t('punch.pickJob'))
    const people = who.length ? who : [undefined]
    const taken = await db.timeEntries.where('personId').anyOf(who).toArray()
    const now = Date.now()
    const busy = (pid: string | undefined, from: number, to: number) => (kind === 'work' ? overlapping(taken.filter((x) => x.personId === pid), from, to, now, entry?.id) : undefined)
    /** One session per person: the same hours for everyone, or laid out in each one's day when only the duration is known. */
    const spans: Array<{ personId?: string; startAt: number; endAt?: number; overtime?: boolean }> = []
    if (mode === 'duration') {
      const num = (v: string) => (v.trim() ? Number(v.replace(',', '.')) : 0)
      const ms = Math.round(num(hours) * MS_HOUR + num(minutes) * MS_MIN)
      const d0 = fromLocalInput(`${day}T00:00`)
      if (!ms || ms < MS_MIN || Number.isNaN(d0)) return setError(t('sessions.invalid'))
      for (const personId of people) {
        // Start at the shift start of that day and follow the schedule. On the lead's phone, with the shift of whoever it is.
        const shift = shiftOf({ personId, shift: personId ? (await db.people.get(personId))?.shift : undefined, startAt: d0 }, schedule)
        const windows = dayWindows(d0, shift)
        // Not a work day: the time only counts as overtime.
        const [h = '7', m = '0'] = shift.start.split(':')
        const first = windows[0]?.[0] ?? startOfDay(d0) + (Number(h) * 60 + Number(m)) * MS_MIN
        const endOf = (from: number) => (windows.length ? addWorkTime(from, ms, shift) : from + ms)
        // After what they already have that day, while it fits; if it doesn't, it is asked below.
        let from = first
        for (let b = busy(personId, from, endOf(from)); b; b = busy(personId, from, endOf(from))) from = b.endAt ?? now
        if (from !== first && endOf(from) > (windows.at(-1)?.[1] ?? addDays(d0, 1))) from = first
        spans.push({ personId, startAt: from, endAt: endOf(from), overtime: !windows.length })
      }
    } else {
      const startAt = fromLocalInput(start)
      const endAt = end ? fromLocalInput(end) : undefined
      if (Number.isNaN(startAt) || (endAt !== undefined && Number.isNaN(endAt))) return setError(t('sessions.invalid'))
      if (endAt !== undefined && endAt <= startAt) return setError(t('sessions.endBeforeStart'))
      if (!entry && endAt === undefined) return setError(t('sessions.endRequired'))
      for (const personId of people) spans.push({ personId, startAt, endAt })
    }
    if (kind === 'work' && !who.length) return setError(t('punch.pickPeople'))
    // Correcting only the note or the stage asks nothing: the hours were already there.
    const sameTime = entry && mode === 'range' && entry.personId === who[0] && start === toLocalInput(entry.startAt) && end === (entry.endAt ? toLocalInput(entry.endAt) : '')
    const twice = sameTime ? undefined : spans.map((x) => busy(x.personId, x.startAt, x.endAt ?? now)).find((x) => !!x)
    const asked = JSON.stringify(spans)
    if (twice && anyway !== asked) {
      setAnyway(asked)
      return setError(t('sessions.overlap', { person: data?.people.find((p) => p.id === twice.personId)?.name ?? '', from: f.dateTime(twice.startAt), to: f.time(twice.endAt ?? now) }))
    }
    const rowOf = (x: (typeof spans)[number]) => ({
      kind, startAt: x.startAt, endAt: x.endAt, note: note || undefined,
      jobStageId: stages?.length ? stageId || undefined : undefined,
      pauseReasonId: kind === 'pause' ? reasonId || undefined : undefined,
      overtime: kind === 'work' && (overtime || x.overtime) ? true : undefined,
      personId: kind === 'work' ? x.personId : undefined,
    })
    if (entry) {
      try {
        await repos.entries.update(entry.id, { ...rowOf(spans[0]!), jobId: job })
      } catch (err) {
        return setError(t((err as Error).message === 'already-open' ? 'sessions.alreadyOpen' : 'sessions.invalid'))
      }
    } else for (const x of kind === 'pause' ? spans.slice(0, 1) : spans) await repos.entries.add({ jobId: job, ...rowOf(x) })
    onClose()
  }

  return (
    <Modal open={open} title={entry ? t('sessions.edit') : t('sessions.add')} onClose={onClose}
      footer={<><Button onClick={onClose}>{t('common.cancel')}</Button><Button variant="primary" onClick={() => void save()}>{t(anyway ? 'sessions.saveAnyway' : 'common.save')}</Button></>}>
      <div className="space-y-3">
        {!jobId && (
          <label className="label">{t('punch.job')}
            <select className="input mt-1" value={job} onChange={(e) => { setJob(e.target.value); setStageId('') }}>
              <option value="">—</option>
              {data?.jobs.map((j) => <option key={j.id} value={j.id}>{names.jobTitle(j)}{j.orderNumber ? ` · ${j.orderNumber}` : ''}</option>)}
            </select>
          </label>
        )}
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="label mb-1">{t('sessions.kind')}</legend>
          {(['work', 'pause'] as const).map((k) => (
            <label key={k} className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3">
              <input type="radio" checked={kind === k} onChange={() => setKind(k)} /> {t(`sessions.${k}`)}
            </label>
          ))}
        </fieldset>
        {kind === 'work' && (
          <fieldset>
            <legend className="label mb-1">{entry ? t('sessions.person') : t('sessions.people')}</legend>
            {!data?.people.length && <p className="text-sm text-muted">{t('punch.noPeople')}</p>}
            <div className="grid grid-cols-2 gap-2">
              {data?.people.filter((p) => p.active || who.includes(p.id)).map((p) => (
                <label key={p.id} className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 ${who.includes(p.id) ? 'border-ok bg-ok/10' : 'border-border'}`}>
                  <input type={entry ? 'radio' : 'checkbox'} checked={who.includes(p.id)} onChange={() => toggle(p.id)} />
                  <span className="truncate">{p.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {!!stages?.length && (
          <label className="label">{t('sessions.stage')}
            <select className="input mt-1" value={stageId} onChange={(e) => setStageId(e.target.value)}>
              {stages.map((s) => <option key={s.id} value={s.id}>{names.stage(s.stageTemplateId)}</option>)}
            </select>
          </label>
        )}
        {kind === 'pause' && (
          <label className="label">{t('punch.waitReason')}
            <select className="input mt-1" value={reasonId} onChange={(e) => setReasonId(e.target.value)}>
              {data?.reasons.map((r) => <option key={r.id} value={r.id}>{names.reason(r.id)}</option>)}
            </select>
          </label>
        )}
        {!entry && (
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="label mb-1">{t('sessions.mode')}</legend>
            {(['range', 'duration'] as const).map((m) => (
              <label key={m} className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3">
                <input type="radio" checked={mode === m} onChange={() => setMode(m)} /> {t(`sessions.mode_${m}`)}
              </label>
            ))}
          </fieldset>
        )}
        {mode === 'range' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="label">{t('sessions.start')}
              <input type="datetime-local" className="input mt-1" value={start} onChange={(e) => setStart(e.target.value)} />
            <WeekdayHint value={start} />
            </label>
            <label className="label">{t('sessions.end')}
              <input type="datetime-local" className="input mt-1" value={end} onChange={(e) => setEnd(e.target.value)} />
            <WeekdayHint value={end} />
              {entry && !entry.endAt && <span className="mt-1 block text-xs font-normal">{t('sessions.openEndHelp')}</span>}
            </label>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="label">{t('sessions.date')}
              <input type="date" className="input mt-1" value={day} onChange={(e) => setDay(e.target.value)} />
            <WeekdayHint value={day} />
            </label>
            <fieldset className="label">
              <legend>{t('sessions.duration')}</legend>
              <div className="mt-1 flex items-center gap-2">
                <input inputMode="numeric" className="input w-20" placeholder="2" aria-label={t('sessions.durationHours')} value={hours} onChange={(e) => setHours(e.target.value)} />
                <span className="text-sm text-muted">h</span>
                <input inputMode="numeric" className="input w-20" placeholder="30" aria-label={t('sessions.durationMinutes')} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
                <span className="text-sm text-muted">min</span>
              </div>
            </fieldset>
            <p className="text-sm text-muted sm:col-span-2">{t('sessions.durationHelp')}</p>
          </div>
        )}
        {kind === 'work' && (
          <label className="flex min-h-11 items-start gap-3">
            <input type="checkbox" className="mt-1 h-5 w-5" checked={overtime} onChange={(e) => setOvertime(e.target.checked)} />
            <span>
              <span className="font-medium">{t('punch.overtime')}</span>
              <span className="block text-sm text-muted">{t('punch.overtimeHelp')}</span>
            </span>
          </label>
        )}
        <label className="label">{t('sessions.note')}
          <input className="input mt-1" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-alert">{error}</p>}
      </div>
    </Modal>
  )
}
