import { expect, test } from '@playwright/test'
import { completeSetup, openPdf, openSection } from './helpers.ts'

const pdfText = async (page: import('@playwright/test').Page, save?: string) => {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Descargar PDF/ }).first().click()
  const file = await download
  if (save) await file.saveAs(save)
  const { readFile } = await import('node:fs/promises')
  return (await readFile((await file.path())!)).toString('latin1')
}

test('torque section opens and closes, and the grease answer is in the PDF only when answered', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('100144')
  await page.getByLabel('Modelo', { exact: true }).fill('G-10')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('main h1')).toBeVisible()

  // Torque starts closed, like Etapas and Sesiones, with a short summary.
  const torque = page.locator('details', { has: page.getByRole('heading', { name: 'Torque', exact: true }) })
  await expect(torque).toHaveJSProperty('open', false)
  await expect(torque.getByText('Sin mediciones')).toBeVisible()
  await expect(torque.getByRole('button', { name: /Medir spindles/ })).toBeHidden()
  await openSection(page, /^Torque$/)
  await expect(torque.getByRole('button', { name: /Medir spindles/ })).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('rotempo.open.job.torque'))).toBe('1')
  await torque.locator('summary').click()
  await expect(torque).toHaveJSProperty('open', false)

  // Grease: not answered → not in the PDF.
  const grease = page.locator('section', { has: page.getByRole('heading', { name: 'Grasa' }) })
  await openSection(page, 'Grasa')
  await expect(grease.getByText('Sin contestar').first()).toBeVisible()
  await openPdf(page)
  await page.getByRole('link', { name: /^Más opciones del PDF/ }).click()
  await page.getByLabel('Idioma del reporte').selectOption('es')
  expect(await pdfText(page)).not.toContain('grasa')
  await page.goBack()

  // Yes → "Sí, se llenaron de grasa".
  await grease.getByRole('button', { name: 'Sí, llenos de grasa' }).click()
  await expect(grease.getByRole('button', { name: 'Sí, llenos de grasa' })).toHaveAttribute('aria-pressed', 'true')
  await openPdf(page)
  await page.getByRole('link', { name: /^Más opciones del PDF/ }).click()
  await page.getByLabel('Idioma del reporte').selectOption('es')
  expect(await pdfText(page)).toContain('S\xed, se llenaron de grasa')
  await page.goBack()

  // No → "No, se entregaron vacíos".
  await grease.getByRole('button', { name: 'No, entregados vacíos' }).click()
  await expect(grease.getByRole('button', { name: 'Sí, llenos de grasa' })).toHaveAttribute('aria-pressed', 'false')
  await openPdf(page)
  await page.getByRole('link', { name: /^Más opciones del PDF/ }).click()
  await page.getByLabel('Idioma del reporte').selectOption('es')
  const no = await pdfText(page, process.env.SAVE_PDF)
  expect(no).toContain('No, se entregaron vac\xedos')
  await page.goBack()

  // Clearing the answer takes it out again.
  await grease.getByRole('button', { name: 'Quitar respuesta' }).click()
  await expect(grease.getByText('Sin contestar').first()).toBeVisible()
})
