// @vitest-environment node
import { expect, it } from 'vitest'
import { freshDb } from './helpers'
import { loadDemoData } from '../../src/data/demo'
import { buildOrderPdf } from '../../src/features/reports/jobPdf'
import type { Settings } from '../../src/domain/types'

/** Accounting bills from this report: its totals are everyone's hours, also of whoever stays out of the averages. */
it('the PDF total includes people who do not count for averages', async () => {
  const db = await freshDb()
  await loadDemoData(db)
  await db.people.toCollection().modify({ countsForStats: true })
  const job = (await db.jobs.toArray()).find((j) => j.orderNumber === 'ORD-DEMO-100')!
  const settings = (await db.settings.get('app')) as Settings
  const start = new Date(2026, 11, 14, 8).getTime()
  await db.timeEntries.add({ id: 'w', createdAt: 1, updatedAt: 1, jobId: job.id, personId: (await db.people.toArray())[0]!.id, kind: 'work', startAt: start, endAt: start + 3 * 3_600_000, source: 'live' })
  // Stamped with the time it is made: only the words matter.
  const words = async () => (await (await buildOrderPdf(db, [job.id], { settings, t: (k: string) => k, locale: 'en-US', includePhotos: false } as never)).text()).match(/\(\d+ h[^)]*\)/g)
  const before = await words()
  expect(before).toContain('(3 h 00 min)')
  await db.people.toCollection().modify({ countsForStats: false })
  expect(await words()).toEqual(before)
})

it('says whose time was help from another team', async () => {
  const db = await freshDb()
  await loadDemoData(db)
  const entry = (await db.timeEntries.toArray()).find((e) => e.kind === 'work' && !e.deletedAt)!
  await db.timeEntries.update(entry.id, { help: { from: 'Cotorrisa', to: 'Norte' } })
  const settings = (await db.settings.get('app')) as Settings
  const t = (k: string, o?: Record<string, string>) => (k === 'help.fromTo' ? `HELP ${o!.from} ${o!.to}` : k)
  const text = await (await buildOrderPdf(db, [entry.jobId], { settings, t, locale: 'en-US', includePhotos: false } as never)).text()
  expect(text.match(/HELP Cotorrisa Norte/g)!.length).toBeGreaterThanOrEqual(2) // the crew and their times
  expect(text).toContain('(help.tag)')
})
