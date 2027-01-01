import type { SheetData, Spec, FieldType, TorqueUnit } from './sheets'
import type { Crop, PhotoTag, Shape } from './photos'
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

/** `auto`: light or dark as the device is (1.67, Joker). */
export type ThemeName = 'auto' | 'light' | 'dark'
export type ViewName = 'work' | 'admin'
export type LockTimeoutMin = 0 | 1 | 5 | 15 | 30 | 60 | 120 | 240 | 480

/** Weekly work schedule used to flag timers left running and count working days. */
export interface WorkSchedule {
  /** 0 = Sunday … 6 = Saturday */
  workDays: number[]
  /** "HH:mm" local time */
  start: string
  end: string
  mealStart?: string
  mealEnd?: string
  /** Days off on a work day (public holidays, shop closed), "YYYY-MM-DD" local. */
  holidays?: string[]
  /** Days someone worked through lunch (1.57): the meal is not taken off their time that day, "YYYY-MM-DD" local. */
  noLunch?: Array<{ day: string; personId: string }>
  /** The hours before each change, oldest first: sessions started before `before` keep them. */
  past?: Array<Pick<WorkSchedule, 'workDays' | 'start' | 'end' | 'mealStart' | 'mealEnd'> & { before: number }>
}

export interface Settings {
  id: 'app'
  language: 'es' | 'en' | 'it'
  theme: ThemeName
  view: ViewName
  setupCompleted: boolean
  /** PIN lock on/off (the PIN itself stays stored). */
  lockEnabled: boolean
  lockTimeoutMin: LockTimeoutMin
  /** 1.40: the lock default was moved to 15 minutes once. */
  lockDefault15?: boolean
  /** The old fixed dark default became `auto` on this device. */
  themeDefaultAuto?: boolean
  adminRequiresPin: boolean
  /** No longer used (the long-session alert was removed in 1.9.0); older devices may still store it. */
  longTimerWarnMin?: number
  backupReminderDays: number
  lastBackupAt?: number
  wakeLock: boolean
  /** Never used (local encryption with the PIN was not built); older devices may still store it. */
  encryptionEnabled?: boolean
  workSchedule: WorkSchedule
  /** Photo compression: longest side in px and JPEG quality (0..1). */
  photoMaxDim: number
  photoQuality: number
  photoKeepOriginal: boolean
  /** Company name and logo printed on PDF reports (user supplied). */
  reportCompanyName?: string
  reportLogo?: Blob
  /** Quick choices for the test torque of heads, lb·ft. Unset = 10, 16 and 25. */
  torqueTargets?: number[]
  /** Spindle test-machine limits, N·m. undefined = machine defaults (0.550 / 0.070), null = off. */
  torqueLimit?: number | null
  torqueDevLimit?: number | null
  /**
   * 1.40: who uses this phone. 'tech' = one technician punching their own time (ownerPersonId);
   * 'lead' = the area lead. Unset (devices set up before 1.40) works like 'lead': the shared punch board.
   */
  deviceRole?: DeviceRole
  ownerPersonId?: string
  /** 1.39: the grease filling stage was added to the jobs that were open (done once per device). */
  greaseStageOpenJobs?: boolean
  /** 1.48: the company's holidays (2026 list and the same days of 2027) were added to the work schedule once. */
  companyHolidays2027?: boolean
  /** 1.58: why each day off was added ("PTO"…), by "YYYY-MM-DD". Not in the work schedule, which goes to the lead with every job. */
  holidayReasons?: Record<string, string>
  /** 1.64: finished jobs go to the lead by themselves through the company's server (data/sync.ts). Unset = off. */
  syncOn?: boolean
  /** This phone's code on that server. It stays when sync is turned off, to turn it on again with one tap. */
  syncCode?: string
  /** Lead: the version of each job already taken from the server. */
  syncReceived?: Record<string, number>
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
  /** Joined into this other one, and deleted (see data/nameList.ts). */
  mergedInto?: string
  /** Ids of the same one on other phones. */
  phoneIds?: string[]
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
  /** No longer used (its checkbox did nothing and was removed in 1.10.0); old records may still carry it. */
  isRetroactive?: boolean
  receivedAt: number
  /** 1.40: nobody knew when it arrived; receivedAt is then only when the job was created (for sorting) and is not shown. */
  receivedUnknown?: boolean
  closedAt?: number
  /** Promised delivery date (Phase 3 alerts). Taken out in 1.40 (Joker): no longer asked, shown or flagged; old values stay stored. */
  dueAt?: number
  shippedAt?: number
  customerId?: string
  /** 1.43: optional again (Joker): work often starts before the order is known, and it is added later. */
  orderNumber?: string
  /** 1.43: jobs written down together (4 grippers and 4 heads of one order) share it. See data/jobSet.ts. */
  setId?: string
  /** 1.67: on a technician's phone, the other team this job is for. It leaves the phone as `help` of their time. */
  help?: string
  /** Free text with the torque test settings (program, speed, load…), as written on the sheet. */
  torqueTestNote?: string
  /** How new rows are taken by default: 'machine' (N·m) or 'wrench' (lb·ft). Unset = by job type. Rows keep their own. */
  torqueMode?: 'machine' | 'wrench'
  /** Last test torque used on this job, lb·ft (wrench mode); the next row starts with it. */
  torqueTarget?: number
  /**
   * Whether the pieces were filled with grease (true) or shipped empty (false). Unset = not answered,
   * and then the PDF leaves it out (1.37).
   */
  greaseFilled?: boolean
  /**
   * Only in data from 1.28-1.32, when one job could hold several models (taken out in 1.33 because it mixed
   * the averages). Such a job is split into one job per model when the app opens (data/legacyGroups.ts).
   */
  extraGroups?: Array<{ id: string; jobTypeId: string; modelId?: string; quantity: number }>
  /**
   * What each phone's file said the last time it was joined here, by the job's id on that phone. Comparing the
   * next file with it tells what that technician changed since, from what was changed here.
   */
  sources?: Record<string, JobSource>
  /** Ids of jobs from other phones that were joined into this one ("Enviar al líder", 1.40), so a re-send finds it. */
  mergedFrom?: string[]
}

/** Work done by a technician of team `from` (unset = without one) for team `to` (1.67). */
export interface TeamHelp { from?: string; to: string }

export interface JobSource {
  /** When that file was made. */
  at: number
  /** Job fields as they came, with this device's ids for type, model and customer. */
  fields: Record<string, string | number | boolean | undefined>
  /** Status of each stage, by its id here. */
  stages: Record<string, JobStage['status']>
  /**
   * Each session of that file, by its id here (1.42): `u` is its updatedAt as it was left here, so a different one now
   * means it was corrected or deleted on this device; `v` is what the file said.
   */
  times?: Record<string, { u: number; v: string }>
  /** Who sent it: name, and person here (1.42). */
  who?: string
  personId?: string
  /** They were punched in when that file was made, since this time (1.65). */
  since?: number
  /** They deleted it on their phone (1.65): the lead is asked what to do with this one, until `kept`. */
  deleted?: { at: number; kept?: boolean }
  /** The team of the phone that sent it: only on the manager's phone, which gets those of every team (1.65). */
  team?: string
  /** They did it to help another team (1.67). */
  help?: TeamHelp
}

export interface JobItem extends BaseEntity {
  jobId: string
  serialNumber?: string
  /** No longer asked since 1.40 (Joker doesn't use it); old values stay stored. */
  position?: string
  /** Heads, "How they arrived" (1.40): torque it came set at, and torque it really gives, lb·ft, before the repair. */
  arrivalSet?: number
  arrivalReal?: number
  /** Heads, "How they arrived": colour of spring 1 (free text) and number of lines on spring 2. */
  spring1Color?: string
  spring2Lines?: number
  /** Ids of the same piece (same serial number) on other phones, joined into this one. */
  mergedFrom?: string[]
}

/** Grippers and some heads (1.55): one measurement of the job, in mm for each piece. Its reference photo is a Photo with this measureId. */
export interface Measure extends BaseEntity {
  jobId: string
  name: string
  /** One per piece, in order: null = not measured yet. */
  values: Array<number | null>
  /** Ids of the same measurement (same name) on other phones, joined into this one. */
  mergedFrom?: string[]
}

export interface Customer extends BaseEntity {
  name: string
  code?: string
  /** Joined into this other one, and deleted (see data/nameList.ts). */
  mergedInto?: string
  /** Ids of the same one on other phones. */
  phoneIds?: string[]
}

export interface JobStage extends BaseEntity {
  jobId: string
  stageTemplateId: string
  order: number
  status: 'pending' | 'active' | 'done' | 'skipped'
  excludeFromStats: boolean
  /**
   * 1.40 "Lo hizo otro": the stage was done by someone else and this phone does not know the time.
   * Only with status 'done'. `name` is who did it, when known. It adds no hours: when the lead joins the
   * files, the real time someone sent for the stage counts; with none, the stage shows "no time recorded"
   * and stays out of the averages.
   */
  byOther?: { name?: string; at: number }
}

export type PersonRole = 'technician' | 'area_lead' | 'manager'
export type DeviceRole = 'tech' | 'lead'

/** Someone whose time is punched: technicians, area leads and managers. */
export interface Person extends BaseEntity {
  name: string
  role: PersonRole
  /** Hours count toward individual and team averages (default: technicians only). */
  countsForStats: boolean
  active: boolean
  /** Team they are in, free text (1.42): only to filter by. */
  /** No longer used (1.52): it grouped the lead's page of hours. Kept so old files and backups still read. */
  team?: string
  /** Their own shift, as their phone last sent it (1.42). Unset = the shift of this device. */
  shift?: WorkSchedule
  /**
   * Ids this person has on other phones (1.42). Two people can have the same name: a file from a phone not in the
   * list is asked about ("¿Es el mismo Juan?") instead of being joined by name.
   */
  phoneIds?: string[]
}

/**
 * One work or waiting session.
 *  - kind 'work': one person's punch (in/out) on a job stage. At most one open per person.
 *  - kind 'pause': the job is on hold (waiting for parts, customer OK…); no person.
 * Only time inside the work schedule counts, unless `overtime` is set.
 */
export interface TimeEntry extends BaseEntity {
  jobId: string
  /** null/undefined = whole-job (total-only) timing */
  jobStageId?: string
  personId?: string
  kind: 'work' | 'pause'
  pauseReasonId?: string
  startAt: number
  /** undefined = session still open */
  endAt?: number
  source: 'live' | 'manual'
  /** Time outside the schedule counts as overtime instead of being dropped. */
  overtime?: boolean
  note?: string
  /** Shift this time is counted with, when it came from a phone with its own (1.42). Unset = the shift of this device. */
  shift?: WorkSchedule
  /** Worked to help another team (1.67). */
  help?: TeamHelp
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
  action: 'create' | 'update' | 'delete' | 'restore' | 'purge'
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

// ---------- Phase 2: technical sheets and evidence ----------

export interface ModelAttachment extends BaseEntity {
  modelId: string
  name: string
  mime: string
  blob: Blob
  kind: 'photo' | 'document'
  isMain: boolean
}

export interface ReferenceSpec extends BaseEntity, Spec {
  modelId: string
  customerId?: string
  note?: string
}

/** Custom or adjusted sheet field per job type / model (overrides built-ins by key). */
export interface SheetFieldConfig extends BaseEntity {
  jobTypeId?: string
  modelId?: string
  key: string
  type: FieldType
  builtinKey?: string
  label?: string
  options?: string[]
  unit?: string
  tolerance?: number
  noCopy?: boolean
  order: number
  active: boolean
}

export interface ItemSheet extends BaseEntity, SheetData {
  jobId: string
  jobItemId: string
  phase: 'arrival' | 'departure'
  /** Reason given when a departure value differs from arrival, by field key */
  diffReasons: Record<string, string>
}

export interface LaserRemark {
  at: number
  reason: string
}

export interface LaserParams {
  power?: string
  speed?: string
  frequency?: string
  passes?: string
  program?: string
}

export interface LaserMark extends BaseEntity {
  jobId: string
  jobItemId: string
  content: string
  contentKind: 'text' | 'serial' | 'code'
  location?: string
  params: LaserParams
  verifiedCorrect: boolean
  verifiedLegible: boolean
  remarks: LaserRemark[]
}

/** Optional laser parameter presets by model and material. */
export interface LaserPreset extends BaseEntity, LaserParams {
  modelId?: string
  material: string
}

export interface Photo extends BaseEntity {
  blob: Blob
  original?: Blob
  /** Cropped (1.59): `blob`, its size and the marks are of the part shown, and here is the whole photo, to crop it again or undo it. */
  crop?: Crop
  full?: { blob: Blob; width: number; height: number }
  thumb: Blob
  width: number
  height: number
  tags: PhotoTag[]
  shapes: Shape[]
  caption?: string
  jobId?: string
  jobItemId?: string
  jobStageId?: string
  modelId?: string
  laserMarkId?: string
  /** Reference photo of a gripper measurement (1.55): shown there, not among the job's photos. */
  measureId?: string
}

export type { TorqueUnit }

// ---------- Phase 3: management and reports ----------
export interface ChecklistTemplate extends BaseEntity {
  name: string
  jobTypeId?: string
  modelId?: string
  /** Stage the checklist belongs to (undefined = whole job) */
  stageTemplateId?: string
  items: Array<{ id: string; text: string }>
  active: boolean
}

export interface ChecklistResult extends BaseEntity {
  jobId: string
  templateId: string
  itemId: string
  jobStageId?: string
  checked: boolean
  note?: string
}

export interface PartUsed extends BaseEntity {
  jobId: string
  partNumber: string
  description?: string
  quantity: number
  /** Did the warehouse deliver the right part? */
  deliveredCorrect: boolean
  errorReason?: string
  /** Waiting time for the part, minutes */
  waitMinutes?: number
}

/** One spindle's reading on the torque test machine (values in N·m). */
export interface TorqueMeasurement extends BaseEntity {
  jobId: string
  /** Only in data from 1.28-1.32: the model group of the job the row belonged to (see Job.extraGroups). */
  groupId?: string
  /** Spindle or piece (head) number or serial, as written on the sheet. */
  spindle: string
  head?: 'A' | 'B'
  controllerSn?: string
  min?: number
  mean?: number
  max?: number
  oscil?: number
  dev?: number
  /** Torque-wrench reading, lb·ft (wrench mode). */
  value?: number
  /** How this row was taken: test machine (N·m) or torque wrench (lb·ft). A job can mix both. */
  mode?: 'machine' | 'wrench'
  /** Test torque this reading was taken at, lb·ft (wrench mode). */
  target?: number
  /** Test-machine limits in force when the row was taken, N·m (so later changes in Settings don't re-judge it). */
  limit?: number
  devLimit?: number
  /** false when the reading was marked not correct; missing = correct (a green check in the PDF). */
  ok?: boolean
  /** true once the limits were saved with the row (a limit may be missing because it was turned off). */
  limitsSaved?: boolean
  note?: string
}

export interface Approval extends BaseEntity {
  jobId: string
  name: string
  at: number
  signature: Blob
  note?: string
}
