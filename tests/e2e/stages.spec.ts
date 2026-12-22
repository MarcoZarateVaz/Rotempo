import { expect, test } from '@playwright/test'
import { completeSetup, openSection } from './helpers.ts'

test('skips a stage, cancels the finish or skip, and deletes a stage tapped by mistake', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  const job = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  const stage = (n: number) => job.getByRole('list').getByRole('listitem').nth(n)
  const dlg = page.getByRole('dialog')
  await expect(job.getByText(/0 de 8 terminadas/)).toBeVisible()
  await job.getByRole('button', { name: /^Ver las 8 etapas/ }).click()

  // Skip the first stage: it counts as complete and the job moves on to stage 2.
  await stage(0).getByRole('button', { name: /^Más opciones de la etapa/ }).click()
  await dlg.getByRole('button', { name: /^Saltar etapa/ }).click()
  await expect(stage(0).getByText('Saltada', { exact: true })).toBeVisible()
  await expect(job.getByText(/Etapa 2 de 8/)).toBeVisible()
  await expect(job.getByText(/1 de 8 terminadas/)).toBeVisible()

  // Cancel the skip: the stage is open again.
  await stage(0).getByRole('button', { name: /^Más opciones de la etapa/ }).click()
  await dlg.getByRole('button', { name: /^Cancelar salto/ }).click()
  await expect(job.getByText(/Etapa 1 de 8/)).toBeVisible()

  // Finish a stage, then cancel the finish.
  await stage(1).getByRole('button', { name: /^Terminar etapa/ }).click()
  await expect(job.getByText(/1 de 8 terminadas/)).toBeVisible()
  await stage(1).getByRole('button', { name: /^Más opciones de la etapa/ }).click()
  await dlg.getByRole('button', { name: /^Cancelar terminado/ }).click()
  await expect(job.getByText(/0 de 8 terminadas/)).toBeVisible()

  // Delete a stage (after confirming): the job has one stage less; undo brings it back.
  await stage(7).getByRole('button', { name: /^Más opciones de la etapa/ }).click()
  await dlg.getByRole('button', { name: 'Borrar etapa' }).click()
  await dlg.getByRole('button', { name: 'Borrar' }).click()
  await expect(job.getByText(/0 de 7 terminadas/)).toBeVisible()
  await page.getByRole('button', { name: /Deshacer/ }).click()
  await expect(job.getByText(/0 de 8 terminadas/)).toBeVisible()
})

test('the job page in admin has the same punch actions as the board', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  await page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' }).getByRole('link').first().click()
  const stages = page.locator('section', { has: page.getByRole('heading', { name: 'Etapas' }) })
  await openSection(page, 'Etapas')
  const dlg = page.getByRole('dialog')

  await stages.getByRole('button', { name: /^Entrada: / }).first().click()
  // By name: after the shift the overtime question opens on top of it.
  const enter = page.getByRole('dialog', { name: 'Marcar entrada' })
  await enter.getByText('Técnico Demo A').click()
  await enter.getByRole('button', { name: 'Entrada' }).click()
  await expect(enter).toBeHidden()
  await expect(page.locator('.chip-ok', { hasText: 'Técnico Demo A' }).first()).toBeVisible()

  // Finish the stage: Técnico Demo A is offered the next one.
  await stages.getByRole('button', { name: /^Terminar etapa/ }).first().click()
  await expect(dlg.getByText(/Etapa terminada/)).toBeVisible()
  await dlg.getByRole('button', { name: 'Cancelar' }).click()

  // On hold and back, then finish the job.
  await page.getByRole('button', { name: 'En espera' }).click()
  await dlg.getByRole('button', { name: 'Falta de partes' }).click()
  await expect(page.getByText('En espera: Falta de partes')).toBeVisible()
  await page.getByRole('button', { name: 'Quitar espera' }).click()
  await expect(page.getByText('En espera: Falta de partes')).toBeHidden()
  await page.getByRole('button', { name: 'Terminar trabajo' }).click()
  await dlg.getByRole('button', { name: 'Terminar trabajo' }).click()
  await expect(page.getByText('Terminado', { exact: true }).first()).toBeVisible()
  // Shipping and reopening are the only status changes made by hand.
  await page.getByRole('button', { name: 'Marcar como entregado a almacén' }).click()
  await expect(page.getByText('Entregado a almacén', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Reabrir trabajo' }).click()
  await expect(page.getByRole('button', { name: 'Terminar trabajo' })).toBeVisible()
})

test('settings opens five sample PDFs to try Share without touching the data', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/settings')
  await page.getByRole('link', { name: 'Ver 5 ejemplos' }).click()
  await expect(page.getByRole('heading', { name: 'PDF de ejemplo' })).toBeVisible()
  const cards = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-' })
  await expect(cards).toHaveCount(5)

  await page.evaluate(() => {
    const w = window as unknown as { shared?: string[] }
    w.shared = []
    Object.assign(navigator, {
      canShare: () => true,
      share: async (d: { files: File[] }) => { w.shared!.push(...d.files.map((f) => `${f.name}|${f.type}|${f.size}`)) },
    })
  })
  await cards.first().getByRole('button', { name: /^Compartir/ }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toHaveLength(1)
  const [file] = await page.evaluate(() => (window as unknown as { shared: string[] }).shared)
  expect(file).toMatch(/ORD-DEMO-\d+-en\.pdf\|application\/pdf\|\d{4,}/)

  // The user's own data is untouched: still no jobs on the board.
  await page.goto('./#/work')
  await expect(page.getByText('No hay trabajos abiertos', { exact: false })).toBeVisible()
})

test('adds overtime by hand on a stage: who, day and hours', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  const job = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  const stage = job.getByRole('list').getByRole('listitem').first()
  const dlg = page.getByRole('dialog')
  // Punching in has no overtime checkbox any more.
  await stage.getByRole('button', { name: /^Entrada: / }).click()
  await expect(dlg.getByRole('checkbox', { name: /Tiempo extra/ })).toHaveCount(0)
  await dlg.getByRole('button', { name: 'Cancelar' }).click()

  await stage.getByRole('button', { name: /^Más opciones de la etapa/ }).click()
  await dlg.getByRole('button', { name: 'Agregar tiempo extra' }).click()
  await expect(dlg.getByRole('heading', { name: /^Tiempo extra · / })).toBeVisible()
  await dlg.getByText('Técnico Demo A').click()
  await dlg.getByLabel('Horas extra').fill('2')
  await dlg.getByRole('button', { name: 'Guardar tiempo extra' }).click()
  await expect(dlg).toBeHidden()
  await expect(stage.getByText(/1 tiempo · 2 h/)).toBeVisible()

  // The job page lists it as a manual overtime session.
  await job.getByRole('link').first().click()
  await openSection(page, /^Sesiones/)
  await expect(page.locator('.chip-warn', { hasText: 'Extra' }).first()).toBeVisible()
})

test('punches out, corrects and deletes a stage time right from the board', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  const job = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  const stage = job.getByRole('list').getByRole('listitem').first()
  const dlg = page.getByRole('dialog').last()

  await stage.getByRole('button', { name: /^Entrada: / }).click()
  await dlg.getByText('Técnico Demo A').click()
  await dlg.getByRole('button', { name: 'Entrada' }).click()
  await expect(stage.getByRole('button', { name: /^Salida: / })).toBeVisible()
  // With someone on the stage the ⋯ menu still fits on screen (it used to be pushed off on phones).
  await expect(stage.getByRole('button', { name: /^Más opciones de la etapa/ })).toBeInViewport()

  // Open the stage's times from its "1 tiempo" line and punch out from there.
  await stage.getByRole('button', { name: /^Ver y corregir tiempos: / }).click()
  await expect(dlg.getByText('trabajando')).toBeVisible()
  await dlg.getByRole('button', { name: 'Salida: Técnico Demo A' }).click()
  await page.getByRole('dialog').last().getByRole('button', { name: 'Salida' }).click()
  await expect(page.getByRole('dialog').last().getByText('trabajando')).toBeHidden()

  // Correct it: start and end.
  const times = page.getByRole('dialog', { name: /^Tiempos: / })
  const edit = page.getByRole('dialog', { name: 'Corregir sesión' })
  // The list re-renders when the punch out is saved; a click landing in that moment is lost.
  await expect(async () => {
    await times.getByRole('button', { name: /^Editar: Técnico Demo A/ }).click()
    await expect(edit).toBeVisible({ timeout: 1000 })
  }).toPass()
  await edit.getByLabel('Inicio (fecha y hora)').fill('2026-01-05T08:00')
  await edit.getByLabel('Fin (fecha y hora)').fill('2026-01-05T10:00')
  await edit.getByRole('button', { name: 'Guardar' }).click()
  await expect(edit).toBeHidden()
  await expect(times.getByText(/1 tiempo · 2 h/)).toBeVisible()

  // Delete it (started by mistake): the stage has no times left.
  await times.getByRole('button', { name: /^Borrar: Técnico Demo A/ }).click()
  await page.getByRole('dialog', { name: 'Borrar sesión' }).getByRole('button', { name: 'Borrar' }).click()
  await expect(times.getByText('Esta etapa todavía no tiene tiempos.')).toBeVisible()
  await times.getByRole('button', { name: 'Cerrar' }).click()
  await expect(stage.getByRole('button', { name: /^Ver y corregir tiempos: / })).toHaveCount(0)
})

test('the board is compact: only the current stages, with a button to see them all', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  const job = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  const stages = job.getByRole('list').getByRole('listitem')
  // Nothing started yet: the current stage and the next one.
  await expect(stages).toHaveCount(2)
  await expect(stages.first()).toContainText('Desarmado')
  await job.getByRole('button', { name: 'Ver las 8 etapas (6 ocultas)' }).click()
  await expect(stages).toHaveCount(8)
  await job.getByRole('button', { name: 'Ver solo las etapas en curso' }).click()
  await expect(stages).toHaveCount(2)

  // Finishing the current stage moves the window on; the finished one is hidden.
  await stages.first().getByRole('button', { name: /^Terminar etapa/ }).click()
  await expect(stages.first()).toContainText('Pulido')
  await expect(job.getByText(/1 de 8 terminadas/)).toBeVisible()
})

test('stages, sessions and change history open and close, and the choice is remembered', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  await page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' }).getByRole('link').first().click()
  const section = (name: string | RegExp) => page.locator('details', { has: page.getByRole('heading', { name }) })
  const stages = section('Etapas')
  const sessions = section(/^Sesiones/)
  // Closed at first, with a short summary in the header.
  for (const d of [stages, sessions, section('Historial de cambios')]) await expect(d).toHaveJSProperty('open', false)
  await expect(stages.locator('summary')).toContainText(/de 8 terminadas/)
  await expect(stages.getByRole('button', { name: /^Entrada: / }).first()).toBeHidden()
  // "Agregar sesión" works from the closed header and does not open the section.
  await sessions.getByRole('button', { name: 'Agregar sesión' }).click()
  await expect(page.getByRole('dialog', { name: 'Agregar sesión' })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  await expect(sessions).toHaveJSProperty('open', false)
  // Open stages: it stays open on the next visit.
  await stages.locator('summary').click()
  await expect(stages.getByRole('button', { name: /^Entrada: / }).first()).toBeVisible()
  // The browser saves the choice on its "toggle" event, which can come a moment after the click.
  await expect.poll(() => page.evaluate(() => localStorage.getItem('rotempo.open.job.stages'))).toBe('1')
  await page.goto('./#/work')
  await page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' }).getByRole('link').first().click()
  await expect(section('Etapas')).toHaveJSProperty('open', true)
  await expect(section(/^Sesiones/)).toHaveJSProperty('open', false)
  // Close it again, and open the change history: it lists the job's changes.
  await section('Etapas').locator('summary').click()
  await expect(section('Etapas')).toHaveJSProperty('open', false)
  await expect(section('Etapas').getByRole('button', { name: /^Entrada: / }).first()).toBeHidden()
  await section('Historial de cambios').locator('summary').click()
  await expect(section('Historial de cambios').getByRole('listitem').first()).toBeVisible()
})

test('the closed Sessions header counts work sessions and waits apart, as the list shows them', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-102/ }).click()
  const sessions = page.locator('details', { has: page.getByRole('heading', { name: /^Sesiones/ }) })
  const summary = sessions.locator('summary > span.text-muted')
  await expect(summary).toHaveText(/esperas?$/)
  const text = (await summary.textContent())!
  await sessions.locator('summary').click()
  const work = await sessions.locator('li > span.chip-ok:first-child').count()
  const waits = await sessions.locator('li > span.chip-warn:first-child').count()
  expect(waits).toBeGreaterThan(0)
  expect(text).toBe(`${work} ${work === 1 ? 'sesión' : 'sesiones'} · ${waits} ${waits === 1 ? 'espera' : 'esperas'}`)
})
