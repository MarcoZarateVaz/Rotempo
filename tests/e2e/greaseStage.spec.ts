import { expect, test } from '@playwright/test'
import { completeSetup, openSection } from './helpers.ts'

test('a new spindle job has its own "Llenado de grasa" stage right after Armado', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('100155')
  await page.getByRole('combobox', { name: 'Tipo', exact: true }).selectOption({ label: 'Spindle' })
  await page.getByLabel('Modelo', { exact: true }).fill('PK-315')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByTestId('job-pieces')).toHaveText('Spindle · PK-315')
  await openSection(page, 'Etapas')
  const stages = page.locator('details', { has: page.getByRole('heading', { name: 'Etapas' }) })
  const names = await stages.locator('ol > li span.flex-1').allTextContents()
  expect(names.indexOf('Llenado de grasa')).toBe(names.indexOf('Armado') + 1)
  expect(names).toHaveLength(9)
  if (process.env.SHOT) {
    await stages.locator('ol > li').nth(names.indexOf('Armado')).evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await page.evaluate(() => window.scrollBy(0, -170))
    await page.waitForTimeout(400)
    await page.screenshot({ path: process.env.SHOT })
  }
})
