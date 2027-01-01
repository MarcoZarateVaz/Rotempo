import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { TimeEntry } from '../../domain/types'
import { formatHours } from '../../domain/time'
import { effectiveMs } from '../../domain/worktime'
import { useSettings } from '../../stores/settingsStore'
import { useFormat, useNow } from '../../ui/hooks'
import { HelpChip } from '../../ui/HelpChip'
import { entryHelp } from '../../domain/help'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { PencilIcon, PlusIcon, PunchOutIcon, TrashIcon } from '../../ui/icons'
import { SessionDialog } from '../jobs/SessionDialog'
import { PunchOutDialog } from './PunchOutDialog'

interface Props {
  open: boolean
  jobId: string
  /** The stage whose times are shown; undefined = a job timed as a whole (sessions without a stage). */
  stageId?: string
  title: string
  onClose: () => void
}

/**
 * Every work session of one stage, right on the punch board: punch someone out at
 * the time they really left, correct a session's start and end, or delete one started
 * by mistake. Changes are kept in the job's change history.
 */
export function StageTimesDialog({ open, jobId, stageId, title, onClose }: Props) {
  const { t } = useTranslation()
  const f = useFormat()
  const now = useNow(60_000)
  const schedule = useSettings((s) => s.settings.workSchedule)
  const [edit, setEdit] = useState<TimeEntry | 'new' | null>(null)
  const [del, setDel] = useState<TimeEntry | null>(null)
  const [out, setOut] = useState<TimeEntry | null>(null)

  const data = useLiveQuery(async () => {
    if (!open) return null
    const entries = (await db.timeEntries.where('jobId').equals(jobId).toArray())
      .filter((e) => !e.deletedAt && e.kind === 'work' && (stageId ? e.jobStageId === stageId : !e.jobStageId))
      .sort((a, b) => b.startAt - a.startAt)
    return { entries, job: await db.jobs.get(jobId), people: await repos.people.list() }
  }, [open, jobId, stageId])

  const name = (pid?: string) => data?.people.find((p) => p.id === pid)?.name ?? '—'
  const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString()
  const total = (data?.entries ?? []).reduce((a, e) => a + effectiveMs(e, now, schedule), 0)

  return (
    <>
      <Modal open={open} title={t('stageTimes.title', { stage: title })} onClose={onClose}
        footer={<>
          <Button big icon={PlusIcon} onClick={() => setEdit('new')}>{t('stageTimes.add')}</Button>
          <Button big onClick={onClose}>{t('common.close')}</Button>
        </>}>
        {!data?.entries.length ? <p className="text-muted">{t('stageTimes.none')}</p> : (
          <div className="space-y-3">
            <p className="readout text-sm text-muted">{t('punch.stageTimes', { count: data.entries.length, hours: formatHours(total, f.locale) })}</p>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {data.entries.map((e) => {
                const running = e.endAt === undefined
                return (
                  <li key={e.id} className={`space-y-2 px-3 py-2.5 ${running ? 'bg-ok/[0.07]' : ''}`}>
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <b className="font-semibold">{name(e.personId)}</b>
                      <HelpChip help={entryHelp(e, data.job)} />
                      {e.overtime && <span className="chip chip-warn">{t('punch.overtimeTag')}</span>}
                      <span className="readout ml-auto text-sm">{formatHours(effectiveMs(e, now, schedule), f.locale)}</span>
                    </div>
                    <p className="font-mono text-sm tabular-nums text-muted">
                      {f.dateTime(e.startAt)} – {running
                        ? <span className="font-sans font-medium text-ok">{t('stageTimes.working')}</span>
                        : sameDay(e.startAt, e.endAt!) ? f.time(e.endAt!) : f.dateTime(e.endAt!)}
                    </p>
                    {e.note && <p className="text-sm text-muted">“{e.note}”</p>}
                    <div className="flex flex-wrap gap-2">
                      {running && (
                        <Button icon={PunchOutIcon} className="!text-alert" onClick={() => setOut(e)}
                          aria-label={`${t('punch.out')}: ${name(e.personId)}`}>{t('punch.out')}</Button>
                      )}
                      <Button icon={PencilIcon} onClick={() => setEdit(e)}
                        aria-label={`${t('common.edit')}: ${name(e.personId)} ${f.dateTime(e.startAt)}`}>{t('common.edit')}</Button>
                      <Button icon={TrashIcon} className="!text-alert" onClick={() => setDel(e)}
                        aria-label={`${t('common.delete')}: ${name(e.personId)} ${f.dateTime(e.startAt)}`}>{t('common.delete')}</Button>
                    </div>
                  </li>
                )
              })}
            </ul>
            <p className="text-sm text-muted">{t('stageTimes.help')}</p>
          </div>
        )}
      </Modal>
      <SessionDialog open={!!edit} jobId={jobId} stageId={stageId} entry={edit === 'new' ? undefined : edit ?? undefined} onClose={() => setEdit(null)} />
      <PunchOutDialog people={out?.personId ? [{ id: out.personId, name: name(out.personId), since: out.startAt }] : null} onClose={() => setOut(null)} />
      <ConfirmDialog open={!!del} danger title={t('sessions.deleteTitle')}
        message={del ? t('stageTimes.deleteMessage', { person: name(del.personId), time: f.dateTime(del.startAt) }) : ''}
        confirmLabel={t('common.delete')}
        onCancel={() => setDel(null)} onConfirm={async () => { if (del) await repos.entries.remove(del.id); setDel(null) }} />
    </>
  )
}
