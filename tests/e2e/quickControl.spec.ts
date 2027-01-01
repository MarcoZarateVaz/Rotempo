import { expect, test, type Page } from '@playwright/test'
import { completeSetup, openJob, openSection, unlockIfNeeded } from './helpers.ts'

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

  // The mini control sits at the bottom of the technician's other screens; it and the list open the full one.
  const mini = page.getByTestId('mini-control')
  await expect(mini).toContainText('WO-100230')
  await page.goto('./#/admin/jobs')
  await expect(mini).toContainText('WO-100230')
  await page.goto('./#/work')
  await openJob(page, '100230').getByRole('link').click()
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
  await expect(openJob(page, '100230')).toContainText('En pausa')
  await page.goto('./#/admin/settings')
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

test('quick control opens on the job touched in the list, even while working on another', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana' })
  await newJob(page, '100233', 'Modelo Uno')
  await newJob(page, '100234', 'Modelo Dos')
  await openJob(page, '100233').getByRole('button', { name: /^Entrada: / }).click()
  // The one they are on goes first, says so and has no green button; Out is in the bar at the bottom.
  const rows = page.getByTestId('open-jobs').getByRole('listitem')
  await expect(rows.first()).toContainText('WO-100233')
  await expect(rows.first()).toContainText('Trabajando')
  await expect(rows.first().getByRole('button')).toHaveCount(0)
  await expect(page.getByTestId('mini-control').getByRole('button', { name: /^Salida/ })).toBeVisible()

  const order = page.getByRole('region', { name: 'Control rápido' }).getByRole('link', { name: /WO-1002/ })
  await openJob(page, '100234').getByRole('link').click()
  await expect(order).toContainText('WO-100234')
  await expect(page.getByText(/Ahora estás trabajando en/)).toBeVisible()
  await page.reload()
  await expect(order).toContainText('WO-100234')
  // The bar always goes to the one they are on.
  await page.getByRole('button', { name: 'Atrás' }).click()
  await page.getByRole('button', { name: /^Abrir control rápido: WO-100233/ }).click()
  await expect(order).toContainText('WO-100233')
  // Punching in on the other one from there moves the time to it.
  await page.getByRole('button', { name: 'Trabajo siguiente' }).click()
  await expect(order).toContainText('WO-100234')
  await page.getByRole('button', { name: 'Entrada: Ana' }).click()
  await expect(page.getByText(/Trabajando · desde/)).toBeVisible()
  await expect(order).toContainText('WO-100234')
  await page.getByRole('button', { name: 'Atrás' }).click()
  await expect(rows.first()).toContainText('WO-100234')
  await expect(openJob(page, '100233')).toContainText('En pausa')
  // A punch by mistake is undone right on the list.
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(rows.first()).toContainText('WO-100233')
})

test('the time shown is today on the job, the same in and out, without the lunch', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 17, 10, 30) }) // Thursday, shift 7:00 to 16:00, lunch at 12:00
  await completeSetup(page, { tech: 'Ana' })
  await newJob(page, '100235', 'Modelo Hora')
  await openJob(page, '100235').getByRole('button', { name: /^Entrada: / }).click()
  await expect(openJob(page, '100235')).toContainText('Trabajando')
  await page.waitForTimeout(500)
  await page.clock.setSystemTime(new Date(2026, 11, 17, 13, 20, 30))
  await page.reload()
  await unlockIfNeeded(page)
  await expect(openJob(page, '100235')).toContainText(/1\sh\s5\d\smin hoy/)
  await openJob(page, '100235').getByRole('link').click()
  const time = page.getByTestId('quick-timer')
  await expect(time).toHaveText(/^1\sh\s5\d\smin$/)
  const shown = await time.innerText()
  await page.getByRole('button', { name: 'Salida: Ana' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'En pausa' })).toBeVisible()
  await expect(time).toHaveText(shown)
})

test('nothing of the old card is lost: every stage done offers to finish, and ⋯ has the rest', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana' })
  await newJob(page, '100236', 'Modelo Menú')
  await openJob(page, '100236').getByRole('link').click()
  await page.getByRole('region', { name: 'Control rápido' }).getByRole('button', { name: 'Más opciones' }).click()
  const menu = page.getByRole('dialog')
  for (const name of ['Captura manual', 'Pasar a un compañero', 'Abrir el trabajo', 'Terminar trabajo']) await expect(menu.getByRole('button', { name, exact: true })).toBeVisible()
  await menu.getByRole('button', { name: 'Cerrar' }).click()
  const finish = page.getByRole('button', { name: 'Terminar trabajo', exact: true })
  for (let i = 0; i < 12 && !(await finish.isVisible()); i++) {
    await page.getByRole('button', { name: 'Terminar', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: /^Terminar/ }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.waitForTimeout(200)
  }
  await finish.click()
  await page.getByRole('dialog', { name: 'Terminar trabajo' }).getByRole('button', { name: 'Terminar trabajo' }).click()
  await expect(page.getByRole('dialog', { name: 'Trabajo terminado' })).toContainText('WO-100236')
})
