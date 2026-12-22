import { expect, test } from '@playwright/test'
import { completeSetup, openPdf } from './helpers.ts'

test('two jobs with the same work order print together in one PDF', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })
  for (const [type, model] of [['Spindle', 'DS-2'], ['Cabezal', 'H-40']]) {
    await page.goto('./#/admin/jobs/new')
    await page.getByLabel('Número de orden').fill('100188')
    await page.getByRole('combobox', { name: 'Tipo', exact: true }).selectOption({ label: type })
    await page.getByLabel('Modelo', { exact: true }).fill(model)
    await page.getByRole('textbox', { name: 'Cantidad', exact: true }).fill('13')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByTestId('job-pieces')).toHaveText(`${type} · ${model} ×13`)
  }
  // No "Add another model" any more: one job per model.
  await page.goto('./#/admin/jobs/new')
  await expect(page.getByRole('button', { name: 'Agregar otro modelo' })).toHaveCount(0)
  await page.goBack()

  await openPdf(page)
  const order = page.getByRole('group', { name: 'PDF de toda la orden (2 trabajos)' })
  await expect(order).toBeVisible()
  const download = page.waitForEvent('download')
  await order.getByRole('button', { name: 'Descargar PDF' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('rotempo-orden-WO-100188-en.pdf')
  if (process.env.SAVE_PDF) await file.saveAs(process.env.SAVE_PDF)

  // A job alone in its order has no such button.
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()
  await expect(page.getByRole('heading', { name: 'Torque', exact: true })).toBeVisible()
  await openPdf(page)
  await expect(page.getByRole('button', { name: 'Descargar PDF' })).toBeVisible()
  await expect(page.getByRole('group', { name: /PDF de toda la orden/ })).toHaveCount(0)
})
