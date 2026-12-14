import type { Job, JobGroup } from './types'

/**
 * A job can hold pieces of several types and models (1.28), e.g. 13 spindles and 13 heads.
 * The job's own type, model and quantity are its first group ("main"); `extraGroups` are the others.
 * Stages, stats and estimates still follow the first group.
 */
export const MAIN_GROUP = 'main'

export const jobGroups = (j: Pick<Job, 'jobTypeId' | 'modelId' | 'quantity' | 'extraGroups'>): JobGroup[] => [
  { id: MAIN_GROUP, jobTypeId: j.jobTypeId, modelId: j.modelId, quantity: j.quantity },
  ...(j.extraGroups ?? []),
]

export const hasGroups = (j: Pick<Job, 'extraGroups'>) => (j.extraGroups?.length ?? 0) > 0

/** Pieces of every group together. */
export const totalQuantity = (j: Pick<Job, 'jobTypeId' | 'modelId' | 'quantity' | 'extraGroups'>) =>
  jobGroups(j).reduce((a, g) => a + Math.max(0, g.quantity || 0), 0)

/** The group a torque row belongs to: rows without one, or of a group taken out of the job, go to the first group. */
export const groupOfRow = (r: { groupId?: string }, groups: readonly JobGroup[]) =>
  r.groupId && groups.some((g) => g.id === r.groupId) ? r.groupId : MAIN_GROUP

export interface TitleNames { jobType: (id?: string) => string; model: (id?: string) => string }

/** "Spindle · DS-2" with " ×13" when more than one piece. `sep`/`times` change for the PDF fonts. */
export const groupTitle = (g: JobGroup, n: TitleNames, sep = ' · ', times = '×') =>
  [n.jobType(g.jobTypeId), g.modelId ? n.model(g.modelId) : ''].filter(Boolean).join(sep) + (g.quantity > 1 ? ` ${times}${g.quantity}` : '')

/** Every group of the job joined with " + ": "Spindle · DS-2 ×13 + Head · H-40 ×13". */
export const jobTitleOf = (j: Job, n: TitleNames, sep = ' · ', times = '×') =>
  jobGroups(j).map((g) => groupTitle(g, n, sep, times)).join(' + ')
