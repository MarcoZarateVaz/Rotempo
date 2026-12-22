import { expect, test, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

// Thursday Dec 17, 2026. The shift is 7:00 to 16:00.
const at = (h: number, m = 0) => new Date(2026, 11, 17, h, m)
const newJob = async (page: Page, order: string) => {
  await page.goto('./#/work')
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill(order)
  await page.getByLabel('Modelo', { exact: true }).fill(`Modelo ${order}`)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).not.toHaveURL(/new$/)
  await expect(page.getByRole('listitem').filter({ hasText: `WO-${order}` }).first()).toBeVisible()
}
const sessions = (page: Page) => page.evaluate(() => new Promise<Array<[number, number | undefined]>>((resolve) => {
  const open = indexedDB.open('rotempo')
  open.onsuccess = () => {
    const r = open.result.transaction('timeEntries').objectStore('timeEntries').getAll()
    r.onsuccess = () => resolve(r.result.sort((a, b) => a.startAt - b.startAt).map((e) => [e.startAt, e.endAt]))
  }
}))
const late = (page: Page) => page.getByRole('button', { name: 'Olvidé marcar entrada' })
const dialog = (page: Page) => page.getByRole('dialog', { name: '¿A qué hora empezaste?' })
const control = async (page: Page) => { await page.goto('./#/work/control'); await expect(page.getByTestId('quick-stage')).not.toHaveText('—') }

test('a forgotten punch in counts from the hour entered, can be corrected and undone', async ({ page }) => {
  await page.clock.install({ time: at(10) })
  await completeSetup(page, { tech: 'Ana' })
  await newJob(page, '100600')
  await control(page)
  await late(page).click()
  const time = dialog(page).getByLabel('Hora de entrada')
  await expect(time).toHaveValue('07:00')
  await time.fill('11:30')
  await expect(dialog(page).getByRole('alert')).toContainText('no puede ser más tarde que ahora')
  await expect(dialog(page).getByRole('button', { name: 'Entrada' })).toBeDisabled()
  await time.fill('08:15')
  await expect(page.getByTestId('late-in-total')).toContainText('1 h 45 min')
  await dialog(page).getByRole('button', { name: /Entrar desde las 0?8:15/ }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(page.getByText(/Trabajando · desde 0?8:15/)).toBeVisible()
  await expect(page.getByTestId('quick-timer')).toContainText('01:4')
  expect(await sessions(page)).toEqual([[at(8, 15).getTime(), undefined]])

  // Already in: the same button corrects that punch in.
  await page.getByRole('button', { name: 'Corregir hora de entrada' }).click()
  const fix = page.getByRole('dialog', { name: 'Corregir hora de entrada' })
  await expect(fix.getByLabel('Hora de entrada')).toHaveValue('08:15')
  await fix.getByLabel('Hora de entrada').fill('07:30')
  await fix.getByRole('button', { name: /Poner las 0?7:30/ }).click()
  await expect(page.getByText(/Trabajando · desde 0?7:30/)).toBeVisible()
  expect(await sessions(page)).toEqual([[at(7, 30).getTime(), undefined]])
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByText(/Trabajando · desde 0?8:15/)).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(late(page)).toBeVisible()
  expect(await sessions(page)).toEqual([])
})

test('the same minutes are never counted on two jobs', async ({ page }) => {
  await page.clock.install({ time: at(9) })
  await completeSetup(page, { tech: 'Ana' })
  await newJob(page, '100601')
  await newJob(page, '100602')
  await control(page)
  const order = page.getByRole('link', { name: /WO-1006/ })
  const first = (await order.innerText()).match(/WO-\d{6}/)![0]
  await page.getByRole('button', { name: 'Entrada: Ana' }).click()
  await expect(page.getByRole('button', { name: 'Salida: Ana' })).toBeVisible()
  await page.clock.setSystemTime(at(11))
  await page.getByRole('button', { name: 'Trabajo siguiente' }).click()
  await expect(order).not.toContainText(first)

  // Still on the other job since 9:00.
  await late(page).click()
  const time = dialog(page).getByLabel('Hora de entrada')
  await time.fill('08:30')
  await expect(dialog(page).getByRole('alert')).toContainText(new RegExp(`A las 0?9:0.*entraste a ${first}`))
  await time.fill('10:15')
  await expect(dialog(page)).toContainText(new RegExp(`A las 10:15.*termina tu tiempo en ${first}`))
  await dialog(page).getByRole('button', { name: /Entrar desde las 10:15/ }).click()
  await expect(page.getByText(/Trabajando · desde 10:15/)).toBeVisible()
  const now = await sessions(page)
  expect(now.map((s) => s[1])).toEqual([at(10, 15).getTime(), undefined])
  expect(now[1]![0]).toBe(at(10, 15).getTime())

  // The one before ended at 10:15: the punch in can't go back over it.
  await page.getByRole('button', { name: 'Corregir hora de entrada' }).click()
  const fix = page.getByRole('dialog', { name: 'Corregir hora de entrada' })
  await fix.getByLabel('Hora de entrada').fill('09:45')
  await expect(fix.getByRole('alert')).toContainText(`Ya tienes tiempo en ${first} hasta las 10:15`)
  await expect(fix.getByRole('button', { name: 'Entrada' })).toBeDisabled()
})
