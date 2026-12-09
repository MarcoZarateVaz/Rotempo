import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import { isOutsideSchedule } from '../../domain/worktime'
import { fromLocalInput, toLocalInput } from '../../domain/time'
import { useSettings } from '../../stores/settingsStore'
import { useNames } from '../../ui/useNames'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { CheckIcon, PunchInIcon } from '../../ui/icons'

interface Props {
  open: boolean
  onClose: () => void
  /** People ticked when the dialog opens. */
  personIds?: string[]
  /** Job chosen when the dialog opens (hides the job list). */
  jobId?: string
  /** Stage chosen when the dialog opens. */
  stageId?: string
  /** A line shown at the top (e.g. after finishing a stage). */
  hint?: string
}

/**
 * Punch one or more people into a job stage. The time defaults to now and can be moved
 * back when someone forgot to punch. The area lead does it for each person.
 */
export function PunchDialog({ open, onClose, personIds, jobId, stageId, hint }: Props) {
  const { t } = useTranslation()
  const names = useNames()
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [who, setWho] = useState<string[]>([])
  const [job, setJob] = useState('')
  const [stage, setStage] = useState('')
  const [overtime, setOvertime] = useState(false)
  const [at, setAt] = useState('')
  // The field shows minutes only; untouched it means "right now", to the second.
  const [initialAt, setInitialAt] = useState('')
  const [error, setError] = useState('')

  const data = useLiveQuery(async () => ({
    people: (await repos.people.list()).filter((p) => p.active),
    jobs: (await db.jobs.toArray()).filter((j) => !j.deletedAt && j.status !== 'done' && j.status !== 'shipped').sort((a, b) => b.updatedAt - a.updatedAt),
  }), [])
  const stages = useLiveQuery(async () => (job ? (await db.jobStages.where('jobId').equals(job).sortBy('order')).filter((s) => !s.deletedAt) : []), [job])

  useEffect(() => {
    if (!open) return
    setWho(personIds ?? [])
    setJob(jobId ?? '')
    setOvertime(isOutsideSchedule(Date.now(), schedule))
    const nowInput = toLocalInput(Date.now())
    setAt(nowInput)
    setInitialAt(nowInput)
    setError('')
  }, [open, personIds, jobId, schedule])

  // Default stage: the job's active stage, else its first pending one.
  useEffect(() => {
    if (!stages) return
    const cur = stages.find((s) => s.id === stageId) ?? stages.find((s) => s.status === 'active') ?? stages.find((s) => s.status === 'pending') ?? stages[0]
    setStage(cur?.id ?? '')
  }, [stages, stageId])

  const toggle = (id: string) => setWho((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]))
  const save = async () => {
    if (!who.length) return setError(t('punch.pickPeople'))
    if (!job) return setError(t('punch.pickJob'))
    const when = !at || at === initialAt ? Date.now() : fromLocalInput(at)
    if (Number.isNaN(when) || when > Date.now() + 60_000) return setError(t('punch.futureTime'))
    await repos.punch.punchIn(who, job, { stageId: stage || undefined, overtime, at: when })
    onClose()
  }

  return (
    <Modal open={open} title={t('punch.punchIn')} onClose={onClose}
      footer={<><Button big onClick={onClose}>{t('common.cancel')}</Button><Button big mutates variant="go" icon={PunchInIcon} onClick={() => void save()}>{t('punch.in')}</Button></>}>
      <div className="space-y-4">
        {hint && <p className="notice">{hint}</p>}
        <fieldset>
          <legend className="label mb-2">{t('punch.who')}</legend>
          {!data?.people.length && <p className="text-muted">{t('punch.noPeople')}</p>}
          <div className="grid grid-cols-2 gap-2">
            {data?.people.map((p) => {
              const on = who.includes(p.id)
              return (
                <label key={p.id} className={`flex min-h-14 cursor-pointer items-center gap-2 rounded-lg border px-3 transition-colors ${on ? 'border-ok bg-ok/10' : 'border-border hover:bg-surface-3'}`}>
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(p.id)} />
                  <span aria-hidden className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${on ? 'border-ok bg-ok text-on-ok' : 'border-border-strong'}`}>{on && <CheckIcon size={14} />}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block truncate text-xs text-muted">{t(`people.roles.${p.role}`)}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        {!jobId && (
          <label className="label">{t('punch.job')}
            <select className="input mt-1" value={job} onChange={(e) => setJob(e.target.value)}>
              <option value="">—</option>
              {data?.jobs.map((j) => <option key={j.id} value={j.id}>{names.jobTitle(j)}{j.orderNumber ? ` · ${j.orderNumber}` : ''}</option>)}
            </select>
          </label>
        )}

        {!!stages?.length && (
          <label className="label">{t('punch.stage')}
            <select className="input mt-1" value={stage} onChange={(e) => setStage(e.target.value)}>
              {stages.map((s, i) => <option key={s.id} value={s.id}>{i + 1}. {names.stage(s.stageTemplateId)}{s.status === 'done' || s.status === 'skipped' ? ` (${t(`stageStatus.${s.status}`)})` : ''}</option>)}
            </select>
          </label>
        )}

        <label className="label">{t('punch.inAt')}
          <input type="datetime-local" className="input mt-1" value={at} max={toLocalInput(Date.now())}
            onChange={(e) => { setAt(e.target.value); const v = fromLocalInput(e.target.value); if (!Number.isNaN(v)) setOvertime(isOutsideSchedule(v, schedule)) }} />
          <span className="mt-1 block text-xs font-normal">{t('punch.atHelp')}</span>
        </label>

        <label className="flex min-h-11 items-start gap-3">
          <input type="checkbox" className="mt-1 h-5 w-5" checked={overtime} onChange={(e) => setOvertime(e.target.checked)} />
          <span>
            <span className="font-medium">{t('punch.overtime')}</span>
            <span className="block text-sm text-muted">{t('punch.overtimeHelp')}</span>
          </span>
        </label>
        {error && <p role="alert" className="text-alert">{error}</p>}
      </div>
    </Modal>
  )
}
