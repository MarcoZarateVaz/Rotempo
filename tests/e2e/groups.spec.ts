import { expect, test } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test('one job with two models: 13 spindles and 13 heads, each with its own readings, in one PDF', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('ORD-MIX-01')
  // First model: spindles.
  await page.getByRole('combobox', { name: 'Tipo', exact: true }).first().selectOption({ label: 'Spindle' })
  await page.getByLabel('Modelo nuevo').first().fill('DS-2')
  await page.getByRole('textbox', { name: 'Cantidad', exact: true }).first().fill('13')
  // Second model in the same job: heads.
  await page.getByRole('button', { name: 'Agregar otro modelo' }).click()
  const g2 = page.getByRole('group', { name: 'Modelo 2' })
  await expect(g2.getByRole('combobox', { name: 'Tipo', exact: true })).toHaveValue(/.+/)
  await g2.getByRole('combobox', { name: 'Tipo', exact: true }).selectOption({ label: 'Cabezal' })
  await g2.getByLabel('Modelo nuevo').fill('H-40')
  await g2.getByRole('textbox', { name: 'Cantidad', exact: true }).fill('13')
  await page.getByRole('button', { name: 'Guardar' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Spindle · DS-2 ×13 + Cabezal · H-40 ×13')
  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Mediciones de torque' }) })
  // One button per model, measured the usual way for its type.
  await panel.getByRole('button', { name: /Medir spindles · Spindle · DS-2 ×13/ }).click()
  await expect(panel.getByText(/Nuevo spindle · Spindle · DS-2/)).toBeVisible()
  await panel.getByLabel('SN', { exact: true }).fill('2717')
  await panel.getByLabel('Mean', { exact: true }).fill('0.39')
  await panel.getByRole('button', { name: 'Agregar fila' }).click()
  await expect(panel.getByLabel('SN', { exact: true })).toHaveValue('2718')
  await panel.getByRole('button', { name: /Medir cabezales · Cabezal · H-40 ×13/ }).click()
  await panel.getByLabel('Cabezal / pieza').fill('H-01')
  await panel.getByRole('button', { name: '16', exact: true }).click()
  await panel.getByLabel('Torque (lb·ft)').fill('16.1')
  await panel.getByRole('button', { name: 'Agregar fila' }).click()

  const machine = panel.getByRole('table', { name: /Máquina de prueba.*Spindle · DS-2/ })
  const wrench = panel.getByRole('table', { name: /Llave de torque.*Cabezal · H-40/ })
  await expect(machine).toContainText('2717')
  await expect(wrench).toContainText('H-01')
  await expect(machine).not.toContainText('H-01')

  // Editing keeps the row in its model.
  await wrench.getByRole('button', { name: 'Editar' }).click()
  await expect(panel.getByText(/Cabezal · H-40/).first()).toBeVisible()
  await panel.getByLabel('Torque (lb·ft)').fill('16.3')
  await panel.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(wrench).toContainText('16.3')

  // The edit page shows both models again.
  await page.getByRole('link', { name: 'Editar' }).first().click()
  await expect(page.getByRole('group', { name: 'Modelo 2' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).click()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar PDF' }).first().click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/\.pdf$/)
  if (process.env.SAVE_PDF) await file.saveAs(process.env.SAVE_PDF)
})
