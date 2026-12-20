import { expect, test } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test('shop health: plots jobs, filters by type, opens a job panel and shows the table', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/health')
  await expect(page.getByRole('heading', { name: 'Salud del taller' })).toBeVisible()
  const dots = page.locator('.swarm-dot')
  await expect(dots.first()).toBeVisible()
  expect(await dots.count()).toBeGreaterThan(10)

  await page.getByRole('button', { name: 'Por tipo', exact: true }).click()
  await page.getByRole('group', { name: 'Tipo' }).getByRole('button', { name: 'Spindle' }).click()
  await expect(page.getByText(/\d+ de \d+ trabajos/)).toBeVisible()

  // The watchlist lists the demo job on hold; it opens the side panel, Escape closes it. (Nothing is "late" since 1.40.)
  await page.getByRole('listitem').getByRole('button', { name: /ORD-DEMO-102/ }).click()
  const panel = page.getByRole('dialog')
  await expect(panel.getByText('Atrasado')).toHaveCount(0)
  await expect(panel.getByRole('link', { name: 'Abrir el trabajo' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()

  await page.getByRole('button', { name: 'Ver tabla' }).click()
  await expect(page.getByRole('table')).toContainText('ORD-DEMO-101')
})
