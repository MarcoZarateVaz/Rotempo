import { expect, test } from '@playwright/test'
import { completeSetup, openSection, pickJob, punchIn } from './helpers.ts'

test('adds staff on an empty board', async ({ page }) => {
  await completeSetup(page)
  await expect(page.getByText('Todavía no hay personal. Agrega a quienes van a marcar.').first()).toBeVisible()
  await page.getByLabel('Nombre').fill('Técnico Prueba 1')
  await page.getByRole('button', { name: 'Agregar persona' }).click()
  await expect(page.getByRole('button', { name: 'Entrada: Técnico Prueba 1' })).toBeVisible()
  await page.goto('./#/admin/people')
  await expect(page.getByRole('heading', { name: 'Personal' })).toBeVisible()
  await page.getByLabel('Nombre').first().fill('Jefe Prueba')
  await page.getByLabel('Puesto').first().selectOption({ label: 'Líder' })
  await page.getByRole('button', { name: 'Agregar persona' }).click()
  await expect(page.locator('input[value="Jefe Prueba"]')).toBeVisible()
})

test('punches people in and out per stage, puts a job on hold, finishes a stage, undoes and captures time by hand', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  await punchIn(page, 'Técnico Demo A')
  const job = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  await expect(job.getByText(/Etapa 1 de 8/)).toBeVisible()
  await expect(job.getByText('Técnico Demo A', { exact: true })).toBeVisible()

  // On hold: everyone on it is punched out.
  await job.getByRole('button', { name: 'En espera' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Falta de partes' }).click()
  await expect(job.getByText('En espera: Falta de partes')).toBeVisible()
  await expect(job.getByText('Nadie marcado')).toBeVisible()

  // Two technicians back on the job, punched into its first stage: the hold ends.
  await job.getByRole('button', { name: /^Entrada: / }).first().click()
  const dlg = page.getByRole('dialog')
  await dlg.getByText('Técnico Demo A').click()
  await dlg.getByText('Técnico Demo B').click()
  await dlg.getByRole('button', { name: 'Entrada' }).click()
  await expect(job.getByText('En espera: Falta de partes')).toBeHidden()
  await expect(job.getByText('Técnico Demo B', { exact: true })).toBeVisible()
  // No punch in / out for the whole job: only per stage.
  await expect(job.getByRole('button', { name: 'Entrada', exact: true })).toHaveCount(0)

  // A stage's Salida lists only the people on that stage (going out is how a stage is paused).
  const stage1 = job.getByRole('listitem').first()
  await stage1.getByRole('button', { name: /^Salida: / }).click()
  await dlg.getByText('Técnico Demo B').waitFor()
  await expect(dlg.getByText('Técnico Demo A')).toBeVisible()
  await dlg.getByRole('button', { name: 'Cancelar' }).click()

  // Finish the stage on its own: its people are offered the next stage, undo brings it back.
  await stage1.getByRole('button', { name: /^Terminar etapa/ }).click()
  await expect(dlg.getByText(/Etapa terminada/)).toBeVisible()
  await dlg.getByRole('button', { name: 'Entrada' }).click()
  await expect(job.getByText(/Etapa 2 de 8/)).toBeVisible()
  await expect(job.getByText(/1 de 8 terminadas/)).toBeVisible()
  await page.getByRole('button', { name: /Deshacer/ }).click()
  await page.getByRole('button', { name: /Deshacer/ }).click()
  await expect(job.getByText(/Etapa 1 de 8/)).toBeVisible()
  await expect(job.getByText(/0 de 8 terminadas/)).toBeVisible()

  // Punch out from the person list, at a forgotten earlier time.
  await page.getByRole('combobox', { name: 'Persona' }).selectOption({ label: 'Técnico Demo A' })
  await page.getByRole('button', { name: 'Salida: Técnico Demo A' }).click()
  await expect(dlg.getByLabel('Hora de salida')).toBeVisible()
  await dlg.getByRole('button', { name: 'Salida' }).click()
  await expect(page.getByRole('button', { name: 'Entrada: Técnico Demo A' })).toBeVisible()

  // Manual capture for a past day: 7:00–11:30 = 4.5 h inside the schedule.
  await page.getByRole('button', { name: 'Captura manual' }).click()
  await pickJob(dlg)
  await dlg.getByText('Técnico Demo C').click()
  await dlg.getByLabel('Inicio (fecha y hora)').fill('2026-01-05T07:00')
  await dlg.getByLabel('Fin (fecha y hora)').fill('2026-01-05T11:30')
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  await job.getByRole('link').first().click()
  await openSection(page, 'Horas')
  await expect(page.getByText('4 h 30 min trabajadas')).toBeVisible()
})

test('punches in at a forgotten time and creates a job with order and customer in personal mode', async ({ page }) => {
  await completeSetup(page)
  await page.getByLabel('Nombre').fill('Técnico Prueba 1')
  await page.getByRole('button', { name: 'Agregar persona' }).click()
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('100243')
  await page.getByLabel('Cliente', { exact: true }).fill('Cliente Prueba')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('main h1')).toHaveText('Cliente Prueba')
  await expect(page.getByRole('main').getByText('WO-100243', { exact: true })).toBeVisible()

  await page.goto('./#/work')
  await page.getByRole('button', { name: 'Entrada: Técnico Prueba 1' }).click()
  const dlg = page.getByRole('dialog')
  await pickJob(dlg, 'WO-100243')
  const d = new Date(Date.now() - 2 * 3_600_000)
  const p = (n: number) => String(n).padStart(2, '0')
  await dlg.getByLabel('Hora de entrada').fill(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`)
  await dlg.getByRole('button', { name: 'Entrada' }).click()
  // The board shows the back-dated start (12- or 24-hour clock, by locale; with the date when it was yesterday).
  await expect(page.getByText(new RegExp(`desde .*?\\d{1,2}:${p(d.getMinutes())}`)).first()).toBeVisible()
})

test('timesheet and averages show demo data', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/stats')
  await expect(page.getByRole('heading', { name: 'Por etapa (por pieza)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Por etapa y tamaño de equipo' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Técnico Demo A' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Jefe Demo' })).toHaveCount(0)
  await expect(page.getByRole('cell', { name: 'Pulido' }).first()).toBeVisible()
  await page.getByLabel('Tipo').selectOption({ label: 'Cabezal' })
  await expect(page.getByText(/Rango probable/)).toBeVisible()
  await page.goto('./#/admin/timesheet')
  await expect(page.getByRole('heading', { name: 'Hoja de horas' })).toBeVisible()
  // One person at a time (1.40): no "everyone" option and no job-waiting rows.
  await expect(page.getByLabel('Persona').locator('option', { hasText: 'Todo el personal' })).toHaveCount(0)
  await expect(page.getByText('Trabajo en espera')).toHaveCount(0)
  // This week only up to today (1.50); a past week, whole.
  const days = page.getByRole('list', { name: 'Días de la semana' }).getByRole('heading')
  await expect(days).toHaveCount(((new Date().getDay() + 6) % 7) + 1)
  await page.getByRole('button', { name: 'Semana anterior' }).click()
  await expect(days).toHaveCount(7)
})
