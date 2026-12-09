import { expect, test } from '@playwright/test'
import { completeSetup, punchIn } from './helpers.ts'

test('adds staff on an empty board', async ({ page }) => {
  await completeSetup(page)
  await expect(page.getByText('Todavía no hay personal. Agrega a quienes van a marcar.').first()).toBeVisible()
  await page.getByLabel('Nombre').fill('Técnico Prueba 1')
  await page.getByRole('button', { name: 'Agregar persona' }).click()
  await expect(page.getByRole('button', { name: 'Entrada: Técnico Prueba 1' })).toBeVisible()
  await page.goto('./#/admin/people')
  await expect(page.getByRole('heading', { name: 'Personal' })).toBeVisible()
  await page.getByLabel('Nombre').first().fill('Jefe Prueba')
  await page.getByLabel('Puesto').first().selectOption({ label: 'Jefe de área' })
  await page.getByRole('button', { name: 'Agregar persona' }).click()
  await expect(page.locator('input[value="Jefe Prueba"]')).toBeVisible()
})

test('punches people in by job and stage, puts a job on hold, moves stages, undoes and captures time by hand', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  await punchIn(page, 'Técnico Demo A')
  const job = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  await expect(job.getByText(/Etapa 1 de 8/)).toBeVisible()
  await expect(job.getByText('Técnico Demo A')).toBeVisible()

  // On hold: everyone on it is punched out.
  await job.getByRole('button', { name: 'En espera' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Falta de partes' }).click()
  await expect(job.getByText('En espera: Falta de partes')).toBeVisible()
  await expect(job.getByText('Nadie marcado')).toBeVisible()

  // Two technicians back on the job from the job card: the hold ends.
  await job.getByRole('button', { name: 'Entrada' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByText('Técnico Demo A').click()
  await dlg.getByText('Técnico Demo B').click()
  await dlg.getByRole('button', { name: 'Entrada' }).click()
  await expect(job.getByText('En espera: Falta de partes')).toBeHidden()
  await expect(job.getByText('Técnico Demo B')).toBeVisible()

  await job.getByRole('button', { name: /Siguiente etapa/ }).click()
  await expect(job.getByText(/Etapa 2 de 8/)).toBeVisible()
  await page.getByRole('button', { name: /Deshacer/ }).click()
  await expect(job.getByText(/Etapa 1 de 8/)).toBeVisible()
  await page.getByRole('button', { name: 'Salida: Técnico Demo A' }).click()
  await expect(page.getByRole('button', { name: 'Entrada: Técnico Demo A' })).toBeVisible()

  // Manual capture for a past day: 7:00–11:30 = 4.5 h inside the schedule.
  await page.getByRole('button', { name: 'Captura manual' }).click()
  await dlg.getByRole('combobox', { name: 'Trabajo' }).selectOption({ index: 1 })
  await dlg.getByText('Técnico Demo C').click()
  await dlg.getByLabel('Inicio (fecha y hora)').fill('2026-01-05T07:00')
  await dlg.getByLabel('Fin (fecha y hora)').fill('2026-01-05T11:30')
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  await job.getByRole('link').first().click()
  await expect(page.getByText('4.5 h trabajadas')).toBeVisible()
})

test('timesheet and averages show demo data', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/stats')
  await expect(page.getByRole('heading', { name: 'Por etapa (por pieza)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Por etapa y tamaño de equipo' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Técnico Demo A' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Jefe Demo' })).toHaveCount(0)
  await expect(page.getByRole('cell', { name: 'Limpieza' }).first()).toBeVisible()
  await page.getByLabel('Tipo').selectOption({ label: 'Cabezal' })
  await expect(page.getByText(/Rango probable/)).toBeVisible()
  await page.goto('./#/admin/timesheet')
  await expect(page.getByRole('heading', { name: 'Hoja de horas' })).toBeVisible()
})
