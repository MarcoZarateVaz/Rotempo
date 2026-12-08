import Dexie, { type EntityTable } from 'dexie'
import type {
  AuditEntry, Customer, Job, JobItem, JobStage, JobType, Model, PauseReason, SecurityRecord,
  Settings, StageConfig, StageTemplate, TimeEntry, TimerEvent,
  ModelAttachment, ReferenceSpec, SheetFieldConfig, ItemSheet, LaserMark, LaserPreset, Photo,
  ChecklistTemplate, ChecklistResult, PartUsed, Approval,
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
  // v2
  modelAttachments!: EntityTable<ModelAttachment, 'id'>
  referenceSpecs!: EntityTable<ReferenceSpec, 'id'>
  sheetFields!: EntityTable<SheetFieldConfig, 'id'>
  itemSheets!: EntityTable<ItemSheet, 'id'>
  laserMarks!: EntityTable<LaserMark, 'id'>
  laserPresets!: EntityTable<LaserPreset, 'id'>
  photos!: EntityTable<Photo, 'id'>
  // v3
  checklistTemplates!: EntityTable<ChecklistTemplate, 'id'>
  checklistResults!: EntityTable<ChecklistResult, 'id'>
  parts!: EntityTable<PartUsed, 'id'>
  approvals!: EntityTable<Approval, 'id'>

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
    // v2 (Phase 2): technical sheets, laser marking, photos and model documents.
    // Only adds tables: existing data is untouched.
    this.version(2).stores({
      modelAttachments: 'id, modelId',
      referenceSpecs: 'id, modelId, customerId, fieldKey',
      sheetFields: 'id, jobTypeId, modelId, key',
      itemSheets: 'id, jobId, jobItemId, [jobItemId+phase]',
      laserMarks: 'id, jobId, jobItemId',
      laserPresets: 'id, modelId',
      photos: 'id, jobId, jobItemId, jobStageId, modelId, laserMarkId, createdAt',
    })
    // v3 (Phase 3): checklists, parts, approvals. Adds tables plus a dueAt index on jobs.
    this.version(3).stores({
      jobs: 'id, status, jobTypeId, modelId, customerId, receivedAt, updatedAt, dueAt',
      checklistTemplates: 'id, jobTypeId, modelId, stageTemplateId',
      checklistResults: 'id, jobId, templateId, [jobId+templateId+itemId]',
      parts: 'id, jobId, partNumber',
      approvals: 'id, jobId',
    })
  }
}

export const db = new RotempoDB()
