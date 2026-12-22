import { expect, test } from '@playwright/test'
import { completeSetup, openSection } from './helpers.ts'

test('"Guardar y volver a trabajos" saves the field being typed and goes back to the jobs list', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()
  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Mediciones de torque' }) })
  await openSection(page, 'Mediciones de torque')
  await panel.getByRole('button', { name: /Medir spindles/ }).click()
  // Still in the field (it saves when you leave it).
  await panel.getByLabel('Condiciones de la prueba').fill('#20 · 400 · 200')
  await page.getByRole('button', { name: 'Guardar y volver a trabajos' }).first().click()
  await expect(page).toHaveURL(/#\/admin\/jobs$/)
  await expect(page.locator('main h1')).toHaveText('Trabajos')
  await page.goBack()
  await expect(page.locator('section', { has: page.getByRole('heading', { name: 'Mediciones de torque' }) }).getByLabel('Condiciones de la prueba')).toHaveValue('#20 · 400 · 200')
  // Only at the end of the page since 1.40.
  await expect(page.getByRole('button', { name: 'Guardar y volver a trabajos' })).toHaveCount(1)
})
