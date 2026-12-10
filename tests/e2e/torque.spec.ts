import { expect, test } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test('spindle torque readings: add with next number, edit, delete, PDF', async ({ page }) => {
  test.setTimeout(60_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()

  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Mediciones de torque' }) })
  await panel.getByRole('button', { name: 'Agregar mediciones' }).click()
  // The demo job is a head, so it starts on the torque wrench; this test uses the spindle machine.
  await expect(panel.getByLabel('Cómo se mide')).toHaveValue('wrench')
  await panel.getByLabel('Cómo se mide').selectOption('machine')
  await panel.getByLabel('Condiciones de la prueba').fill('#20 · 400 · 200')
  await panel.getByLabel('Spindle').fill('2706')
  await panel.getByLabel('Cabeza').selectOption('A')
  await panel.getByLabel('SN del controlador').fill('4137220172')
  for (const [k, v] of [['Min', '0.267'], ['Mean', '0,386'], ['Max', '0.531'], ['Oscil', '0.004'], ['Dev', '0.003']]) await panel.getByLabel(k, { exact: true }).fill(v)
  await panel.getByRole('button', { name: 'Agregar fila' }).click()

  const table = panel.getByRole('table', { name: 'Mediciones de torque' })
  await expect(table.getByRole('row')).toHaveCount(2)
  await expect(table.getByRole('row').nth(1)).toContainText('2706')
  await expect(table.getByRole('row').nth(1)).toContainText('0.386')
  // Ready for the next spindle: number up, head and controller kept, values empty.
  await expect(panel.getByLabel('Spindle')).toHaveValue('2707')
  await expect(panel.getByLabel('SN del controlador')).toHaveValue('4137220172')
  await expect(panel.getByLabel('Min', { exact: true })).toHaveValue('')
  await expect(panel.getByLabel('Min', { exact: true })).toBeFocused()

  // A typo is flagged before saving.
  await panel.getByLabel('Min', { exact: true }).fill('0.5')
  await panel.getByLabel('Mean', { exact: true }).fill('0.36')
  await expect(panel.getByText('Min es mayor que Mean')).toBeVisible()
  await panel.getByLabel('Min', { exact: true }).fill('0.269')
  await panel.getByLabel('Max', { exact: true }).fill('0.470')
  await panel.getByRole('button', { name: 'Agregar fila' }).click()
  await expect(table.getByRole('row')).toHaveCount(3)

  // Edit the second row.
  await table.getByRole('row').nth(2).getByRole('button', { name: 'Editar' }).click()
  await expect(panel.getByText('Editando la fila 2')).toBeVisible()
  await panel.getByLabel('Dev', { exact: true }).fill('0.002')
  await panel.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(table.getByRole('row').nth(2)).toContainText('0.002')

  // Delete the first row.
  await table.getByRole('row').nth(1).getByRole('button', { name: 'Borrar' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Borrar' }).click()
  await expect(table.getByRole('row')).toHaveCount(2)
  await expect(table).not.toContainText('2706')

  // The PDF still builds with the table.
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar PDF' }).first().click()
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/)

  // The rows and conditions are saved on the device.
  await page.reload()
  await expect(page.getByLabel('Condiciones de la prueba')).toHaveValue('#20 · 400 · 200')
})

test('head torque with the torque wrench: one lb·ft value per head and a target', async ({ page }) => {
  test.setTimeout(60_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()
  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Mediciones de torque' }) })
  await panel.getByRole('button', { name: 'Agregar mediciones' }).click()
  await expect(panel.getByLabel('Cómo se mide')).toHaveValue('wrench')
  await expect(panel.getByLabel('Min', { exact: true })).toHaveCount(0)
  // Quick choices 10, 16 and 25 lb·ft, or any other value typed.
  await panel.getByRole('button', { name: '16', exact: true }).click()
  await expect(panel.getByLabel('Torque de prueba (lb·ft)')).toHaveValue('16')
  await expect(panel.getByRole('button', { name: '16', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await panel.getByLabel('Cabezal / pieza').fill('H-01')
  await panel.getByLabel('Torque (lb·ft)').fill('16,2')
  await panel.getByRole('button', { name: 'Agregar fila' }).click()
  const table = panel.getByRole('table', { name: 'Mediciones de torque' })
  await expect(table.getByRole('row').nth(1)).toContainText('H-01')
  await expect(table.getByRole('row').nth(1)).toContainText('16.2')
  await expect(panel.getByLabel('Cabezal / pieza')).toHaveValue('H-02')
  await expect(panel.getByLabel('Torque (lb·ft)')).toBeFocused()
  // The test torque stays for the next head; a second check of H-01 at 25 lb·ft.
  await expect(panel.getByLabel('Torque de prueba (lb·ft)')).toHaveValue('16')
  await panel.getByLabel('Cabezal / pieza').fill('H-01')
  await panel.getByRole('button', { name: '25', exact: true }).click()
  await panel.getByLabel('Torque (lb·ft)').fill('25.3')
  await panel.getByRole('button', { name: 'Agregar fila' }).click()
  await expect(table.getByRole('row').nth(2)).toContainText('25')
  await expect(table.getByRole('row').nth(2)).toContainText('25.3')
  await panel.getByLabel('Torque de prueba (lb·ft)').fill('12.5')
  await expect(panel.getByRole('button', { name: '25', exact: true })).toHaveAttribute('aria-pressed', 'false')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar PDF' }).first().click()
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/)
})

test('the quick head torques are changed in Settings', async ({ page }) => {
  test.setTimeout(60_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/settings')
  const card = page.locator('section', { has: page.getByRole('heading', { name: 'Torques rápidos de cabezales' }) })
  await card.getByRole('button', { name: 'Quitar 25 lb·ft' }).click()
  await card.getByLabel('Nuevo torque rápido (lb·ft)').fill('20')
  await card.getByRole('button', { name: 'Agregar' }).click()
  await expect(card.getByRole('listitem')).toHaveText([/10/, /16/, /20/])
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()
  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Mediciones de torque' }) })
  await panel.getByRole('button', { name: 'Agregar mediciones' }).click()
  await expect(panel.getByRole('button', { name: '20', exact: true })).toBeVisible()
  await expect(panel.getByRole('button', { name: '25', exact: true })).toHaveCount(0)
  await page.goto('./#/admin/settings')
  await card.getByRole('button', { name: 'Volver a 10, 16 y 25' }).click()
  await expect(card.getByRole('listitem')).toHaveText([/10/, /16/, /25/])
})
