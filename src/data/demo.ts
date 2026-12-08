import type { RotempoDB } from './db'
import { eraseAllData } from './maintenance'
import { createJobRepo } from './repositories/jobRepo'
import { newId } from './ids'
import type { Customer, Model, TimeEntry } from '../domain/types'
import { addDays, startOfDay, MS_HOUR, MS_MIN } from '../domain/time'

/**
 * Replaces all data with clearly fictitious demo records
 * (Cliente A, Modelo Demo 1, DEMO-001…). No real names, specs or torque values.
 */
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

  const jobs = createJobRepo(db)
  const reasons = await db.pauseReasons.toArray()
  const missing = reasons.find((r) => r.builtinKey === 'missingParts')
  let serial = 1

  // Finished jobs over the last weeks, each spread over several working days.
  const plan: Array<[Model, number, number, boolean]> = [
    [models[0]!, 2, 30, false], [models[0]!, 1, 24, false], [models[0]!, 3, 17, true],
    [models[1]!, 1, 14, false], [models[2]!, 1, 10, false], [models[3]!, 2, 6, false],
  ]
  for (const [m, qty, daysAgo, rework] of plan) {
    const start = startOfDay(addDays(today, -daysAgo)) + 8 * MS_HOUR
    const job = await jobs.create({
      jobTypeId: m.jobTypeId, modelId: m.id, quantity: qty, status: 'done', timingMode: 'stages', isRework: rework,
      excludeFromStats: false, isRetroactive: true, receivedAt: start, closedAt: addDays(start, 3),
      customerId: customers[serial % 2]!.id, orderNumber: `ORD-DEMO-${String(serial).padStart(3, '0')}`,
    }, Array.from({ length: qty }, () => ({ serialNumber: `DEMO-${String(serial++).padStart(3, '0')}` })))
    const stages = await jobs.stages(job.id)
    let cursor = start
    const entries: TimeEntry[] = []
    stages.forEach((st, i) => {
      const dur = (35 + ((i * 17 + qty * 13 + daysAgo) % 50)) * MS_MIN * qty * (rework ? 1.6 : 1)
      entries.push({ id: newId(), createdAt: t, updatedAt: t, jobId: job.id, jobStageId: st.id, kind: 'work', startAt: cursor, endAt: cursor + dur, source: 'manual' })
      cursor += dur
      if (i === 3 && missing) {
        entries.push({ id: newId(), createdAt: t, updatedAt: t, jobId: job.id, jobStageId: st.id, kind: 'pause', pauseReasonId: missing.id, startAt: cursor, endAt: cursor + 90 * MS_MIN, source: 'manual' })
        cursor += 90 * MS_MIN
      }
      // Next working day after 17:00.
      const d = new Date(cursor)
      if (d.getHours() >= 17) cursor = startOfDay(addDays(cursor, 1)) + 8 * MS_HOUR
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
