import { expect, test } from '@playwright/test'
import { completeSetup, openPdf, openSection, unlockIfNeeded } from './helpers.ts'

test('heads: "Cómo llegaron" keeps set and real torque per serial and prints them', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page)
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('100111')
  const type = page.getByRole('combobox', { name: 'Tipo' })
  await expect(type).not.toHaveValue('') // the first type is picked once the list loads
  await type.selectOption({ label: 'Cabezal' })
  await expect(type.locator('option:checked')).toHaveText('Cabezal')
  await page.getByLabel('Modelo', { exact: true }).fill('H-40')
  await page.getByRole('button', { name: 'Uno más' }).click()
  // Heads: no serial numbers when creating the job; they go in "Cómo llegaron".
  await expect(page.getByLabel('Número de serie 1')).toHaveCount(0)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('main h1')).toBeVisible()

  // Right under the stages, closed until opened.
  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Cómo llegaron' }) })
  await expect(panel.locator('xpath=preceding-sibling::*[1]')).toContainText('Etapas')
  await expect(panel.getByText('Faltan 2 de 2')).toBeVisible()
  await openSection(page, 'Cómo llegaron')
  await panel.getByLabel('Número de serie 1').fill('SN-111')
  await panel.getByLabel('Número de serie 2').fill('SN-222')
  await panel.getByLabel('Número de serie 1').click()
  await page.waitForTimeout(300)
  await page.reload()
  await unlockIfNeeded(page)
  // It stays open (remembered), and the pieces keep their order.
  await expect(panel.getByLabel('Número de serie 1')).toHaveValue('SN-111')
  await expect(panel.getByLabel('Número de serie 2')).toHaveValue('SN-222')
  await panel.getByLabel('Set al llegar (lb·ft) 1').fill('16')
  await panel.getByLabel('Real al llegar (lb·ft) 1').fill('12,5')
  await panel.getByRole('button', { name: 'Resorte 1 (color · kg) 1' }).click()
  await page.getByRole('dialog', { name: 'Resorte 1: ¿de qué color llegó?' }).getByRole('listitem').filter({ hasText: 'Azul' }).click()
  await expect(panel.getByRole('button', { name: 'Resorte 1 (color · kg) 1' })).toContainText('25 kg')
  await panel.getByRole('button', { name: 'Líneas del resorte 2 1' }).click()
  await page.getByRole('dialog', { name: 'Resorte 2: ¿cuántas líneas tiene?' }).getByRole('listitem').filter({ hasText: '3' }).click()
  await panel.getByLabel('Número de serie 1').click()
  await page.waitForTimeout(500) // the last box saves when it is left
  await page.reload()
  await unlockIfNeeded(page)
  await expect(panel.getByLabel('Real al llegar (lb·ft) 1')).toHaveValue(/^12[.,]5$/)
  await expect(panel.getByLabel('Set al llegar (lb·ft) 1')).toHaveValue('16')
  await expect(panel.getByRole('button', { name: 'Resorte 1 (color · kg) 1' })).toContainText('Azul')
  await expect(panel.getByRole('button', { name: 'Líneas del resorte 2 1' })).toHaveText('3')

  await openPdf(page)
  await page.getByRole('link', { name: /^Más opciones del PDF/ }).click()
  await page.getByLabel('Idioma del reporte').selectOption('es')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Descargar PDF/ }).first().click()
  const { readFile } = await import('node:fs/promises')
  const text = (await readFile((await (await download).path())!)).toString('latin1')
  expect(text).toContain('C\xf3mo llegaron')
  expect(text).toContain('SN-111')
  expect(text).toContain('Azul')
  expect(text).toContain('25 kg')
})

test('spindle jobs have no "Cómo llegaron" table', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('100300')
  const type = page.getByRole('combobox', { name: 'Tipo' })
  await expect(type).not.toHaveValue('') // the first type is picked once the list loads
  await type.selectOption({ label: 'Spindle' })
  await expect(type.locator('option:checked')).toHaveText('Spindle')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('heading', { name: 'Grasa' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cómo llegaron' })).toHaveCount(0)
})
