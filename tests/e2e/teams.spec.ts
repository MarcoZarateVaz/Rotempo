import { expect, test, type Browser } from '@playwright/test'
import { completeSetup, finishJob, openControl } from './helpers.ts'

/** A technician's phone that finishes one job and saves its file. */
async function sentBy(browser: Browser, name: string, order: string) {
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  await completeSetup(page, { tech: name })
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill(order)
  await page.getByLabel('Modelo', { exact: true }).fill('VP-730')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await openControl(page, order)
  await page.getByRole('button', { name: `Entrada: ${name}` }).click()
  await expect(page.getByRole('button', { name: `Salida: ${name}` })).toBeVisible()
  await finishJob(page, order, 'Solo terminé mi parte')
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('dialog', { name: 'Trabajo terminado' }).getByRole('button', { name: 'Enviar al líder' }).click()])
  const path = test.info().outputPath(`${name}-${order}.rtjob`)
  await file.saveAs(path)
  await ctx.close()
  return path
}

test('two technicians called Juan: the lead is asked, and each one keeps their own time', async ({ browser, page }) => {
  test.setTimeout(120_000)
  const files = [await sentBy(browser, 'Juan', '200101'), await sentBy(browser, 'Juan', '200102')]
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  await page.getByLabel('Importar trabajo', { exact: true }).setInputFiles(files)
  const dlg = page.getByRole('dialog', { name: 'Importar 2 archivos' })
  const all = dlg.getByRole('button', { name: 'Importar todos' })
  await expect(dlg.getByTestId('who-is-who')).toContainText('¿Es el mismo Juan?')
  await expect(all).toBeDisabled()
  await dlg.getByRole('radio', { name: 'No, es otra persona' }).check()
  await expect(dlg.getByLabel('Nombre para distinguirlo')).toHaveValue('Juan 2')
  await dlg.getByLabel('Nombre para distinguirlo').fill('Juan P.')
  await all.click()
  const done = page.getByRole('dialog', { name: 'Archivos importados' })
  // Finished with stages left to do: the job stays open here, and it says who finished.
  await expect(done.getByText(/Juan terminó su parte. El trabajo sigue abierto/).first()).toBeVisible()
  await done.getByRole('button', { name: 'Cerrar' }).click()
  await page.getByTestId('job-card').filter({ hasText: 'WO-200101' }).click()
  await expect(page.getByTestId('parts-done')).toHaveText('Ya terminaron su parte: Juan')
  await expect(page.getByRole('button', { name: 'Enviar avance al equipo' })).toBeVisible()
})
