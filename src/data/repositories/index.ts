import { db } from '../db'
import { createSettingsRepo } from './settingsRepo'
import { createCatalogRepo } from './catalogRepo'
import { createSecurityRepo } from './securityRepo'
import { createEntryRepo, createJobRepo } from './jobRepo'
import { createPunchService } from '../punchService'
import { createPeopleRepo } from './peopleRepo'
import { createSheetRepo } from './sheetRepo'
import { createPhotoRepo } from './photoRepo'
import { createTorqueRepo } from './torqueRepo'
import { createMeasureRepo } from './measureRepo'

/** Single entry point the UI uses for data. Swap implementations here for a future sync layer. */
export const repos = {
  settings: createSettingsRepo(db),
  catalog: createCatalogRepo(db),
  security: createSecurityRepo(db),
  jobs: createJobRepo(db),
  entries: createEntryRepo(db),
  punch: createPunchService(db),
  people: createPeopleRepo(db),
  sheets: createSheetRepo(db),
  photos: createPhotoRepo(db),
  torque: createTorqueRepo(db),
  measures: createMeasureRepo(db),
}
