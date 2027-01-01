import { expect, test, type Page } from '@playwright/test'
import { completeSetup, openControl, openJob, unlockIfNeeded } from './helpers.ts'

async function addJob(page: Page, order: string, customer: string, model: string) {
  await page.goto('./#/work')
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill(order)
  await page.getByLabel('Cliente', { exact: true }).fill(customer)
  await page.getByLabel('Modelo', { exact: true }).fill(model)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(openJob(page, order)).toBeVisible()
}
const entries = (page: Page) => page.evaluate(() => new Promise<number>((resolve) => {
  const open = indexedDB.open('rotempo')
  open.onsuccess = () => { const r = open.result.transaction('timeEntries').objectStore('timeEntries').count(); r.onsuccess = () => resolve(r.result) }
}))

test('quick control: find a job while typing, and inspection comes before polishing', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 17, 10) })
  await completeSetup(page, { tech: 'Ana' })
  await addJob(page, '100801', 'Alameda', 'PK 870')
  await openControl(page, '100801')
  const find = page.getByRole('button', { name: 'Buscar trabajo' })
  await expect(page.getByTestId('quick-customer')).toHaveText('Alameda')
  // With a single job there is nothing to look for.
  await expect(find).toHaveCount(0)
  await addJob(page, '100802', 'Peña Bottling', 'VP 730')
  await addJob(page, '100803', 'Smucker', 'VP 955')

  await openControl(page, '100801')
  await find.click()
  const dialog = page.getByRole('dialog', { name: 'Buscar trabajo' })
  const box = dialog.getByRole('searchbox')
  const results = dialog.getByTestId('search-results').getByRole('listitem')
  await expect(box).toBeFocused()
  await expect(results).toHaveCount(3)
  await box.fill('vp')
  await expect(results).toHaveCount(2)
  await box.fill('pena')
  await expect(results).toHaveCount(1)
  await box.fill('nada')
  await expect(dialog.getByText('Ningún trabajo coincide.')).toBeVisible()
  await box.fill('0802')
  await results.getByRole('button').click()
  await expect(dialog).toBeHidden()
  await expect(page.getByTestId('quick-customer')).toHaveText('Peña Bottling')
  expect(await entries(page)).toBe(0)

  const stage = page.getByTestId('quick-stage')
  await page.getByRole('button', { name: 'Etapa siguiente' }).click()
  await expect(stage).toHaveText('Inspección')
  await page.getByRole('button', { name: 'Etapa siguiente' }).click()
  await expect(stage).toHaveText('Pulido')
})

test('quick control: a day without lunch counts it, only that day, and can be taken back', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 17, 10) })
  await completeSetup(page, { tech: 'Ana' })
  await addJob(page, '100810', 'Alameda', 'PK 870')
  await openControl(page, '100810')
  await page.getByRole('button', { name: 'Entrada: Ana' }).click()
  await expect(page.getByRole('button', { name: 'Salida: Ana' })).toBeVisible()
  const timer = page.getByTestId('quick-timer')
  const skip = page.getByRole('button', { name: 'Hoy no tomé lunch', exact: true })
  // The clock jumps, so the app asks for the PIN.
  const jump = async (day: number, hour: number) => {
    await page.clock.setSystemTime(new Date(2026, 11, day, hour))
    await page.clock.runFor(61_000)
    await unlockIfNeeded(page)
  }
  await jump(17, 14)
  await expect(timer).toHaveText(/^3\sh/)
  await skip.click()
  await expect(page.getByTestId('no-lunch')).toContainText('Hoy sin lunch.')
  await expect(timer).toHaveText(/^4\sh/)
  await page.getByRole('button', { name: 'Quitar «Hoy no tomé lunch»' }).click()
  await expect(timer).toHaveText(/^3\sh/)
  await skip.click()
  await page.getByRole('button', { name: 'Salida: Ana' }).click()
  await expect(timer).toHaveText(/^4\sh/)
  // Tomorrow it is off again by itself.
  await jump(18, 9)
  await expect(skip).toBeVisible()
})
