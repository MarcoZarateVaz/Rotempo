import { useTranslation } from 'react-i18next'
import type { Job, JobStage } from '../../domain/types'
import { useSettings } from '../../stores/settingsStore'
import { PhotoGallery } from '../photos/PhotoGallery'

/** Company-mode sections of a job: photo gallery (Phase 2); parts, checklists and approval (Phase 3). */
export function JobExtras({ job }: { job: Job; stages: JobStage[] }) {
  const { t } = useTranslation()
  const company = useSettings((s) => s.settings.dataMode === 'company')
  if (!company) return null
  return <PhotoGallery links={{ jobId: job.id }} title={t('photos.jobGallery')} />
}
