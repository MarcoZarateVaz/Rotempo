import { expect, test } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { completeSetup, unlockIfNeeded } from './helpers.ts'

test("a technician's phone punches only its owner, in one tap per stage", async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await expect(page.getByText('Hola, Ana Técnica')).toBeVisible()
  // No list of people to pick from, and no link to manage them.
  await expect(page.getByRole('combobox', { name: 'Persona' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Administrar personal' })).toHaveCount(0)

  // The technician creates the job.
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill('100210')
  await page.getByLabel('Modelo', { exact: true }).fill('Modelo Técnico')
  await page.getByRole('button', { name: 'Guardar' }).click()
  const card = page.getByRole('listitem').filter({ hasText: 'WO-100210' }).first()
  await expect(card).toBeVisible()

  // One tap: in, on the first stage. No dialog.
  await card.getByRole('button', { name: /^Entrada: / }).first().click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Trabajando').first()).toBeVisible()
  await expect(card.getByText('Ana Técnica', { exact: true })).toBeVisible()

  // One tap: out, from the top card.
  await page.getByRole('button', { name: 'Salida: Ana Técnica' }).click()
  await expect(page.getByText(/Fuera · Toca Entrada/)).toBeVisible()

  // The menu has their time, jobs, hours and settings, and nothing of the shop.
  await page.getByRole('link', { name: 'Trabajos' }).first().click()
  await expect(page).toHaveURL(/#\/admin\/jobs$/)
  const nav = page.getByRole('navigation', { name: 'Menú' })
  await expect(nav.getByRole('link')).toHaveText(['Mi tiempo', 'Trabajos', 'Horas', 'Ajustes'])
  await page.goto('./#/admin/health')
  await expect(page).toHaveURL(/#\/admin\/jobs$/)

  // Settings says who uses the phone, and switches it to area lead and back.
  await nav.getByRole('link', { name: 'Ajustes' }).click()
  await expect(page.getByText('Técnico: Ana Técnica')).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar técnico / líder' }).click()
  await page.getByRole('button', { name: /Soy líder de área/ }).click()
  await expect(page.getByText('Líder de área', { exact: true })).toBeVisible()
  await expect(nav.getByRole('link')).toHaveText(['Trabajos', 'Horas', 'Taller', 'Más'])
  await page.getByRole('button', { name: 'Cambiar técnico / líder' }).click()
  await page.getByRole('button', { name: /Soy técnico/ }).click()
  await page.getByLabel('Tu nombre').fill('Ana Técnica')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Técnico: Ana Técnica')).toBeVisible()
  await expect(nav.getByRole('link')).toHaveText(['Mi tiempo', 'Trabajos', 'Horas', 'Ajustes'])
})

test("two technicians send the same order to the lead and it becomes one job", async ({ browser, page }) => {
  test.setTimeout(120_000)
  const ctx = () => browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block', acceptDownloads: true })
  /** One technician's phone: creates order WO-100221, works on it, and sends it. Returns the file's path. */
  const techWork = async (p: typeof page, name: string) => {
    await completeSetup(p, { tech: name })
    await p.getByRole('link', { name: 'Nuevo trabajo' }).click()
    await p.getByLabel('Número de orden').fill('100221')
    await p.getByLabel('Modelo', { exact: true }).fill('Modelo Técnico')
    await p.getByRole('button', { name: 'Guardar' }).click()
    const card = p.getByRole('listitem').filter({ hasText: 'WO-100221' }).first()
    await card.getByRole('button', { name: /^Entrada: / }).first().click()
    await p.getByRole('button', { name: `Salida: ${name}` }).click()
    await p.getByRole('link', { name: 'Trabajos' }).first().click()
    await p.getByRole('link', { name: /WO-100221/ }).click()
    const download = p.waitForEvent('download')
    await p.getByRole('button', { name: 'Enviar al líder' }).click()
    const file = await download
    expect(file.suggestedFilename()).toBe(`rotempo-trabajo-WO-100221-${name}.rtjob`)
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
  await expect(lead.getByRole('link', { name: /WO-100221/ })).toHaveCount(1)
  await other.close(); await leadCtx.close()
})

test("a technician's phone reminds which jobs are finished and not sent to the lead", async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  const create = async (order: string) => {
    await page.goto('./#/work')
    await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
    await page.getByLabel('Número de orden').fill(order)
    await page.getByLabel('Modelo', { exact: true }).fill('Modelo P')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('listitem').filter({ hasText: `WO-${order}` }).first()).toBeVisible()
  }
  const finish = async (order: string) => {
    await page.goto('./#/work')
    await page.getByRole('listitem').filter({ hasText: `WO-${order}` }).first().getByRole('button', { name: 'Terminar trabajo' }).click()
    await page.getByRole('dialog', { name: 'Terminar trabajo' }).getByRole('button', { name: 'Terminé todo el trabajo' }).click()
  }
  const done = page.getByRole('dialog', { name: 'Trabajo terminado' })
  const card = (order: string) => page.getByTestId('job-card').filter({ hasText: `WO-${order}` })
  await create('100199')
  // Going on: nothing to remind.
  await expect(page.getByTestId('to-send')).toHaveCount(0)
  await page.goto('./#/admin/jobs')
  await expect(card('100199')).toBeVisible()
  await expect(page.getByText('Falta enviar al líder')).toHaveCount(0)
  // Finished and left for later: it stays with the open ones, tagged.
  await finish('100199')
  await expect(done).toContainText('WO-100199')
  await done.getByRole('button', { name: 'Después' }).click()
  await expect(page.getByTestId('to-send')).toContainText('WO-100199')
  await page.goto('./#/admin/jobs')
  await expect(card('100199').getByText('Falta enviar al líder')).toBeVisible()
  await card('100199').click()
  await expect(page.getByTestId('unsent-chip')).toBeVisible()
  // A second one: both go in one file.
  await create('100198')
  await finish('100198')
  await done.getByRole('button', { name: 'Después' }).click()
  await expect(page.getByTestId('to-send')).toHaveCount(2)
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enviar los 2 terminados al líder' }).click()])
  expect(file.suggestedFilename()).toBe('rotempo-2-trabajos-Ana_T_cnica.rtjob')
  await expect(page.getByTestId('to-send')).toHaveCount(0)
  await expect(page.getByTestId('share-downloaded')).toContainText('rotempo-2-trabajos')
  await page.goto('./#/admin/jobs')
  await expect(page.getByText('0 trabajos')).toBeVisible()
  // Sent right after finishing.
  await create('100197')
  await finish('100197')
  await Promise.all([page.waitForEvent('download'), done.getByRole('button', { name: 'Enviar al líder' }).click()])
  await expect(page.getByRole('dialog', { name: 'Archivo guardado' })).toContainText('WO-100197')
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click()
  await expect(page.getByTestId('to-send')).toHaveCount(0)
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

test('the work order is always WO- and 6 digits', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  const order = page.getByLabel('Número de orden')
  await order.fill('wo-12a34')
  await expect(order).toHaveValue('1234') // only digits; "WO-" is fixed in front
  await page.getByLabel('Modelo', { exact: true }).fill('Modelo WO')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('alert')).toHaveText('Escribe los 6 números de la orden de trabajo (WO-123456).')
  await order.fill('WO-123456') // pasted whole: still just the 6 digits
  await expect(order).toHaveValue('123456')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'WO-123456' }).first()).toBeVisible()
})

test("Send to the lead opens the share sheet as a text attachment where .rtjob is refused, and the lead imports it", async ({ browser, page }) => {
  test.setTimeout(120_000)
  // Like Chrome on Android and Windows: the share sheet takes text files, not .rtjob.
  await page.addInitScript(() => {
    const w = window as unknown as { __shared?: Array<{ name: string; type: string; text: string }> }
    w.__shared = []
    // As on Android: canShare says yes to any file, then share refuses what isn't a known kind.
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true })
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d: { files: File[] }) => {
      if (!d.files.every((f) => f.name.endsWith('.txt'))) throw new DOMException('Permission denied', 'NotAllowedError')
      for (const f of d.files) w.__shared!.push({ name: f.name, type: f.type, text: await f.text() })
    } })
  })
  await completeSetup(page, { tech: 'Ana' })
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill('100240')
  await page.getByLabel('Modelo', { exact: true }).fill('Modelo Texto')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('link', { name: 'Trabajos' }).first().click()
  await page.getByRole('link', { name: /WO-100240/ }).click()
  await page.getByRole('button', { name: 'Enviar al líder' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared.length)).toBe(1)
  const shared = await page.evaluate(() => (window as unknown as { __shared: Array<{ name: string; type: string; text: string }> }).__shared[0]!)
  expect(shared.name).toBe('rotempo-trabajo-WO-100240-Ana.rtjob.txt')
  expect(shared.type).toBe('text/plain')
  await expect(page.getByTestId('share-downloaded')).toHaveCount(0)

  const leadCtx = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block' })
  const lead = await leadCtx.newPage()
  await completeSetup(lead)
  await lead.goto('./#/admin/jobs')
  const path = test.info().outputPath(shared.name)
  writeFileSync(path, shared.text)
  await lead.getByLabel('Importar trabajo').setInputFiles(path)
  const dlg = lead.getByRole('dialog', { name: 'Importar un trabajo compartido' })
  await expect(dlg.getByText('WO-100240')).toBeVisible()
  await dlg.getByRole('button', { name: 'Agregar trabajo' }).click()
  await expect(lead.getByRole('dialog', { name: 'Trabajo agregado' })).toBeVisible()
  await leadCtx.close()
})

test("with no share sheet, Send to the lead downloads the file and says where it went", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }) })
  await completeSetup(page, { tech: 'Ana' })
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill('100241')
  await page.getByLabel('Modelo', { exact: true }).fill('Modelo Descarga')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('link', { name: 'Trabajos' }).first().click()
  await page.getByRole('link', { name: /WO-100241/ }).click()
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enviar al líder' }).click()])
  await expect(page.getByTestId('share-downloaded')).toContainText('rotempo-trabajo-WO-100241-Ana.rtjob')
})

test("a share sheet that refuses the file twice saves it and says where it went", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true })
    Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('Permission denied', 'NotAllowedError') } })
  })
  await completeSetup(page, { tech: 'Ana' })
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill('100242')
  await page.getByLabel('Modelo', { exact: true }).fill('Modelo Rechazo')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('link', { name: 'Trabajos' }).first().click()
  await page.getByRole('link', { name: /WO-100242/ }).click()
  await page.getByRole('button', { name: 'Enviar al líder' }).click()
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enviar ahora' }).click()])
  await expect(page.getByTestId('share-downloaded')).toContainText('rotempo-trabajo-WO-100242-Ana.rtjob')
})
