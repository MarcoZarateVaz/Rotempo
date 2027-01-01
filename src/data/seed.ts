import type { RotempoDB } from './db'
import type { CatalogItem, PauseCategory, Settings } from '../domain/types'
import { newId, now } from './ids'
import { addCompanyHolidays } from './companyHolidays'
import { addGreaseStage, addGreaseStageToOpenJobs } from './greaseStage'

export const BUILTIN_JOB_TYPES = ['head', 'spindle', 'chuck'] as const
export const BUILTIN_STAGES = [
  'disassembly', 'inspection', 'cleaning', 'partsCheck', 'assembly', 'calibration', 'laserMarking', 'finalTest',
] as const
export const BUILTIN_PAUSE_REASONS: ReadonlyArray<[string, PauseCategory]> = [
  ['missingParts', 'waiting'],
  ['wrongPart', 'waiting'],
  ['meal', 'nonWorking'],
  ['urgent', 'waiting'],
  ['other', 'waiting'],
]

export const defaultSettings = (): Settings => ({
  id: 'app',
  language: 'en',
  theme: 'auto',
  view: 'work',
  setupCompleted: false,
  lockEnabled: true,
  // 1.40 (Joker): 5 minutes locked it all the time; 15 is his pick.
  lockTimeoutMin: 15,
  adminRequiresPin: false,
  backupReminderDays: 7,
  wakeLock: true,
  workSchedule: { workDays: [1, 2, 3, 4, 5], start: '07:00', end: '16:00', mealStart: '12:00', mealEnd: '13:00' },
  photoMaxDim: 2560,
  photoQuality: 0.85,
  photoKeepOriginal: false,
  updatedAt: now(),
})

const catalogItem = (builtinKey: string, order: number): CatalogItem => {
  const t = now()
  return { id: newId(), createdAt: t, updatedAt: t, builtinKey, active: true, order }
}

/** Creates settings and starter catalogs once. Safe to call on every start. */
export async function ensureSeeded(db: RotempoDB): Promise<void> {
  await db.transaction('rw', [db.settings, db.jobTypes, db.stageTemplates, db.pauseReasons], async () => {
    if (!(await db.settings.get('app'))) await db.settings.put(defaultSettings())
    if ((await db.jobTypes.count()) === 0)
      await db.jobTypes.bulkAdd(BUILTIN_JOB_TYPES.map((k, i) => catalogItem(k, i)))
    if ((await db.stageTemplates.count()) === 0)
      await db.stageTemplates.bulkAdd(BUILTIN_STAGES.map((k, i) => catalogItem(k, i)))
    if ((await db.pauseReasons.count()) === 0)
      await db.pauseReasons.bulkAdd(BUILTIN_PAUSE_REASONS.map(([k, category], i) => ({ ...catalogItem(k, i), category })))
  })
  // 1.40: the old 5-minute default (and beta.12's 4 hours) becomes 15 minutes, once per device; other picks stay.
  const st = await db.settings.get('app')
  if (st && !st.lockDefault15) await db.settings.put({ ...st, ...(st.lockTimeoutMin === 5 || st.lockTimeoutMin === 240 ? { lockTimeoutMin: 15 } : {}), lockDefault15: true })
  // 1.67 (Joker): the theme, and the logo with it, follow the device. Dark was the default, so it becomes automatic, once; light was picked and stays.
  const th = await db.settings.get('app')
  if (th && !th.themeDefaultAuto) await db.settings.put({ ...th, ...(th.theme === 'dark' ? { theme: 'auto' as const } : {}), themeDefaultAuto: true })
  // Stages added in later versions, once per device.
  await addGreaseStage(db)
  await addGreaseStageToOpenJobs(db)
  await addCompanyHolidays(db)
}
