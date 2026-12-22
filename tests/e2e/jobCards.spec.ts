import { expect, test } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test.use({ viewport: { width: 390, height: 844 } })

test('each job in the Jobs list shows its customer and work order in full on a phone', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('100177')
  await page.getByLabel('Cliente', { exact: true }).fill('Maquinados de Precisión del Bajío')
  await page.getByRole('combobox', { name: 'Tipo', exact: true }).selectOption({ label: 'Spindle' })
  await page.getByLabel('Modelo', { exact: true }).fill('PK-315 alta velocidad')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByTestId('job-pieces')).toHaveText('Spindle · PK-315 alta velocidad')

  await page.goto('./#/admin/jobs')
  const card = page.getByTestId('job-card').filter({ hasText: 'WO-100177' })
  await expect(card.getByTestId('job-card-customer')).toHaveText('Maquinados de Precisión del Bajío')
  await expect(card.getByTestId('job-card-order')).toHaveText('WO-100177')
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

test('the list opens on what is open; the search and the filter window find the rest', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  const cards = page.getByTestId('job-card'), chips = page.getByRole('group', { name: 'Estado' })
  await expect(cards.first()).toBeVisible()
  const open = await cards.count()
  await expect(chips.getByRole('button', { name: `Abiertos ${open}` })).toHaveAttribute('aria-pressed', 'true')
  await chips.getByRole('button', { name: 'Todos' }).click()
  const all = await cards.count()
  expect(all).toBeGreaterThan(open)

  // Type, status and dates are in the window; the button says how many are on.
  await page.getByRole('button', { name: 'Filtros' }).click()
  const win = page.getByRole('dialog', { name: 'Filtros' })
  await win.getByRole('combobox', { name: 'Tipo' }).selectOption({ label: 'Spindle' })
  await win.getByRole('button', { name: /^Ver / }).click()
  await expect(page.getByRole('button', { name: 'Filtros (1)' })).toBeVisible()
  for (const title of await cards.getByTestId('job-card-title').allTextContents()) expect(title).toContain('Spindle')
  expect(await cards.count()).toBeLessThan(all)
  await page.getByRole('button', { name: 'Filtros (1)' }).click()
  await win.getByRole('button', { name: 'Quitar filtros' }).click()
  await win.getByRole('button', { name: /^Ver / }).click()
  await expect(cards).toHaveCount(all)

  // Nothing among the open ones: one tap looks everywhere.
  await chips.getByRole('button', { name: 'En almacén' }).click()
  await page.getByRole('searchbox', { name: 'Buscar' }).fill('ORD-DEMO-100')
  await expect(cards).toHaveCount(0)
  await page.getByRole('button', { name: 'Buscar en todos' }).click()
  await expect(cards).toHaveCount(1)
})
