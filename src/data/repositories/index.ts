import { db } from '../db'
import { createSettingsRepo } from './settingsRepo'
import { createCatalogRepo } from './catalogRepo'
import { createSecurityRepo } from './securityRepo'
import { createEntryRepo, createJobRepo } from './jobRepo'
import { createTimerService } from '../timerService'
import { createSheetRepo } from './sheetRepo'
import { createPhotoRepo } from './photoRepo'

/** Single entry point the UI uses for data. Swap implementations here for a future sync layer. */
export const repos = {
  settings: createSettingsRepo(db),
  catalog: createCatalogRepo(db),
  security: createSecurityRepo(db),
  jobs: createJobRepo(db),
  entries: createEntryRepo(db),
  timer: createTimerService(db),
  sheets: createSheetRepo(db),
  photos: createPhotoRepo(db),
}
