import { gunzipSync, gzipSync } from 'node:zlib'
import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { completeSetup, openSection } from './helpers.ts'

test('a job is shared as a file and added on another device as a new job', async ({ browser, page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()
  // A torque reading travels with the job.
  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Torque', exact: true }) })
  await openSection(page, /^Torque$/)
  await expect(panel).toBeVisible()
  await expect(page.locator('main h1')).not.toHaveText('Trabajos') // the list's title may still be leaving
  const title = (await page.getByTestId('job-pieces').textContent())!
  await panel.getByRole('button', { name: /Medir spindles/ }).click()
  await panel.getByLabel('SN', { exact: true }).fill('2717')
  await panel.getByLabel('Mean', { exact: true }).fill('0.39')
  await panel.getByRole('button', { name: 'Agregar fila' }).click()
  // So does the grease answer.
  const grease = page.locator('section', { has: page.getByRole('heading', { name: 'Grasa' }) })
  await openSection(page, 'Grasa')
  await grease.getByRole('button', { name: 'No, entregados vacíos' }).click()
  await expect(grease.getByRole('button', { name: 'No, entregados vacíos' })).toHaveAttribute('aria-pressed', 'true')
  // No share sheet on a desktop browser: the file is downloaded.
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Compartir trabajo' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('rotempo-trabajo-ORD-DEMO-100.rtjob')
  const path = test.info().outputPath('job.rtjob')
  await file.saveAs(path)

  // Another device: fresh, without the demo data.
  const other = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block' })
  const p2 = await other.newPage()
  await completeSetup(p2)
  await p2.goto('./#/admin/jobs')
  // A file that isn't a job is refused.
  await p2.getByLabel('Importar trabajo', { exact: true }).setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') })
  await expect(p2.getByText(/no es un trabajo de Rotempo/)).toBeVisible()
  await p2.getByLabel('Importar trabajo', { exact: true }).setInputFiles(path)
  const dlg = p2.getByRole('dialog', { name: 'Importar un trabajo compartido' })
  await expect(dlg.getByText(title, { exact: true })).toBeVisible()
  await expect(dlg.getByText(/1 medición de torque/)).toBeVisible()
  await dlg.getByRole('button', { name: 'Agregar trabajo' }).click()
  const done = p2.getByRole('dialog', { name: 'Trabajo agregado' })
  await done.getByRole('button', { name: 'Abrir el trabajo' }).click()
  await expect(p2.getByTestId('job-pieces')).toHaveText(title)
  await openSection(p2, /^Torque$/)
  await expect(p2.getByRole('table', { name: 'Máquina de prueba (Min, Mean, Max… en N·m)' })).toContainText('2717')
  await openSection(p2, 'Grasa')
  await expect(p2.locator('section', { has: p2.getByRole('heading', { name: 'Grasa' }) }).getByRole('button', { name: 'No, entregados vacíos' })).toHaveAttribute('aria-pressed', 'true')

  // The same file again is joined to that job, and nothing is repeated.
  await p2.goto('./#/admin/jobs')
  await p2.getByLabel('Importar trabajo', { exact: true }).setInputFiles(path)
  await expect(dlg.getByRole('radio', { name: /es el mismo trabajo/ })).toBeChecked()
  await dlg.getByRole('button', { name: 'Unir al trabajo' }).click()
  const joined = p2.getByRole('dialog', { name: 'Trabajo unido' })
  await expect(joined.getByText('Listo. Nuevas: 0 · Actualizadas: 0.')).toBeVisible()
  await joined.getByRole('button', { name: 'Cerrar' }).click()
  await expect(p2.getByRole('link', { name: /ORD-DEMO-100/ })).toHaveCount(1)
  await other.close()
})

/** The same .rtjob, from a technician who left the customer empty. */
const withoutCustomer = (file: Buffer) => {
  const p = JSON.parse(gunzipSync(file).toString()) as { job: { customerId?: string }; catalogs: { customers: unknown[] } }
  delete p.job.customerId
  p.catalogs.customers = []
  return gzipSync(JSON.stringify(p))
}

test('the lead imports several files at once: oldest first, each joined to its job, with a summary', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  const dir = 'tests/fixtures/envios/'
  // Out of order on purpose, plus one file that isn't a job.
  const files = readdirSync(dir).sort().reverse().map((f) => ({ name: f, mimeType: 'application/octet-stream', buffer: f.includes('ORD-5003') ? withoutCustomer(readFileSync(dir + f)) : readFileSync(dir + f) }))
  await page.getByLabel('Importar trabajo', { exact: true }).setInputFiles([...files, { name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') }])
  const dlg = page.getByRole('dialog', { name: 'Importar 9 archivos' })
  await expect(dlg.getByRole('listitem').first()).toContainText('Prueba Ana')
  await expect(dlg.getByText(/nota\.txt: no es un trabajo/)).toBeVisible()
  // Each file says whose job it is, or that it came without a customer (1.61.1), here and in the summary.
  const [one, two, none] = ['ORD-5001 · Cliente Prueba', 'ORD-5002 · Cliente Prueba', 'ORD-5003 · Sin cliente']
  const whose = [one, one, two, one, none, one, two, none]
  await expect(dlg.getByTestId('file-job')).toHaveText(whose)
  await dlg.getByRole('button', { name: 'Importar todos' }).click()
  const done = page.getByRole('dialog', { name: 'Archivos importados' })
  await expect(done.getByText('Entró como trabajo nuevo.')).toHaveCount(3)
  await expect(done.getByTestId('file-job')).toHaveText(whose)
  await expect(done.getByText(/^Listo\. Nuevas:/)).toHaveCount(5)
  await done.getByRole('button', { name: 'Cerrar' }).click()
  // Beto finished ORD-5001 but Ana did not: it stays open for the lead (1.42).
  await expect(done).toBeHidden()
  await expect(page.getByTestId('job-card')).toHaveCount(1)
  await page.getByRole('group', { name: 'Estado' }).getByRole('button', { name: 'Terminados' }).click()
  await expect(page.getByText(/^2 trabajos$/)).toBeVisible()
  await page.getByRole('group', { name: 'Estado' }).getByRole('button', { name: 'Todos' }).click()
  // Each card names who worked on it, small.
  await expect(page.getByTestId('job-card').filter({ hasText: 'ORD-5001' }).getByTestId('job-card-crew')).toHaveText('Participaron: Prueba Ana, Prueba Beto')
})
