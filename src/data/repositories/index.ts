import { db } from '../db'
import { createSettingsRepo } from './settingsRepo'
import { createCatalogRepo } from './catalogRepo'

export const repos = {
  settings: createSettingsRepo(db),
  catalog: createCatalogRepo(db),
}
