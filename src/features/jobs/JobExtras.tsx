import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import type { Job, JobStage } from '../../domain/types'
import { useSettings } from '../../stores/settingsStore'
import { PhotoGallery } from '../photos/PhotoGallery'
import { ChecklistPanel } from '../checklists/ChecklistPanel'
import { TorquePanel } from '../torque/TorquePanel'
import { Collapsible } from '../../ui/Collapsible'
import { CameraIcon } from '../../ui/icons'
import { GreasePanel } from './GreasePanel'

/** Checklists, torque measurements and grease (both modes); company-mode photos. Rows of the job page's list. */
export function JobExtras({ job, stages }: { job: Job; stages: JobStage[] }) {
  const { t } = useTranslation()
  const company = useSettings((s) => s.settings.dataMode === 'company')
  const photos = useLiveQuery(async () => (await db.photos.where('jobId').equals(job.id).toArray()).filter((p) => !p.deletedAt && !p.measureId).length, [job.id])
  return (
    <>
      <ChecklistPanel job={job} />
      {stages.map((s) => <ChecklistPanel key={s.id} job={job} stageTemplateId={s.stageTemplateId} jobStageId={s.id} />)}
      <TorquePanel key={job.id} job={job} />
      <GreasePanel job={job} stages={stages} />
      {company && (
        <Collapsible id="job.photos" icon={CameraIcon} title={t('photos.title')} summary={photos ? String(photos) : t('photos.none')}>
          <PhotoGallery bare links={{ jobId: job.id }} title={t('photos.jobGallery')} />
        </Collapsible>
      )}
    </>
  )
}
