import { expect, test, type Browser, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

/** A technician's phone that finishes one job and saves its file. */
async function sentBy(browser: Browser, name: string, order: string) {
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  await completeSetup(page, { tech: name })
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill(order)
  await page.getByLabel('Modelo', { exact: true }).fill('VP-730')
  await page.getByRole('button', { name: 'Guardar' }).click()
  const card = page.getByRole('listitem').filter({ hasText: `WO-${order}` }).first()
  await card.getByRole('button', { name: /^Entrada: / }).first().click()
  await expect(page.getByRole('button', { name: `Salida: ${name}` })).toBeVisible()
  await card.getByRole('button', { name: 'Terminar trabajo' }).click()
  await page.getByRole('dialog', { name: 'Terminar trabajo' }).getByRole('button', { name: 'Solo terminé mi parte' }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('dialog', { name: 'Trabajo terminado' }).getByRole('button', { name: 'Enviar al líder' }).click()])
  const path = test.info().outputPath(`${name}-${order}.rtjob`)
  await file.saveAs(path)
  await ctx.close()
  return path
}
const people = (page: Page) => page.getByTestId('team-row')

test('two technicians called Juan: the lead is asked, and the team page shows each one', async ({ browser, page }) => {
  test.setTimeout(120_000)
  const files = [await sentBy(browser, 'Juan', '200101'), await sentBy(browser, 'Juan', '200102')]
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  await page.getByLabel('Importar trabajo').setInputFiles(files)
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
  await page.getByText('Más', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Enviar avance al equipo' })).toBeVisible()

  // A team for one of them, and the week of everyone.
  await page.goto('./#/admin/people')
  await page.getByLabel('Equipo: Juan P.').fill('Tarde')
  await page.getByLabel('Equipo: Juan P.').blur()
  await page.goto('./#/admin/timesheet')
  await page.getByRole('link', { name: 'Equipo', exact: true }).click()
  await expect(people(page)).toHaveCount(2)
  await expect(people(page).first()).toContainText('Último envío:')
  await page.getByRole('combobox', { name: 'Equipo' }).selectOption('Tarde')
  await expect(people(page)).toHaveCount(1)
  await people(page).getByRole('link', { name: 'Juan P.' }).click()
  await expect(page.getByRole('combobox', { name: 'Persona' }).locator('option:checked')).toHaveText('Juan P.')
})
