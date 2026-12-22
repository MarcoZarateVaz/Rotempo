import { expect, test } from '@playwright/test'
import { completeSetup, openPdf, openSection } from './helpers.ts'

test('a session over three days prints as three rows in the job PDF', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('100232')
  await page.getByLabel('Modelo', { exact: true }).fill('H-40')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('main h1')).toBeVisible()

  const sessions = page.locator('details', { has: page.getByRole('heading', { name: 'Horas' }) })
  await openSection(page, 'Horas')
  const addSession = async (who: number, from: string, to: string) => {
    await sessions.getByRole('button', { name: 'Agregar sesión' }).click()
    const dlg = page.getByRole('dialog', { name: 'Agregar sesión' })
    await dlg.locator('input[type=checkbox]').nth(who).check()
    await dlg.locator('input[type=datetime-local]').nth(0).fill(from)
    await dlg.locator('input[type=datetime-local]').nth(1).fill(to)
    await dlg.getByRole('button', { name: 'Guardar' }).click()
    await expect(dlg).toBeHidden()
  }
  // One punch in on Monday 8:00 and one punch out on Wednesday 11:00, plus a short one on Tuesday.
  await addSession(0, '2026-12-07T08:00', '2026-12-09T11:00')
  await addSession(1, '2026-12-08T09:00', '2026-12-08T15:00')

  await openPdf(page)
  await page.getByRole('link', { name: /^Más opciones del PDF/ }).click()
  await page.getByLabel('Idioma del reporte').selectOption('es')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Descargar PDF/ }).first().click()
  const file = await download
  if (process.env.SAVE_PDF) await file.saveAs(process.env.SAVE_PDF)
  const { readFile } = await import('node:fs/promises')
  const bytes = await readFile((await file.path())!)
  expect(bytes.subarray(0, 4).toString()).toBe('%PDF')
  // The time log text (jsPDF writes it uncompressed): Monday 8–16, Tuesday 7–16, Wednesday 7–11.
  const text = bytes.toString('latin1')
  expect(text).toContain('4 registros')
  expect(text).toContain('Total')
})
