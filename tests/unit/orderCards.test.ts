// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { cardStatus, orderCards } from '../../src/domain/orderCards'
import type { Job } from '../../src/domain/types'
import { buildOrderHandoff, handoffText, piecesHere, readHandoff, receiveHandoff } from '../../src/data/jobHandoff'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import { freshDb } from './helpers'

const job = (id: string, createdAt: number, x: Partial<Job> = {}) => ({ id, createdAt, status: 'in_progress', ...x }) as Job
const ids = (cards: Job[][]) => cards.map((c) => c.map((j) => j.id))

describe('one card per work order', () => {
  it('puts the same order together, or the ones written down together without one', () => {
    expect(ids(orderCards([
      job('grip', 3, { orderNumber: 'WO-100001' }), job('alone', 1), job('head', 2, { orderNumber: 'wo-100001', setId: 's' }),
      job('a', 5, { setId: 'x' }), job('b', 6, { setId: 'x' }), job('other', 7),
    ]))).toEqual([['head', 'grip'], ['alone'], ['a', 'b'], ['other']])
  })

  it('is finished only when every side is', () => {
    const s = (...st: Job['status'][]) => cardStatus(st.map((status, i) => job(`${i}`, i, { status })))
    expect(s('done', 'received')).toBe('in_progress')
    expect(s('done', 'waiting_parts')).toBe('waiting_parts')
    expect(s('received', 'received')).toBe('received')
    expect(s('testing', 'in_progress')).toBe('in_progress')
    expect(s('done', 'shipped')).toBe('done')
    expect(s('shipped', 'shipped')).toBe('shipped')
    expect(s('testing')).toBe('testing')
  })
})

it('a whole order passes in one code and arrives as one card, without repeating what is already here', async () => {
  const from = await freshDb()
  const types = await from.jobTypes.toArray()
  const made: string[] = []
  for (const [i, k] of (['head', 'spindle', 'chuck'] as const).entries()) {
    const type = types.find((t) => t.builtinKey === k)!
    await from.models.add({ id: k, createdAt: 1, updatedAt: 1, jobTypeId: type.id, name: `M ${i}`, active: true })
    made.push((await createJobRepo(from).create({ jobTypeId: type.id, modelId: k, orderNumber: undefined, setId: 'one', quantity: i + 2, status: 'in_progress', timingMode: 'stages', isRework: false, excludeFromStats: false, receivedAt: 1 })).id)
  }
  const h = readHandoff(handoffText(await buildOrderHandoff(from, made, 'Marco')))!
  expect(h.more).toHaveLength(2)
  const to = await freshDb()
  expect(await piecesHere(to, h)).toEqual([undefined, undefined, undefined])
  await receiveHandoff(to, h)
  const cards = orderCards(await to.jobs.toArray())
  expect(cards).toHaveLength(1)
  expect(cards[0]!.map((j) => j.quantity)).toEqual([2, 3, 4])
  // One damaged kind of piece spoils the code: nothing comes in halfway.
  expect(readHandoff(handoffText({ ...h, more: [{ ...h.more![0]!, qty: 'x' as unknown as number }] }))).toBeUndefined()
})

it('receiving an order twice adds nothing', async () => {
  const from = await freshDb()
  const types = await from.jobTypes.toArray()
  const made: string[] = []
  for (const k of ['head', 'spindle'] as const) made.push((await createJobRepo(from).create({ jobTypeId: types.find((t) => t.builtinKey === k)!.id, orderNumber: 'WO-104777', quantity: 1, status: 'in_progress', timingMode: 'stages', isRework: false, excludeFromStats: false, receivedAt: 1 })).id)
  const h = await buildOrderHandoff(from, made, 'Marco')
  const to = await freshDb()
  await receiveHandoff(to, h)
  await receiveHandoff(to, h)
  expect(await to.jobs.count()).toBe(2)
})
