import type { RotempoDB } from '../db'
import type { JobType, PauseReason, StageTemplate } from '../../domain/types'

export interface CatalogRepository {
  jobTypes(): Promise<JobType[]>
  stageTemplates(): Promise<StageTemplate[]>
  pauseReasons(): Promise<PauseReason[]>
}

const visible = <T extends { deletedAt?: number }>(rows: T[]) => rows.filter((r) => !r.deletedAt)

export const createCatalogRepo = (db: RotempoDB): CatalogRepository => ({
  jobTypes: async () => visible(await db.jobTypes.orderBy('order').toArray()),
  stageTemplates: async () => visible(await db.stageTemplates.orderBy('order').toArray()),
  pauseReasons: async () => visible(await db.pauseReasons.orderBy('order').toArray()),
})
