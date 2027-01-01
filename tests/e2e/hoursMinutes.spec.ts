import { expect, test } from '@playwright/test'
import { completeSetup, openPdf, openSection } from './helpers.ts'

test('times show as hours and minutes, and the job PDF has no average comparison', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('100166')
  await page.getByLabel('Modelo', { exact: true }).fill('H-40')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('main h1')).toBeVisible()

  // A session added by duration: hours and minutes are typed in their own fields.
  const sessions = page.locator('details', { has: page.getByRole('heading', { name: 'Horas' }) })
  await openSection(page, 'Horas')
  await sessions.getByRole('button', { name: 'Agregar sesión' }).click()
  const dlg = page.getByRole('dialog', { name: 'Agregar sesión' })
  await dlg.locator('input[type=checkbox]').nth(0).check()
  await dlg.getByRole('radio', { name: /duraci/i }).check()
  await dlg.locator('input[type=date]').fill('2025-12-09')
  await dlg.getByLabel('Horas', { exact: true }).fill('1')
  await dlg.getByLabel('Minutos', { exact: true }).fill('56')
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  await expect(dlg).toBeHidden()
  await expect(sessions.getByText(/1\sh\s56\smin trabajadas/)).toBeVisible()

  await openPdf(page)
  await page.getByRole('link', { name: /^Más opciones del PDF/ }).click()
  await page.getByLabel('Idioma del reporte').selectOption('es')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Descargar PDF/ }).first().click()
  const file = await download
  if (process.env.SAVE_PDF) await file.saveAs(process.env.SAVE_PDF)
  const { readFile } = await import('node:fs/promises')
  const text = (await readFile((await file.path())!)).toString('latin1')
  expect(text).toContain('1 h 56 min')
  expect(text).not.toContain('CONTRA EL PROMEDIO')
  expect(text).not.toMatch(/\d\.\d+\sh\b/)
})
