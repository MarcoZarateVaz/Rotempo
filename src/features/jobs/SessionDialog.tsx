import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { JobStage, PauseReason, TimeEntry } from '../../domain/types'
import { fromLocalInput, toLocalInput, MS_HOUR } from '../../domain/time'
import { repos } from '../../data/repositories'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { useNames } from '../../ui/useNames'

interface Props {
  open: boolean
  jobId: string
  stages: JobStage[]
  reasons: PauseReason[]
  entry?: TimeEntry
  onClose: () => void
}

/** Add or correct a session with start/end date and time (retroactive time, forgotten clock-outs). */
export function SessionDialog({ open, jobId, stages, reasons, entry, onClose }: Props) {
  const { t } = useTranslation()
  const names = useNames()
  const [kind, setKind] = useState<'work' | 'pause'>('work')
  const [stageId, setStageId] = useState('')
  const [reasonId, setReasonId] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    const now = Date.now()
    setKind(entry?.kind ?? 'work')
    setStageId(entry?.jobStageId ?? stages.find((s) => s.status !== 'done')?.id ?? stages[0]?.id ?? '')
    setReasonId(entry?.pauseReasonId ?? reasons[0]?.id ?? '')
    setStart(toLocalInput(entry?.startAt ?? now - MS_HOUR))
    setEnd(entry?.endAt ? toLocalInput(entry.endAt) : entry ? '' : toLocalInput(now))
    setNote(entry?.note ?? '')
    setError('')
  }, [open, entry, stages, reasons])

  const save = async () => {
    const s = fromLocalInput(start)
    const e = end ? fromLocalInput(end) : undefined
    if (Number.isNaN(s) || (e !== undefined && Number.isNaN(e))) return setError(t('sessions.invalid'))
    if (e !== undefined && e <= s) return setError(t('sessions.endBeforeStart'))
    if (!entry && e === undefined) return setError(t('sessions.endRequired'))
    const data = {
      kind, startAt: s, endAt: e, note: note || undefined,
      jobStageId: stages.length ? stageId || undefined : undefined,
      pauseReasonId: kind === 'pause' ? reasonId || undefined : undefined,
    }
    if (entry) await repos.entries.update(entry.id, data)
    else await repos.entries.add({ jobId, ...data })
    onClose()
  }

  return (
    <Modal open={open} title={entry ? t('sessions.edit') : t('sessions.add')} onClose={onClose}
      footer={<><Button onClick={onClose}>{t('common.cancel')}</Button><Button variant="primary" mutates onClick={() => void save()}>{t('common.save')}</Button></>}>
      <div className="space-y-3">
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="label mb-1">{t('sessions.kind')}</legend>
          {(['work', 'pause'] as const).map((k) => (
            <label key={k} className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3">
              <input type="radio" checked={kind === k} onChange={() => setKind(k)} /> {t(`sessions.${k}`)}
            </label>
          ))}
        </fieldset>
        {stages.length > 0 && (
          <label className="label">{t('sessions.stage')}
            <select className="input mt-1" value={stageId} onChange={(e) => setStageId(e.target.value)}>
              {stages.map((s) => <option key={s.id} value={s.id}>{names.stage(s.stageTemplateId)}</option>)}
            </select>
          </label>
        )}
        {kind === 'pause' && (
          <label className="label">{t('timer.pauseReason')}
            <select className="input mt-1" value={reasonId} onChange={(e) => setReasonId(e.target.value)}>
              {reasons.map((r) => <option key={r.id} value={r.id}>{names.reason(r.id)}</option>)}
            </select>
          </label>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="label">{t('sessions.start')}
            <input type="datetime-local" className="input mt-1" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="label">{t('sessions.end')}
            <input type="datetime-local" className="input mt-1" value={end} onChange={(e) => setEnd(e.target.value)} />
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
