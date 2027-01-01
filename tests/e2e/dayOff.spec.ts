import { expect, test } from '@playwright/test'
import { completeSetup, openControl, openJob, unlockIfNeeded } from './helpers.ts'

const SHOTS = process.env.SHOTS_DIR

test('a technician adds their PTO: it asks why, warns about time already punched, and that day stops counting', async ({ page }, info) => {
  const shot = async (name: string) => { if (SHOTS && info.project.name === 'phone') { await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/${name}.png` }) } }
  await page.clock.install({ time: new Date(2026, 11, 17, 10) }) // Thursday
  await completeSetup(page, { tech: 'Ana' })
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill('100820')
  await page.getByLabel('Modelo', { exact: true }).fill('PK 870')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(openJob(page, '100820')).toBeVisible()
  await openControl(page, '100820')
  await page.getByRole('button', { name: 'Entrada: Ana' }).click()
  await expect(page.getByRole('button', { name: 'Salida: Ana' })).toBeVisible()
  await page.clock.setSystemTime(new Date(2026, 11, 17, 12))
  await page.clock.runFor(61_000)
  await unlockIfNeeded(page)
  await expect(page.getByTestId('quick-timer')).toHaveText(/^2\sh/)

  await page.goto('./#/admin/settings/schedule')
  const toast = page.getByRole('button', { name: 'Cerrar', exact: true })
  if (await toast.isVisible()) await toast.click()
  await page.getByRole('heading', { name: 'Días festivos, PTO y cierres' }).click()
  const date = page.getByLabel('Fecha', { exact: true })
  const why = page.getByRole('dialog', { name: '¿Por qué es día libre?' })
  const add = async (day: string) => { await date.fill(day); await page.getByRole('button', { name: 'Agregar día' }).click() }
  // A coming day has nothing to warn about.
  await add('2026-12-22')
  await why.getByRole('button', { name: 'PTO' }).click()
  await expect(why.getByRole('alert')).toHaveCount(0)
  await shot('1-motivo')
  await why.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: /^Cambiar motivo: .*22 (de )?dic (de )?2026 · PTO$/ })).toBeVisible()
  // Today has two hours: cancelled, nothing changes.
  await add('2026-12-17')
  await expect(why.getByRole('alert')).toContainText('2 h')
  await shot('2-aviso')
  await why.getByRole('button', { name: 'Cancelar' }).click()
  const today = page.getByRole('button', { name: /^Cambiar motivo: .*17 (de )?dic (de )?2026/ })
  await expect(today).toHaveCount(0)
  await page.getByRole('button', { name: 'Agregar día' }).click()
  await why.getByLabel('Motivo').fill('Permiso')
  await why.getByLabel('Motivo').press('Enter')
  await expect(today).toHaveText(/Permiso$/)
  await today.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await shot('3-lista')
  await openControl(page, '100820')
  await expect(page.getByTestId('quick-timer')).toHaveText(/^0/)
})
