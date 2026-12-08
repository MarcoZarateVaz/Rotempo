import type { Job, JobStage } from '../../domain/types'

/** Placeholder hook point for Phase 2/3 sections (photos, parts, checklists, approval). */
export function JobExtras(_props: { job: Job; stages: JobStage[] }) {
  return null
}
