import { expect, test } from '@playwright/test'
import * as XLSX from 'xlsx'
import { completeSetup, openSection } from './helpers.ts'

test('spindle readings are imported from an Excel file, and the template downloads', async ({ page }) => {
  test.setTimeout(60_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()
  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Mediciones de torque' }) })
  await openSection(page, 'Mediciones de torque')
  await panel.getByRole('button', { name: /Medir spindles/ }).click()
  // One typed row first: its SN is already in the table.
  await panel.getByLabel('SN', { exact: true }).fill('2717')
  await panel.getByLabel('Mean', { exact: true }).fill('0.39')
  await panel.getByRole('button', { name: 'Agregar fila' }).click()

  const template = page.waitForEvent('download')
  await panel.getByRole('button', { name: 'Plantilla de Excel' }).click()
  const tpl = await template
  expect(tpl.suggestedFilename()).toBe('rotempo-plantilla-spindles.xlsx')
  const tplBook = XLSX.read(await (await tpl.createReadStream()).toArray().then((c) => Buffer.concat(c)))
  expect(XLSX.utils.sheet_to_json<unknown[]>(tplBook.Sheets[tplBook.SheetNames[0]!]!, { header: 1 })[0]).toEqual(['SN', 'Min', 'Mean', 'Max', 'Oscil', 'Dev', 'OK', 'Nota'])

  const ws = XLSX.utils.aoa_to_sheet([
    ['SN', 'Min', 'Mean', 'Max', 'Oscil', 'Dev', 'OK', 'Nota'],
    ['2717', 0.2, 0.3, 0.4, 0.1, 0.02, '', ''],
    ['2718', 0.212, 0.265, 0.318, 0.106, 0.031, '', ''],
    ['2719', 0.204, 0.258, 0.309, 0.105, 0.028, 'NO', 'ruido en la prueba'],
    ['2720', '', '', '', '', '', '', ''],
  ])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Spindles')
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
  await panel.getByLabel('Importar desde Excel').setInputFiles({ name: 'medidas.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer })

  const dlg = page.getByRole('dialog', { name: 'Importar spindles desde Excel' })
  await expect(dlg.getByText('3 spindles con valores')).toBeVisible()
  await expect(dlg.getByText(/Se salta 1 fila/)).toBeVisible()
  // 2717 is already there: left out unless unticked.
  await expect(dlg.getByLabel(/No agregar 1 SN que ya está en la tabla \(2717\)/)).toBeChecked()
  await dlg.getByRole('button', { name: 'Agregar 2 filas' }).click()
  await expect(dlg).toBeHidden()

  const table = panel.getByRole('table', { name: 'Máquina de prueba (Min, Mean, Max… en N·m)' })
  await expect(table.getByRole('row')).toHaveCount(4)
  await expect(table.getByRole('row').nth(2)).toContainText('2718')
  await expect(table.getByRole('row').nth(2)).toContainText('0.265')
  await expect(table.getByRole('row').nth(3)).toContainText('ruido en la prueba')
  await expect(table.getByRole('row').nth(3).getByLabel('No correcto')).toBeVisible()
  // The form is ready for the spindle after the last one imported.
  await expect(panel.getByLabel('SN', { exact: true })).toHaveValue('2720')
})
