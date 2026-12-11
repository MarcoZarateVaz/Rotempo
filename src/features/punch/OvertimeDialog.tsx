import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { repos } from '../../data/repositories'
import { MS_MIN, startOfDay } from '../../domain/time'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { CheckIcon, TimerIcon } from '../../ui/icons'
import { WeekdayHint } from '../../ui/WeekdayHint'

interface Props {
  open: boolean
  onClose: () => void
  jobId: string
  stageId?: string
  /** Stage name for the title. */
  stageName: string
  /** People ticked when the dialog opens. */
  personIds?: string[]
}

const dateInput = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const parseDate = (v: string) => {
  const [y, m, d] = v.split('-').map(Number)
  return y && m && d ? new Date(y, m - 1, d).getTime() : NaN
}

export const MAX_OVERTIME_H = 12

/**
 * Add overtime worked on a stage, by hand: who, which day and how many hours.
 * Punching counts only time inside the schedule, so extra time is always entered here.
 */
export function OvertimeDialog({ open, onClose, jobId, stageId, stageName, personIds }: Props) {
  const { t } = useTranslation()
  const people = useLiveQuery(async () => (await repos.people.list()).filter((p) => p.active), [])
  const [who, setWho] = useState<string[]>([])
  const [day, setDay] = useState('')
  const [hours, setHours] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setWho(personIds ?? [])
    setDay(dateInput(Date.now()))
    setHours('')
    setNote('')
    setError('')
  }, [open, personIds])

  const toggle = (id: string) => setWho((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]))
  const save = async () => {
    if (!who.length) return setError(t('punch.pickPeople'))
    const d = parseDate(day)
    if (Number.isNaN(d) || d > startOfDay(Date.now())) return setError(t('overtime.badDay'))
    const h = Number(hours.replace(',', '.'))
    if (!(h > 0) || h > MAX_OVERTIME_H) return setError(t('overtime.badHours', { max: MAX_OVERTIME_H }))
    await repos.punch.addOvertime(who, jobId, stageId, d, Math.round(h * 60) * MS_MIN, note.trim() || undefined)
    onClose()
  }

  return (
    <Modal open={open} title={t('overtime.title', { stage: stageName })} onClose={onClose}
      footer={<><Button big onClick={onClose}>{t('common.cancel')}</Button><Button big mutates variant="primary" icon={TimerIcon} onClick={() => void save()}>{t('overtime.save')}</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-muted">{t('overtime.help')}</p>
        <fieldset>
          <legend className="label mb-2">{t('punch.who')}</legend>
          {!people?.length && <p className="text-muted">{t('punch.noPeople')}</p>}
          <div className="grid grid-cols-2 gap-2">
            {people?.map((p) => {
              const on = who.includes(p.id)
              return (
                <label key={p.id} className={`flex min-h-14 cursor-pointer items-center gap-2 rounded-lg border px-3 transition-colors ${on ? 'border-ok bg-ok/10' : 'border-border hover:bg-surface-3'}`}>
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(p.id)} />
                  <span aria-hidden className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${on ? 'border-ok bg-ok text-on-ok' : 'border-border-strong'}`}>{on && <CheckIcon size={14} />}</span>
                  <span className="block truncate font-medium">{p.name}</span>
                </label>
              )
            })}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">{t('overtime.day')}
            <input type="date" className="input mt-1" value={day} max={dateInput(Date.now())} onChange={(e) => setDay(e.target.value)} />
            <WeekdayHint value={day} />
          </label>
          <label className="label">{t('overtime.hours')}
            <input type="number" inputMode="decimal" min={0.25} max={MAX_OVERTIME_H} step={0.25} className="input mt-1" value={hours} onChange={(e) => setHours(e.target.value)} />
          </label>
        </div>
        <label className="label">{t('sessions.note')}
          <input className="input mt-1" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-alert">{error}</p>}
      </div>
    </Modal>
  )
}
