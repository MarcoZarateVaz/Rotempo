import { expect, test } from '@playwright/test'
import { completeSetup, openSection } from './helpers.ts'

// What the review of the whole app found (1.63).

test('two quick taps on Save write the job down once', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Cliente', { exact: true }).fill('Cliente A')
  await page.getByRole('button', { name: 'Guardar', exact: true }).dblclick()
  await expect(page).not.toHaveURL(/new$/)
  await page.goto('./#/admin/jobs')
  await expect(page.getByRole('main').getByText('Cliente A')).toHaveCount(1)
})

test('data that cannot be opened is said, not a blank screen', async ({ page }) => {
  await page.addInitScript(() => { IDBFactory.prototype.open = () => { throw new DOMException('full', 'QuotaExceededError') } })
  await page.goto('./')
  await expect(page.getByRole('alert')).toContainText('Rotempo could not open your data')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('hours typed over others are asked about, and a duration goes after them', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Modelo', { exact: true }).fill('H-40')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await openSection(page, 'Horas')
  const sessions = page.locator('details', { has: page.getByRole('heading', { name: 'Horas' }) })
  const dlg = page.getByRole('dialog', { name: 'Agregar sesión' })
  const add = async (from: string, to: string) => {
    await sessions.getByRole('button', { name: 'Agregar sesión' }).click()
    await dlg.locator('input[type=checkbox]').nth(0).check()
    await dlg.locator('input[type=datetime-local]').nth(0).fill(`2025-12-09T${from}`)
    await dlg.locator('input[type=datetime-local]').nth(1).fill(`2025-12-09T${to}`)
    await dlg.getByRole('button', { name: 'Guardar', exact: true }).click()
  }
  await add('07:00', '09:00')
  await expect(dlg).toBeHidden()
  await add('08:00', '10:00')
  await expect(dlg.getByText(/Se contaría dos veces/)).toBeVisible()
  await expect(dlg.getByRole('button', { name: 'Guardar de todos modos' })).toBeVisible()
  await dlg.getByRole('button', { name: 'Cancelar' }).click()

  // By duration there is no hour to repeat: it goes from 9:00 on, and nothing is asked.
  await sessions.getByRole('button', { name: 'Agregar sesión' }).click()
  await dlg.locator('input[type=checkbox]').nth(0).check()
  await dlg.getByRole('radio', { name: /duraci/i }).check()
  await dlg.locator('input[type=date]').fill('2025-12-09')
  await dlg.getByLabel('Horas', { exact: true }).fill('2')
  await dlg.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(dlg).toBeHidden()
  await expect(sessions.getByText(/4\sh\s00\smin trabajadas/)).toBeVisible()
})
