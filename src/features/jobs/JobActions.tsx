import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { repos } from '../../data/repositories'
import type { Job, JobStage, TimeEntry } from '../../domain/types'
import { useSettings } from '../../stores/settingsStore'
import { useNames } from '../../ui/useNames'
import { useDevice } from '../../ui/useDevice'
import { Tile } from '../../ui/ActionMenu'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { CameraIcon, CheckCircleIcon, FileIcon, HourglassIcon, PackageCheckIcon, PauseIcon, PlayIcon } from '../../ui/icons'
import { byStages, currentStage, useControlData } from '../control/useControl'
import { PhotoPicker } from '../photos/PhotoPicker'
import { PunchDialog } from '../punch/PunchDialog'
import { PunchOutDialog } from '../punch/PunchOutDialog'
import { punch } from '../punch/guard'
import { JobPdfButtons } from '../reports/JobPdfButtons'
import { OrderPdfButtons } from '../reports/OrderPdfButtons'
import { ShareJobNotes, useShareJob } from './ShareJob'

const BIG = 'min-h-14 w-full rounded-xl text-lg'

/**
 * What can be done on a job, at the top of its page (1.50, Joker): one big button with what comes next (in, out,
 * finish, send, to the warehouse) and three smaller ones. Everything else is in the page's ⋯.
 */
export function JobActions({ job, stages, crew, person, waiting, sides, onFinish }: {
  job: Job
  stages: JobStage[]
  crew: TimeEntry[]
  person: (id?: string) => string
  waiting?: TimeEntry
  sides?: Job[]
  onFinish: () => void
}) {
  const { t } = useTranslation()
  const names = useNames()
  const { tech, owner } = useDevice()
  const lead = useSettings((s) => s.settings.deviceRole === 'lead')
  const data = useControlData(owner?.id)
  const title = names.jobTitle(job)
  const share = useShareJob(job, title)
  const [pdf, setPdf] = useState(false)
  const [photo, setPhoto] = useState(false)
  const [punchIn, setPunchIn] = useState(false)
  const [punchOut, setPunchOut] = useState(false)

  const closed = job.status === 'done' || job.status === 'shipped'
  const mine = crew.find((e) => !!owner && e.personId === owner.id)
  const stage = currentStage(job, stages, mine, data?.last.get(job.id))
  const stageName = stage ? names.stage(stage.stageTemplateId) : ''
  const allDone = byStages(job, stages) && !stage
  const goIn = () => (owner ? void punch.in([owner.id], job.id, stage ? { stageId: stage.id } : {}) : setPunchIn(true))
  const goOut = () => (owner ? void punch.out([owner.id]) : setPunchOut(true))
  const ship = async () => {
    // The order goes to the warehouse together, once all of it is finished.
    const all = sides?.every((j) => j.status === 'done' || j.status === 'shipped') ? sides.filter((j) => j.status === 'done') : [job]
    for (const j of all) await repos.jobs.update(j.id, { status: 'shipped', shippedAt: Date.now() })
  }
  const working = owner ? !!mine : crew.length > 0
  const sendFirst = tech && (share.unsent || (closed && share.ready))

  return (
    <div className="space-y-3">
      {waiting && (
        <div className="notice notice-warn flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="flex min-w-0 flex-1 items-center gap-2 font-semibold text-warn"><HourglassIcon size={18} className="shrink-0" />{t('punch.waiting', { reason: names.reason(waiting.pauseReasonId) })}</p>
          {!closed && <Button mutates icon={PlayIcon} onClick={() => void repos.punch.endWaiting(job.id)}>{t('punch.endWaiting')}</Button>}
        </div>
      )}
      <div className="grid gap-2 sm:grid-flow-col sm:auto-cols-fr">
        {!closed && working && <Button mutates variant="primary" icon={PauseIcon} className={BIG} onClick={goOut}>{t('punch.out')}</Button>}
        {/* The lead's phone never punches: there it is only in ⋯. */}
        {!closed && !allDone && !lead && !(owner && working) && <Button mutates variant="go" icon={PlayIcon} className={BIG} onClick={goIn}>{stage ? t('punch.inTo', { stage: stageName }) : t('punch.in')}</Button>}
        {!closed && allDone && <Button mutates variant="go" icon={CheckCircleIcon} className={BIG} onClick={onFinish}>{t('timer.finishJob')}</Button>}
        {sendFirst && <Button variant="primary" icon={share.icon} disabled={share.busy} className={BIG} onClick={() => void share.send()}>{share.label}</Button>}
        {!tech && job.status === 'done' && <Button mutates icon={PackageCheckIcon} className={BIG} onClick={() => void ship()}>{t('jobs.markShipped')}</Button>}
      </div>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        <Tile icon={CameraIcon} mutates onClick={() => setPhoto(true)}>{t('punch.photo')}</Tile>
        <Tile icon={FileIcon} onClick={() => setPdf(true)}>PDF</Tile>
        {!sendFirst && <Tile icon={share.icon} disabled={share.busy} label={share.label} onClick={() => void share.send()}>{share.ready ? share.label : t('jobShare.send')}</Tile>}
      </div>
      <ShareJobNotes job={job} share={share} />

      <Modal sheet open={pdf} title={t('pdf.title')} onClose={() => setPdf(false)} footer={<Button className="w-full" onClick={() => setPdf(false)}>{t('common.close')}</Button>}>
        <div className="grid gap-2">
          <JobPdfButtons jobId={job.id} title={title} onDone={() => setPdf(false)} />
          <OrderPdfButtons job={job} onDone={() => setPdf(false)} />
          <Link to={`/admin/jobs/${job.id}/report`} className="inline-flex min-h-11 items-center justify-center text-center text-sm text-muted underline underline-offset-4 hover:text-text">{t('jobs.pdfMore')}</Link>
        </div>
      </Modal>
      <Modal open={photo} title={stage ? `${t('punch.photo')}: ${stageName}` : t('punch.jobPhoto')} onClose={() => setPhoto(false)}
        footer={<Button onClick={() => setPhoto(false)}>{t('common.close')}</Button>}>
        {photo && <PhotoPicker big links={{ jobId: job.id, jobStageId: closed ? undefined : stage?.id }} onAdded={() => setPhoto(false)} />}
      </Modal>
      <PunchDialog open={punchIn} jobId={job.id} stageId={stage?.id} onClose={() => setPunchIn(false)} />
      <PunchOutDialog people={punchOut ? crew.filter((e) => e.personId).map((e) => ({ id: e.personId!, name: person(e.personId), since: e.startAt })) : null} onClose={() => setPunchOut(false)} />
    </div>
  )
}
