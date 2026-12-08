import Dexie, { type EntityTable } from 'dexie'
import type {
  AuditEntry, Customer, Job, JobItem, JobStage, JobType, Model, PauseReason, SecurityRecord,
  Settings, StageConfig, StageTemplate, TimeEntry, TimerEvent,
} from '../domain/types'

export const DB_NAME = 'rotempo'

/**
 * Local IndexedDB database.
 *
 * MIGRATION RULES (an update must never delete user data):
 *  - Never edit an existing version() block once released. Add a new version.
 *  - Upgrades may add tables/indexes or transform records, never drop data.
 *  - Every new version gets a test in tests/unit/migrations.test.ts.
 */
export class RotempoDB extends Dexie {
  settings!: EntityTable<Settings, 'id'>
  security!: EntityTable<SecurityRecord, 'id'>
  jobTypes!: EntityTable<JobType, 'id'>
  models!: EntityTable<Model, 'id'>
  stageTemplates!: EntityTable<StageTemplate, 'id'>
  stageConfigs!: EntityTable<StageConfig, 'id'>
  pauseReasons!: EntityTable<PauseReason, 'id'>
  customers!: EntityTable<Customer, 'id'>
  jobs!: EntityTable<Job, 'id'>
  jobItems!: EntityTable<JobItem, 'id'>
  jobStages!: EntityTable<JobStage, 'id'>
  timeEntries!: EntityTable<TimeEntry, 'id'>
  timerEvents!: EntityTable<TimerEvent, 'id'>
  auditLog!: EntityTable<AuditEntry, 'id'>

  constructor(name = DB_NAME) {
    super(name)
    // v1 (Phase 0): Phase 1 schema.
    this.version(1).stores({
      settings: 'id',
      security: 'id',
      jobTypes: 'id, builtinKey, order',
      models: 'id, jobTypeId, name',
      stageTemplates: 'id, builtinKey, order',
      stageConfigs: 'id, jobTypeId, modelId, stageTemplateId',
      pauseReasons: 'id, builtinKey, order',
      customers: 'id, name',
      jobs: 'id, status, jobTypeId, modelId, customerId, receivedAt, updatedAt',
      jobItems: 'id, jobId, serialNumber',
      jobStages: 'id, jobId, [jobId+order]',
      timeEntries: 'id, jobId, jobStageId, startAt, endAt, [jobId+startAt]',
      timerEvents: 'id, jobId, at',
      auditLog: 'id, [entity+entityId], at',
    })
  }
}

export const db = new RotempoDB()
