import type { RotempoDB } from './db'
import { eraseAllData } from './maintenance'
import { createJobRepo } from './repositories/jobRepo'
import { newId } from './ids'
import type { Customer, Model, Person, TimeEntry } from '../domain/types'
import { addDays, startOfDay, MS_HOUR, MS_MIN } from '../domain/time'

/**
 * Replaces all data with clearly fictitious demo records
 * (Cliente A, Modelo Demo 1, DEMO-001…). No real names, specs or torque values.
 */
/** 7:00 of the next Monday–Friday after the day of t. */
const nextWorkDay = (t: number) => {
  let d = startOfDay(addDays(t, 1))
  while ([0, 6].includes(new Date(d).getDay())) d = addDays(d, 1)
  return d + 7 * MS_HOUR
}

export async function loadDemoData(db: RotempoDB, today = Date.now()): Promise<void> {
  await eraseAllData(db, { keepPin: true })
  const t = Date.now()
  const types = await db.jobTypes.orderBy('order').toArray()
  const [head, spindle, chuck] = types
  if (!head || !spindle || !chuck) return
  const settings = await db.settings.get('app')
  if (settings) await db.settings.put({ ...settings, setupCompleted: true, dataMode: 'company' })

  const model = (jobTypeId: string, name: string): Model => ({ id: newId(), createdAt: t, updatedAt: t, jobTypeId, name, active: true })
  const models = [model(head.id, 'Modelo Demo 1'), model(head.id, 'Modelo Demo 2'), model(spindle.id, 'Modelo Demo 3'), model(chuck.id, 'Modelo Demo 4')]
  await db.models.bulkAdd(models)
  const customers: Customer[] = ['Cliente A', 'Cliente B'].map((name) => ({ id: newId(), createdAt: t, updatedAt: t, name }))
  await db.customers.bulkAdd(customers)

  // Fictitious staff: three technicians and an area lead (who does not count toward averages).
  const person = (name: string, role: Person['role']): Person => ({ id: newId(), createdAt: t, updatedAt: t, name, role, countsForStats: role === 'technician', active: true })
  const staff = [person('Técnico Demo A', 'technician'), person('Técnico Demo B', 'technician'), person('Técnico Demo C', 'technician'), person('Jefe Demo', 'area_lead')]
  await db.people.bulkAdd(staff)
  const [ta, tb, tc] = staff as [Person, Person, Person, Person]

  const jobs = createJobRepo(db)
  const reasons = await db.pauseReasons.toArray()
  const missing = reasons.find((r) => r.builtinKey === 'missingParts')
  let serial = 1

  // Finished jobs over the last weeks, each spread over several working days. The last
  // number scales the time so jobs land faster or slower than their model's average.
  const plan: Array<[Model, number, number, boolean, number]> = [
    [models[0]!, 2, 30, false, 1], [models[0]!, 1, 24, false, 1], [models[0]!, 3, 17, true, 1],
    [models[1]!, 1, 14, false, 1], [models[2]!, 1, 10, false, 1], [models[3]!, 2, 6, false, 1],
    [models[0]!, 1, 80, false, 0.85], [models[0]!, 1, 72, false, 1.1], [models[0]!, 2, 64, false, 0.95], [models[0]!, 1, 44, false, 1.55],
    [models[1]!, 1, 76, false, 0.9], [models[1]!, 1, 58, false, 1.05], [models[1]!, 2, 38, false, 1.25], [models[1]!, 1, 21, false, 0.7],
    [models[2]!, 1, 78, false, 1.15], [models[2]!, 1, 66, false, 0.8], [models[2]!, 2, 50, false, 1], [models[2]!, 1, 33, false, 1.45], [models[2]!, 1, 19, false, 0.9],
    [models[3]!, 1, 74, false, 1], [models[3]!, 3, 61, false, 0.75], [models[3]!, 1, 47, false, 1.2], [models[3]!, 1, 28, false, 0.95], [models[3]!, 2, 12, false, 1.7],
  ]
  for (const [m, qty, daysAgo, rework, factor] of plan) {
    const start = nextWorkDay(addDays(today, -daysAgo - 1))
    const job = await jobs.create({
      jobTypeId: m.jobTypeId, modelId: m.id, quantity: qty, status: 'done', timingMode: 'stages', isRework: rework,
      excludeFromStats: false, isRetroactive: true, receivedAt: start, closedAt: addDays(start, 3), dueAt: addDays(start, factor > 1.3 ? 2 : 4),
      customerId: customers[serial % 2]!.id, orderNumber: `ORD-DEMO-${String(serial).padStart(3, '0')}`,
    }, Array.from({ length: qty }, () => ({ serialNumber: `DEMO-${String(serial++).padStart(3, '0')}` })))
    const stages = await jobs.stages(job.id)
    let cursor = start
    const entries: TimeEntry[] = []
    stages.forEach((st, i) => {
      const dur = (35 + ((i * 17 + qty * 13 + daysAgo) % 50)) * MS_MIN * qty * (rework ? 1.6 : 1) * factor
      // Some stages are done by two technicians side by side (shorter, but more man-hours).
      const pair = (i + daysAgo) % 3 === 0
      const crew = pair ? [ta, tb] : [[ta, tb, tc][(i + qty) % 3]!]
      const elapsed = pair ? dur * 0.62 : dur
      for (const p of crew) entries.push({ id: newId(), createdAt: t, updatedAt: t, jobId: job.id, jobStageId: st.id, personId: p.id, kind: 'work', startAt: cursor, endAt: cursor + elapsed, source: 'manual' })
      cursor += elapsed
      if (i === 3 && missing) {
        entries.push({ id: newId(), createdAt: t, updatedAt: t, jobId: job.id, jobStageId: st.id, kind: 'pause', pauseReasonId: missing.id, startAt: cursor, endAt: cursor + 90 * MS_MIN, source: 'manual' })
        cursor += 90 * MS_MIN
      }
      // Skip the 12–13 meal break; after 16:00 move to the next work day at 7:00.
      const d = new Date(cursor)
      if (d.getHours() === 12) cursor = startOfDay(cursor) + 13 * MS_HOUR
      if (d.getHours() >= 16) cursor = nextWorkDay(cursor)
    })
    await db.timeEntries.bulkAdd(entries)
    for (const st of stages) await db.jobStages.put({ ...st, status: 'done' })
  }

  // One open job in progress, received yesterday.
  await jobs.create({
    jobTypeId: head.id, modelId: models[0]!.id, quantity: 1, status: 'received', timingMode: 'stages', isRework: false,
    excludeFromStats: false, isRetroactive: false, receivedAt: addDays(today, -1), customerId: customers[1]!.id, orderNumber: 'ORD-DEMO-100',
    notes: 'Trabajo de demostración', dueAt: startOfDay(addDays(today, 1)) + 17 * MS_HOUR,
  }, [{ serialNumber: 'DEMO-001' }])

  // Two more open jobs so the shop-health page has something to watch: one overdue with
  // its first stages worked, one on hold waiting for parts.
  const openPlan: Array<[Model, number, string, boolean]> = [[models[2]!, 3, 'ORD-DEMO-101', false], [models[3]!, 2, 'ORD-DEMO-102', true]]
  for (const [m, worked, orderNumber, waiting] of openPlan) {
    const start = nextWorkDay(addDays(today, -6))
    const job = await jobs.create({
      jobTypeId: m.jobTypeId, modelId: m.id, quantity: 1, status: waiting ? 'waiting_parts' : 'in_progress', timingMode: 'stages', isRework: false,
      excludeFromStats: false, isRetroactive: true, receivedAt: start, customerId: customers[0]!.id, orderNumber,
      dueAt: waiting ? addDays(today, 5) : startOfDay(addDays(today, -1)) + 16 * MS_HOUR,
    }, [{ serialNumber: `DEMO-${String(serial++).padStart(3, '0')}` }])
    const stages = await jobs.stages(job.id)
    let cursor = start + 7 * MS_HOUR - (start - startOfDay(start))
    const entries: TimeEntry[] = []
    stages.slice(0, worked).forEach((st, i) => {
      const elapsed = (50 + i * 20) * MS_MIN * (waiting ? 1 : 1.6)
      entries.push({ id: newId(), createdAt: t, updatedAt: t, jobId: job.id, jobStageId: st.id, personId: tc.id, kind: 'work', startAt: cursor, endAt: cursor + elapsed, source: 'manual' })
      cursor += elapsed
    })
    if (waiting && missing) entries.push({ id: newId(), createdAt: t, updatedAt: t, jobId: job.id, kind: 'pause', pauseReasonId: missing.id, startAt: cursor, source: 'manual' })
    await db.timeEntries.bulkAdd(entries)
    for (const [i, st] of stages.entries()) if (i < worked) await db.jobStages.put({ ...st, status: i < worked - 1 || waiting ? 'done' : 'active' })
  }

  // Example checklist (generic, user-editable wording) and parts with one warehouse error.
  await db.checklistTemplates.add({ id: newId(), createdAt: t, updatedAt: t, name: 'Checklist demo de cierre', items: [
    { id: newId(), text: 'Pieza limpia (demo)' }, { id: newId(), text: 'Fotos de salida tomadas (demo)' }, { id: newId(), text: 'Etiqueta QR colocada (demo)' },
  ], active: true })
  const doneJobs = (await db.jobs.toArray()).filter((j) => j.status === 'done').sort((a, b) => a.receivedAt - b.receivedAt)
  const pj = doneJobs.slice(0, 3)
  await db.parts.bulkAdd(pj.flatMap((j, i) => [
    { id: newId(), createdAt: t, updatedAt: t, jobId: j.id, partNumber: `DEMO-P-00${i + 1}`, description: 'Refacción demo', quantity: 1, deliveredCorrect: true },
    ...(i === 1 ? [{ id: newId(), createdAt: t, updatedAt: t, jobId: j.id, partNumber: 'DEMO-P-009', description: 'Refacción demo', quantity: 2, deliveredCorrect: false, errorReason: 'Número de parte equivocado (demo)', waitMinutes: 45 }] : []),
  ]))

  // Sheet for the first finished piece (text values only: no invented specs or torque values).
  const first = (await db.jobItems.where('serialNumber').equals('DEMO-001').toArray()).sort((a, b) => a.createdAt - b.createdAt)[0]
  if (first) {
    const base = { jobId: first.jobId, jobItemId: first.id, torqueReadings: [], torqueUnit: 'lbf_in' as const, diffReasons: {} }
    await db.itemSheets.bulkAdd([
      { id: newId(), createdAt: t, updatedAt: t, phase: 'arrival', values: { adjustedTorque: 'Posición demo A', bigSpringColor: 'Color demo', damage: 'Daño de ejemplo (demo)' }, ...base },
      { id: newId(), createdAt: t, updatedAt: t, phase: 'departure', values: { adjustedTorque: 'Posición demo A', bigSpringColor: 'Color demo', replacedParts: 'Parte demo X' }, ...base },
    ])
  }
}
