import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { Modal } from '../../ui/Modal'
import { useDevice } from '../../ui/useDevice'
import { punch } from '../punch/guard'

/**
 * "Finish job". On a technician's phone, with stages nobody has started, the same single tap says whether the whole
 * job is done or only their part (1.42): the lead's phone closes it in the first case only.
 */
export function FinishJobDialog({ jobId, onClose }: { jobId: string | null; onClose: () => void }) {
  const { t } = useTranslation()
  const { tech } = useDevice()
  const left = useLiveQuery(async () => {
    const job = jobId ? await db.jobs.get(jobId) : undefined
    return job?.timingMode === 'stages' ? (await db.jobStages.where('jobId').equals(job.id).toArray()).filter((s) => !s.deletedAt && s.status === 'pending').length : 0
  }, [jobId])
  const finish = (whole?: boolean) => { if (jobId) void punch.finishJob(jobId, whole); onClose() }
  if (tech && !!jobId && left === undefined) return null
  if (tech && left) return (
    <Modal sheet open={!!jobId} title={t('timer.finishJob')} onClose={onClose}
      footer={<>
        <Button big variant="primary" mutates className="w-full" onClick={() => finish(true)}>{t('timer.finishWhole')}</Button>
        <Button big mutates className="w-full" onClick={() => finish()}>{t('timer.finishPart')}</Button>
        <Button className="w-full" variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
      </>}>
      <p>{t('timer.finishLeft', { count: left })}</p>
    </Modal>
  )
  return (
    <ConfirmDialog open={!!jobId} title={t('timer.finishJob')} message={t('timer.finishConfirm')} confirmLabel={t('timer.finishJob')}
      onCancel={onClose} onConfirm={() => finish()} />
  )
}
