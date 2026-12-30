// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { freshDb } from './helpers'
import { resolveFields } from '../../src/data/repositories/sheetRepo'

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
})
