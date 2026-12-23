import { expect, test, type Page } from '@playwright/test'
import { completeSetup, openJob, openSection } from './helpers.ts'

const newJob = async (page: Page, order: string, model: string, customer?: string) => {
  await page.goto('./#/work')
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill(order)
  await page.getByLabel('Modelo', { exact: true }).fill(model)
  if (customer) await page.getByLabel('Cliente', { exact: true }).fill(customer)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(openJob(page, order)).toBeVisible()
}

test('quick control: punch in, finish and go on, "someone else did it", mini bar', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await newJob(page, '100230', 'Modelo Control')

  // The mini control sits at the bottom of the technician's other screens; it and the card open the full one.
  const mini = page.getByTestId('mini-control')
  await expect(mini).toHaveCount(0)
  await page.goto('./#/admin/jobs')
  await expect(mini).toContainText('WO-100230')
  await page.goto('./#/work')
  await page.getByTestId('my-job').getByRole('link', { name: /WO-100230/ }).click()
  await expect(page).toHaveURL(/#\/work\/control$/)
  await expect(page.getByTestId('mini-control')).toHaveCount(0)
  await expect(page.getByText('Etapa 1 de')).toBeVisible()
  // Stage names load a moment after the screen (shown as — until then).
  await expect(page.getByTestId('quick-stage')).not.toHaveText('—')
  const first = await page.getByTestId('quick-stage').innerText()

  // One big button: in.
  await page.getByRole('button', { name: 'Entrada: Ana Técnica' }).click()
  await expect(page.getByText(/Trabajando · desde/)).toBeVisible()

  // Finish asks once, then carries the time on to the next stage.
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: `¿Terminar ${first}?` })
  await expect(sheet).toContainText('tu tiempo sigue corriendo ahí')
  await sheet.getByRole('button', { name: 'Terminar y seguir' }).click()
  await expect(page.getByText('Etapa 2 de')).toBeVisible()
  await expect(page.getByText(/Trabajando · desde/)).toBeVisible()
  await expect(page.getByTestId('quick-stage')).not.toHaveText(first)
  await expect(page.getByTestId('quick-stage')).not.toHaveText('—')
  const second = await page.getByTestId('quick-stage').innerText()

  // Someone else did stage 2: done with no time here, and on to stage 3.
  await page.getByRole('button', { name: 'Lo hizo otro' }).click()
  const other = page.getByRole('dialog', { name: `¿${second} la hizo otra persona?` })
  await expect(other.getByRole('radio', { name: 'No sé' })).toHaveAttribute('aria-checked', 'true')
  await other.getByRole('button', { name: 'Sí, la hizo otro' }).click()
  await expect(page.getByText('Etapa 3 de')).toBeVisible()
  await expect(page.getByText(/Trabajando · desde/)).toBeVisible()

  // Out, then back: My time shows it paused, and so does the mini bar on another screen.
  await page.getByRole('button', { name: 'Salida: Ana Técnica' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'En pausa' })).toBeVisible()
  await page.getByRole('button', { name: 'Atrás' }).click()
  await expect(page.getByTestId('my-job')).toContainText('En pausa')
  await page.goto('./#/admin/timesheet')
  await expect(mini).toContainText('En pausa')
  // In from the mini bar, out again.
  await mini.getByRole('button', { name: 'Entrada · Control rápido' }).click()
  await expect(mini.getByRole('button', { name: 'Salida · Control rápido' })).toBeVisible()
  await mini.getByRole('button', { name: 'Salida · Control rápido' }).click()
  await expect(mini).toContainText('En pausa')

  // The job page says who did stage 2 and that it has no time.
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /Modelo Control/ }).first().click()
  await openSection(page, 'Etapas')
  await expect(page.getByText('La hizo otra persona · sin tiempo registrado')).toBeVisible()
})

test('quick control: ◀ ▶ changes between open jobs', async ({ page }) => {
  await completeSetup(page, { tech: 'Beto Técnico' })
  await newJob(page, '100231', 'Modelo Uno', 'Embotelladora del Norte de Baja California')
  await newJob(page, '100232', 'Modelo Dos')
  await page.goto('./#/work/control')
  const order = page.getByRole('link', { name: /WO-1002/ })
  const a = (await order.innerText()).match(/WO-\d{6}/)![0]
  await page.getByRole('button', { name: 'Trabajo siguiente' }).click()
  await expect(order).not.toContainText(a)
  await page.getByRole('button', { name: 'Trabajo anterior' }).click()
  await expect(order).toContainText(a)

  // The customer goes with the job on screen.
  const customer = page.getByTestId('quick-customer')
  if (!a.endsWith('231')) await page.getByRole('button', { name: 'Trabajo siguiente' }).click()
  await expect(order).toContainText('WO-100231')
  await expect(customer).toHaveText('Embotelladora del Norte de Baja California')
  await page.getByRole('button', { name: 'Trabajo siguiente' }).click()
  await expect(customer).toHaveText('Sin cliente')
})
