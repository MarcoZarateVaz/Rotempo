// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { createJobRepo } from '../../src/data/repositories/jobRepo'
import { createSheetRepo, resolveFields } from '../../src/data/repositories/sheetRepo'

describe('sheet repository', () => {
  it('lets a model override built-in fields and add custom ones', async () => {
    const db = await freshDb()
    const type = (await db.jobTypes.toArray())[0]!
    await db.sheetFields.add({ id: 'a', createdAt: 0, updatedAt: 0, jobTypeId: type.id, key: 'bigSpringColor', type: 'select', options: ['Rojo', 'Azul'], order: 2, active: true })
    await db.sheetFields.add({ id: 'b', createdAt: 0, updatedAt: 0, jobTypeId: type.id, modelId: 'M', key: 'damage', type: 'text', order: 4, active: false })
    await db.sheetFields.add({ id: 'c', createdAt: 0, updatedAt: 0, jobTypeId: type.id, modelId: 'M', key: 'custom_x', type: 'number', label: 'Juego axial', order: 100, active: true })
    const forType = await resolveFields(db, type.id)
    expect(forType.find((f) => f.key === 'bigSpringColor')?.options).toEqual(['Rojo', 'Azul'])
    expect(forType.some((f) => f.key === 'damage')).toBe(true)
    const forModel = await resolveFields(db, type.id, 'M')
    expect(forModel.some((f) => f.key === 'damage')).toBe(false)
    expect(forModel.at(-1)?.label).toBe('Juego axial')
  })

  it('finds the previous setup for the same customer + model and the serial history', async () => {
    const db = await freshDb()
    const jobs = createJobRepo(db)
    const sheets = createSheetRepo(db)
    const type = (await db.jobTypes.toArray())[0]!
    const base = { jobTypeId: type.id, modelId: 'M', customerId: 'C', quantity: 1, status: 'done' as const, timingMode: 'total' as const, isRework: false, excludeFromStats: false, isRetroactive: false }
    const j1 = await jobs.create({ ...base, receivedAt: 1 }, [{ serialNumber: 'DEMO-001' }])
    const i1 = (await jobs.items(j1.id))[0]!
    await sheets.save(i1, 'departure', { values: { adjustedTorque: 'pos 5' }, torqueReadings: [12], torqueUnit: 'N_m' })
    const j2 = await jobs.create({ ...base, receivedAt: 2 }, [{ serialNumber: 'DEMO-001' }])
    const i2 = (await jobs.items(j2.id))[0]!
    const prev = await sheets.previousConfig(j2, i2.id)
    expect(prev?.sheet.values.adjustedTorque).toBe('pos 5')
    const other = await jobs.create({ ...base, customerId: 'D', receivedAt: 3 }, [{ serialNumber: 'DEMO-009' }])
    expect(await sheets.previousConfig(other, 'x')).toBeUndefined()
    const hist = await sheets.serialHistory('DEMO-001')
    expect(hist.map((h) => h.job.id)).toEqual([j2.id, j1.id])
    expect(hist[1]!.departure?.torqueReadings).toEqual([12])
  })
})
