import { useTranslation } from 'react-i18next'
import type { Job, JobStage } from '../../domain/types'
import { useSettings } from '../../stores/settingsStore'
import { PhotoGallery } from '../photos/PhotoGallery'
import { ChecklistPanel } from '../checklists/ChecklistPanel'
import { PartsPanel } from '../parts/PartsPanel'
import { TorquePanel } from '../torque/TorquePanel'
import { ArrivalPanel } from '../torque/ArrivalPanel'
import { GreasePanel } from './GreasePanel'

/** Checklists, torque measurements and grease (both modes); company-mode photo gallery and parts. */
export function JobExtras({ job, stages }: { job: Job; stages: JobStage[] }) {
  const { t } = useTranslation()
  const company = useSettings((s) => s.settings.dataMode === 'company')
  return (
    <>
      <ChecklistPanel job={job} />
      {stages.map((s) => <ChecklistPanel key={s.id} job={job} stageTemplateId={s.stageTemplateId} jobStageId={s.id} />)}
      <ArrivalPanel job={job} />
      <TorquePanel key={job.id} job={job} />
      <GreasePanel job={job} stages={stages} />
      {company && <PartsPanel jobId={job.id} />}
      {company && <PhotoGallery links={{ jobId: job.id }} noStage={stages.length > 0} title={stages.length ? t('jobs.generalPhotos') : t('photos.jobGallery')} />}
    </>
  )
}
