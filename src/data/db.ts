import Dexie, { type EntityTable } from 'dexie'
import { newId } from './ids'
import { INSPECTION_FIRST, tradeConfigs, tradeJobStages, tradeTemplates } from './stageOrder'
import type {
  AuditEntry, Customer, Job, JobItem, Measure, JobStage, JobType, Model, PauseReason, SecurityRecord,
  Settings, StageConfig, StageTemplate, TimeEntry, TimerEvent,
  ModelAttachment, ReferenceSpec, SheetFieldConfig, ItemSheet, LaserMark, LaserPreset, Photo,
  ChecklistTemplate, ChecklistResult, PartUsed, Approval, Person, TorqueMeasurement,
} from '../domain/types'

// The beta copy (/beta/) shares the site's origin, so it keeps its own database: trying it never touches real data.
export const DB_NAME = __APP_CHANNEL__ === 'beta' ? 'rotempo-beta' : 'rotempo'

const UNASSIGNED_NAME = { es: 'Sin asignar', en: 'Unassigned', it: 'Non assegnato' }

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
  measures!: EntityTable<Measure, 'id'>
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
  // v4
  people!: EntityTable<Person, 'id'>
  // v6
  torqueMeasurements!: EntityTable<TorqueMeasurement, 'id'>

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
    // v4 (1.2.0): people and per-person punches. Adds a table and a personId index.
    // Existing work sessions are assigned to an "Unassigned" person so nothing is lost,
    // and the old default schedule (8–17, meal 13–14) moves to the new one (7–16, meal 12–13)
    // only when the user never changed it.
    this.version(4).stores({
      people: 'id, role, active',
      timeEntries: 'id, jobId, jobStageId, personId, startAt, endAt, [jobId+startAt]',
    }).upgrade(async (tx) => {
      const settings = await tx.table('settings').get('app')
      const ws = settings?.workSchedule
      if (ws && ws.start === '08:00' && ws.end === '17:00' && ws.mealStart === '13:00' && ws.mealEnd === '14:00') {
        await tx.table('settings').put({ ...settings, workSchedule: { ...ws, start: '07:00', end: '16:00', mealStart: '12:00', mealEnd: '13:00' } })
      }
      const legacy = await tx.table('timeEntries').filter((e) => e.kind === 'work' && !e.personId).count()
      if (!legacy) return
      const t = Date.now()
      const name = UNASSIGNED_NAME[settings?.language as keyof typeof UNASSIGNED_NAME] ?? UNASSIGNED_NAME.es
      const id = newId()
      await tx.table('people').add({ id, createdAt: t, updatedAt: t, name, role: 'technician', countsForStats: true, active: true })
      await tx.table('timeEntries').filter((e) => e.kind === 'work' && !e.personId).modify({ personId: id })
    })
    // v5 (1.7.0): sessions of jobs deleted before this version stayed in the timesheet.
    // They are marked deleted with their job (kept on the device, like the job itself).
    this.version(5).stores({}).upgrade(async (tx) => {
      const deleted = new Map<string, number>()
      await tx.table('jobs').each((j: { id: string; deletedAt?: number }) => { if (j.deletedAt) deleted.set(j.id, j.deletedAt) })
      if (!deleted.size) return
      await tx.table('timeEntries')
        .filter((e: TimeEntry) => !e.deletedAt && deleted.has(e.jobId))
        .modify((e: TimeEntry) => { const t = deleted.get(e.jobId)!; e.deletedAt = t; e.endAt ??= t; e.updatedAt = t })
    })
    // v6 (1.15.0): spindle torque readings per job. Only adds a table.
    this.version(6).stores({
      torqueMeasurements: 'id, jobId, createdAt',
    })
    // v7 (1.27.0): the spindle form has one SN field (the old "Spindle" field) and no separate SN.
    // A row that only had the separate SN gets it as its SN; rows with both keep both (shown as controller SN).
    this.version(7).stores({}).upgrade(async (tx) => {
      await tx.table('torqueMeasurements')
        .filter((m: TorqueMeasurement) => !m.spindle?.trim() && !!m.controllerSn?.trim())
        .modify((m: TorqueMeasurement) => { m.spindle = m.controllerSn!.trim(); delete m.controllerSn })
    })
    // v8 (1.55.0): gripper measurements per job. Only adds a table.
    this.version(8).stores({
      measures: 'id, jobId',
    })
    // v9 (1.57.0): Inspection goes before Polishing in every stage list and every job. Only their places change: status,
    // times and photos hang from the stage itself. updatedAt stays, so nothing looks edited or waiting to be sent.
    this.version(INSPECTION_FIRST).stores({}).upgrade(async (tx) => {
      const templates = await tx.table('stageTemplates').toArray()
      const changed = {
        stageTemplates: tradeTemplates(templates),
        stageConfigs: tradeConfigs(await tx.table('stageConfigs').toArray(), templates),
        jobStages: tradeJobStages(await tx.table('jobStages').toArray(), templates),
      }
      for (const [name, rows] of Object.entries(changed)) if (rows.length) await tx.table(name).bulkPut(rows)
    })
  }
}

export const db = new RotempoDB()
