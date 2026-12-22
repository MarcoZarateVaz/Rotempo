import type { Job } from './types'
import { orderKey } from './workOrder'

/**
 * One card per work order (1.43, Joker): the order asks for a single job, but heads, spindles and grippers are each
 * timed on their own. They stay one job per kind of piece in the data, and every list shows them as one card with a
 * side for each. Same order = same card; without an order yet, the jobs written down together (Job.setId).
 */
export const cardKey = (j: Pick<Job, 'id' | 'orderNumber' | 'setId'>) => {
  const order = orderKey(j.orderNumber)
  return order ? `order:${order}` : j.setId ? `set:${j.setId}` : j.id
}

/** Groups jobs into cards. Cards keep the place of their first job; sides go in the order they were written down. */
export function orderCards(jobs: readonly Job[]): Job[][] {
  const cards = new Map<string, Job[]>()
  for (const j of jobs) {
    const k = cardKey(j)
    const card = cards.get(k)
    if (card) card.push(j); else cards.set(k, [j])
  }
  return [...cards.values()].map((c) => (c.length > 1 ? c.sort((a, b) => a.createdAt - b.createdAt) : c))
}

const done = (j: Job) => j.status === 'done' || j.status === 'shipped'

/** The status of the whole card: finished only when every side is; delivered only when every side was. */
export function cardStatus(sides: readonly Job[]): Job['status'] {
  if (sides.length === 1) return sides[0]!.status
  if (sides.every((j) => j.status === 'shipped')) return 'shipped'
  if (sides.every(done)) return 'done'
  const open = sides.filter((j) => !done(j))
  if (sides.every((j) => j.status === 'received')) return 'received'
  if (open.every((j) => j.status === 'waiting_parts')) return 'waiting_parts'
  return open.every((j) => j.status === 'testing') ? 'testing' : 'in_progress'
}
