import { expect, test } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test('"Guardar y volver al inicio" saves the field being typed and goes back to the board', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()
  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Mediciones de torque' }) })
  await panel.getByRole('button', { name: /Medir spindles/ }).click()
  // Still in the field (it saves when you leave it).
  await panel.getByLabel('Condiciones de la prueba').fill('#20 · 400 · 200')
  await page.getByRole('button', { name: 'Guardar y volver al inicio' }).first().click()
  await expect(page.getByRole('heading', { name: 'Tablero de punch' })).toBeVisible()
  await page.goBack()
  await expect(page.locator('section', { has: page.getByRole('heading', { name: 'Mediciones de torque' }) }).getByLabel('Condiciones de la prueba')).toHaveValue('#20 · 400 · 200')
  // Also at the end of the page.
  await expect(page.getByRole('button', { name: 'Guardar y volver al inicio' })).toHaveCount(2)
})
