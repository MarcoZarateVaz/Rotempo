import { expect, test } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test.use({ viewport: { width: 390, height: 844 } })

test('each job in the Jobs list shows its customer and work order in full on a phone', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('ORD-2291-REBUILD-PLANTA-NORTE')
  await page.getByLabel('Cliente', { exact: true }).fill('Maquinados de Precisión del Bajío')
  await page.getByRole('combobox', { name: 'Tipo', exact: true }).selectOption({ label: 'Spindle' })
  await page.getByLabel('Modelo', { exact: true }).fill('PK-315 alta velocidad')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('main h1')).toHaveText('Spindle · PK-315 alta velocidad')

  await page.goto('./#/admin/jobs')
  const card = page.getByTestId('job-card').filter({ hasText: 'ORD-2291-REBUILD-PLANTA-NORTE' })
  await expect(card.getByTestId('job-card-customer')).toHaveText('Maquinados de Precisión del Bajío')
  await expect(card.getByTestId('job-card-order')).toHaveText('Orden ORD-2291-REBUILD-PLANTA-NORTE')
  await expect(card).toContainText('Spindle · PK-315 alta velocidad')
  // Nothing is cut off with "…": no line is wider than the card.
  const clipped = await card.evaluate((el) => [...el.querySelectorAll('p, span')].some((n) => n.scrollWidth > n.clientWidth + 1 || getComputedStyle(n).textOverflow === 'ellipsis'))
  expect(clipped).toBe(false)
  await expect(page.getByText('Invalid Date')).toHaveCount(0)
  if (process.env.SHOT) {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(800)
    await page.screenshot({ path: process.env.SHOT, fullPage: true })
  }
})
