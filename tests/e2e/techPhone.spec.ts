import { expect, test } from '@playwright/test'
import { completeSetup, unlockIfNeeded } from './helpers.ts'

test("a technician's phone punches only its owner, in one tap per stage", async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await expect(page.getByText('Hola, Ana Técnica')).toBeVisible()
  // No list of people to pick from, and no link to manage them.
  await expect(page.getByRole('combobox', { name: 'Persona' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Administrar personal' })).toHaveCount(0)

  // The technician creates the job.
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill('OT-TEC-1')
  await page.getByLabel('Modelo', { exact: true }).fill('Modelo Técnico')
  await page.getByRole('button', { name: 'Guardar' }).click()
  const card = page.getByRole('listitem').filter({ hasText: 'OT-TEC-1' }).first()
  await expect(card).toBeVisible()

  // One tap: in, on the first stage. No dialog.
  await card.getByRole('button', { name: /^Entrada: / }).first().click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Trabajando').first()).toBeVisible()
  await expect(card.getByText('Ana Técnica', { exact: true })).toBeVisible()

  // One tap: out, from the top card.
  await page.getByRole('button', { name: 'Salida: Ana Técnica' }).click()
  await expect(page.getByText(/Fuera · Toca Entrada/)).toBeVisible()

  // The Jobs side shows only jobs, hours and settings.
  await page.getByRole('link', { name: 'Trabajos' }).first().click()
  await expect(page).toHaveURL(/#\/admin\/jobs$/)
  const nav = page.getByRole('navigation', { name: 'Administración' })
  await expect(nav.getByRole('link')).toHaveCount(3)
  await page.goto('./#/admin/health')
  await expect(page).toHaveURL(/#\/admin\/jobs$/)

  // Settings says who uses the phone, and switches it to area lead and back.
  await nav.getByRole('link', { name: 'Ajustes' }).click()
  await expect(page.getByText('Técnico: Ana Técnica')).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar técnico / líder' }).click()
  await page.getByRole('button', { name: /Soy líder de área/ }).click()
  await expect(page.getByText('Líder de área', { exact: true })).toBeVisible()
  await expect(nav.getByRole('link')).toHaveCount(6)
  await page.getByRole('button', { name: 'Cambiar técnico / líder' }).click()
  await page.getByRole('button', { name: /Soy técnico/ }).click()
  await page.getByLabel('Tu nombre').fill('Ana Técnica')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Técnico: Ana Técnica')).toBeVisible()
  await expect(nav.getByRole('link')).toHaveCount(3)
})

test("two technicians send the same order to the lead and it becomes one job", async ({ browser, page }) => {
  test.setTimeout(120_000)
  const ctx = () => browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block', acceptDownloads: true })
  /** One technician's phone: creates order OT-77, works on it, and sends it. Returns the file's path. */
  const techWork = async (p: typeof page, name: string) => {
    await completeSetup(p, { tech: name })
    await p.getByRole('link', { name: 'Nuevo trabajo' }).click()
    await p.getByLabel('Número de orden').fill('OT-77')
    await p.getByLabel('Modelo', { exact: true }).fill('Modelo Técnico')
    await p.getByRole('button', { name: 'Guardar' }).click()
    const card = p.getByRole('listitem').filter({ hasText: 'OT-77' }).first()
    await card.getByRole('button', { name: /^Entrada: / }).first().click()
    await p.getByRole('button', { name: `Salida: ${name}` }).click()
    await p.getByRole('link', { name: 'Trabajos' }).first().click()
    await p.getByRole('link', { name: /OT-77/ }).click()
    const download = p.waitForEvent('download')
    await p.getByRole('button', { name: 'Enviar al líder' }).click()
    const file = await download
    expect(file.suggestedFilename()).toBe(`rotempo-trabajo-OT-77-${name}.rtjob`)
    const path = test.info().outputPath(`${name}.rtjob`)
    await file.saveAs(path)
    return path
  }
  const ana = await techWork(page, 'Ana')
  const other = await ctx()
  const luis = await techWork(await other.newPage(), 'Luis')

  const leadCtx = await ctx()
  const lead = await leadCtx.newPage()
  await completeSetup(lead)
  await lead.goto('./#/admin/jobs')
  const dlg = lead.getByRole('dialog', { name: 'Importar un trabajo compartido' })
  await lead.getByLabel('Importar trabajo').setInputFiles(ana)
  await expect(dlg.getByRole('radio', { name: 'Agregar como trabajo nuevo' })).toBeChecked()
  await expect(dlg.getByText(/^Lo envía:/)).toContainText('Ana')
  await dlg.getByRole('button', { name: 'Agregar trabajo' }).click()
  await lead.getByRole('dialog', { name: 'Trabajo agregado' }).getByRole('button', { name: 'Cerrar' }).click()
  // Luis's file finds Ana's job by order and model.
  await lead.getByLabel('Importar trabajo').setInputFiles(luis)
  await expect(dlg.getByRole('radio', { name: /misma orden y modelo/ })).toBeChecked()
  await dlg.getByRole('button', { name: 'Unir al trabajo' }).click()
  const joined = lead.getByRole('dialog', { name: 'Trabajo unido' })
  await expect(joined.getByText(/^Listo. Nuevas: [1-9]/)).toBeVisible()
  await joined.getByRole('button', { name: 'Abrir el trabajo' }).click()
  // Both technicians' time is on the one job (in the stage's crew, maybe folded away).
  await expect(lead.getByText('Ana', { exact: true }).first()).toBeAttached()
  await expect(lead.getByText('Luis', { exact: true }).first()).toBeAttached()
  await lead.goto('./#/admin/jobs')
  await expect(lead.getByRole('link', { name: /OT-77/ })).toHaveCount(1)
  await other.close(); await leadCtx.close()
})

test("a technician's phone reminds which jobs have changes not sent to the lead", async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill('OT-PEND-1')
  await page.getByLabel('Modelo', { exact: true }).fill('Modelo P')
  await page.getByRole('button', { name: 'Guardar' }).click()
  const notice = page.getByTestId('unsent-notice')
  await expect(notice).toContainText('1 trabajo tiene cambios sin enviar al líder')
  await notice.getByRole('link', { name: /OT-PEND-1/ }).click()
  await expect(page.getByTestId('unsent-chip')).toBeVisible()
  // Sending it clears the reminder.
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enviar al líder' }).click()])
  await expect(page.getByTestId('unsent-chip')).toHaveCount(0)
  await page.goto('./#/work')
  await expect(notice).toHaveCount(0)
  // Working on it again makes it pending again.
  const card = page.getByRole('listitem').filter({ hasText: 'OT-PEND-1' }).first()
  await card.getByRole('button', { name: /^Entrada: / }).first().click()
  await expect(notice).toContainText('OT-PEND-1')
  await page.goto('./#/admin/jobs')
  await expect(page.getByTestId('job-card').filter({ hasText: 'OT-PEND-1' }).getByText('Sin enviar al líder')).toBeVisible()
})

test('a phone that had the app before asks once who uses it, right on the home screen', async ({ page }) => {
  await completeSetup(page, { demo: true })
  // As if it came from 1.39: set up, with data, but no role.
  await page.evaluate(async () => {
    const req = indexedDB.open('rotempo')
    await new Promise((r) => (req.onsuccess = r))
    const tx = req.result.transaction('settings', 'readwrite')
    const store = tx.objectStore('settings')
    const get = store.get('app')
    await new Promise((r) => (get.onsuccess = r))
    const s = { ...get.result }
    delete s.deviceRole
    delete s.ownerPersonId
    store.put(s)
    await new Promise((r) => (tx.oncomplete = r))
  })
  await page.reload()
  await unlockIfNeeded(page)
  const prompt = page.getByTestId('role-prompt')
  await expect(prompt).toContainText('¿Quién usa este teléfono?')
  await prompt.getByRole('button', { name: /Soy técnico/ }).click()
  await prompt.getByLabel('Tu nombre').fill('Técnico Demo A')
  await prompt.getByRole('button', { name: 'Guardar' }).click()
  await expect(prompt).toHaveCount(0)
  await page.goto('./#/work')
  await expect(page.getByText('Hola, Técnico Demo A')).toBeVisible()
})

test("the area lead's phone opens on Jobs, also after reopening the app", async ({ page }) => {
  await completeSetup(page)
  await page.goto('./')
  await unlockIfNeeded(page)
  await expect(page).toHaveURL(/#\/admin\/jobs$/)
  await expect(page.getByRole('heading', { name: 'Trabajos', exact: true })).toBeVisible()
})
