/**
 * Core domain types. Every stored record carries a UUID and timestamps so a
 * future sync layer can merge data without rewriting the app (see docs/PLAN.md).
 * Timestamps are epoch milliseconds (UTC).
 */
export interface BaseEntity {
  id: string
  createdAt: number
  updatedAt: number
  /** Soft delete marker; records are hidden, not removed, until a purge. */
  deletedAt?: number
}

export type DataMode = 'personal' | 'company'
export type ThemeName = 'light' | 'dark'
export type ViewName = 'work' | 'admin'
export type LockTimeoutMin = 0 | 1 | 5 | 15 | 30

/** Weekly work schedule used to flag timers left running and count working days. */
export interface WorkSchedule {
  /** 0 = Sunday … 6 = Saturday */
  workDays: number[]
  /** "HH:mm" local time */
  start: string
  end: string
  mealStart?: string
  mealEnd?: string
}

export interface Settings {
  id: 'app'
  language: 'es' | 'en' | 'it'
  theme: ThemeName
  view: ViewName
  dataMode: DataMode
  setupCompleted: boolean
  /** PIN lock on/off (the PIN itself stays stored). */
  lockEnabled: boolean
  lockTimeoutMin: LockTimeoutMin
  adminRequiresPin: boolean
  longTimerWarnMin: number
  backupReminderDays: number
  lastBackupAt?: number
  wakeLock: boolean
  encryptionEnabled: boolean
  workSchedule: WorkSchedule
  /** Read-only presentation mode for showing the app to someone. */
  presentationMode: boolean
  updatedAt: number
}

/**
 * Catalog items shipped with the app have a `builtinKey` so their names are
 * shown translated; items the user creates store a free-text `name` instead.
 */
export interface CatalogItem extends BaseEntity {
  builtinKey?: string
  name?: string
  code?: string
  active: boolean
  order: number
}

export type JobType = CatalogItem
export type StageTemplate = CatalogItem
export type PauseCategory = 'waiting' | 'nonWorking'
export interface PauseReason extends CatalogItem {
  category: PauseCategory
}

export interface Model extends BaseEntity {
  jobTypeId: string
  name: string
  code?: string
  active: boolean
}

export interface StageConfig extends BaseEntity {
  jobTypeId: string
  modelId?: string
  stageTemplateId: string
  order: number
  active: boolean
}

export type JobStatus = 'received' | 'in_progress' | 'waiting_parts' | 'testing' | 'done' | 'shipped'
export type TimingMode = 'stages' | 'total'

export interface Job extends BaseEntity {
  jobTypeId: string
  modelId?: string
  quantity: number
  notes?: string
  status: JobStatus
  timingMode: TimingMode
  isRework: boolean
  excludeFromStats: boolean
  isRetroactive: boolean
  receivedAt: number
  closedAt?: number
  /** Promised delivery date (Phase 3 alerts). */
  dueAt?: number
  shippedAt?: number
  /** Company mode only */
  customerId?: string
  orderNumber?: string
}

export interface JobItem extends BaseEntity {
  jobId: string
  serialNumber?: string
  position?: string
}

export interface Customer extends BaseEntity {
  name: string
  code?: string
}

export interface JobStage extends BaseEntity {
  jobId: string
  stageTemplateId: string
  order: number
  status: 'pending' | 'active' | 'done' | 'skipped'
  excludeFromStats: boolean
}

/** One work or pause session (a clock-in/clock-out pair). Jobs span many sessions over days or weeks. */
export interface TimeEntry extends BaseEntity {
  jobId: string
  /** null/undefined = whole-job (total-only) timing */
  jobStageId?: string
  kind: 'work' | 'pause'
  pauseReasonId?: string
  startAt: number
  /** undefined = session still open */
  endAt?: number
  source: 'live' | 'manual'
  note?: string
}

export interface TimerEvent extends BaseEntity {
  jobId: string
  type: 'start' | 'pause' | 'resume' | 'stop' | 'nextStage' | 'manualEntry'
  at: number
  payload?: unknown
}

export interface AuditEntry {
  id: string
  entity: string
  entityId: string
  action: 'create' | 'update' | 'delete' | 'restore'
  before?: unknown
  after?: unknown
  at: number
}

export interface SecurityRecord {
  id: 'pin'
  pinHash?: string
  pinSalt?: string
  pinIterations?: number
  failedAttempts: number
  lockedUntil?: number
  webauthnCredentialId?: string
}
