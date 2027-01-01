import { expect, type Locator, type Page } from '@playwright/test'

export const PIN = '2580'

export const overtimeQuestion = (page: Page) => page.getByRole('dialog', { name: '¿Es tiempo extra?' })

/**
 * Runs the first-run wizard (it opens in English): picks Spanish, who uses the phone
 * (the area lead's shared punch board by default, or a technician by name), PIN 2580, start.
 */
export async function completeSetup(page: Page, opts: { demo?: boolean; tech?: string } = {}) {
  // The tests run at any hour: outside the shift the app asks if it is overtime. Here the answer is no, by itself.
  await page.addLocatorHandler(overtimeQuestion(page), async (q) => { await q.getByRole('button', { name: 'No', exact: true }).click() })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Welcome to Rotempo' })).toBeVisible()
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.getByRole('heading', { name: 'Bienvenido a Rotempo' })).toBeVisible()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  // Only where there is a sync server (1.66): these phones start offline.
  const mode = page.getByRole('heading', { name: '¿Cómo va a trabajar este aparato?' }), device = page.getByRole('heading', { name: '¿Quién usa este teléfono?' })
  await expect(mode.or(device)).toBeVisible()
  if (await mode.isVisible()) await page.getByRole('button', { name: /^Sin internet/ }).click()
  await expect(device).toBeVisible()
  if (opts.tech) {
    await page.getByRole('button', { name: /Soy técnico/ }).click()
    await page.getByRole('textbox', { name: 'Tu nombre' }).fill(opts.tech)
    await page.getByRole('button', { name: 'Guardar' }).click()
  } else {
    await page.getByRole('button', { name: /Soy líder/ }).click()
  }
  // typePin checks every digit landed (under load a key can be lost and the step never advances).
  await expect(page.getByRole('heading', { name: 'Crea tu PIN' })).toBeVisible()
  await typePin(page, PIN)
  await expect(page.getByRole('heading', { name: 'Confirma tu PIN' })).toBeVisible()
  await typePin(page, PIN)
  await page.getByRole('button', { name: 'Empezar' }).click()
  if (opts.tech) await expect(page.getByRole('heading', { name: 'Mi tiempo' })).toBeAttached()
  else {
    // The lead's phone opens on Jobs; most tests start from the board, still one tap away.
    await expect(page).toHaveURL(/#\/admin\/jobs$/)
    await page.goto('./#/work')
    await expect(page.getByRole('heading', { name: 'Tablero de punch' })).toBeAttached()
  }
  if (opts.demo) await loadDemo(page)
}

/** Pick a job by its order number in a dialog's "Trabajo" select (the demo has several open jobs). */
export async function pickJob(dlg: Locator, order = 'ORD-DEMO-100') {
  const select = dlg.getByRole('combobox', { name: 'Trabajo' })
  await select.selectOption((await select.locator('option', { hasText: order }).getAttribute('value'))!)
}

/** On the punch board: pick a person from the list and punch them into the demo's open job. */
export async function punchIn(page: Page, person: string) {
  await page.getByRole('combobox', { name: 'Persona' }).selectOption({ label: person })
  await page.getByRole('button', { name: `Entrada: ${person}` }).click()
  // By name: after the shift the overtime question opens on top of it.
  const dlg = page.getByRole('dialog', { name: 'Marcar entrada' })
  await pickJob(dlg)
  await dlg.getByRole('button', { name: 'Entrada' }).click()
  await expect(dlg).toBeHidden()
}

export async function loadDemo(page: Page) {
  await page.goto('./#/admin/settings/backup')
  await page.getByRole('button', { name: 'Cargar datos de prueba' }).click()
  await page.getByRole('dialog').getByRole('textbox').fill('DEMO')
  // The app reloads itself after loading the demo data.
  await Promise.all([page.waitForEvent('load'), page.getByRole('dialog').getByRole('button', { name: 'Cargar datos de prueba' }).click()])
  await unlockIfNeeded(page)
}

export async function unlockIfNeeded(page: Page) {
  const lock = page.getByRole('heading', { name: 'Ingresa tu PIN' })
  if (await lock.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) {
    await typePin(page, PIN)
    await expect(lock).toBeHidden()
  }
}

/**
 * Types a PIN on the keypad shown on screen and checks that every digit landed before
 * pressing Enter: right after a reload the lock screen can still be mounting, and keys
 * typed in that moment are lost (it made the PIN tests fail now and then).
 */
export async function typePin(page: Page, pin: string) {
  await expect(async () => {
    for (let i = 0; i < 8; i++) await page.keyboard.press('Backspace')
    await page.keyboard.type(pin)
    await expect(page.getByLabel(`${pin.length} dígitos`, { exact: true })).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15_000 })
  await page.keyboard.press('Enter')
}

/** Opens a job-page section (Etapas, Sesiones, Historial…) if it is closed. They start closed. */
export async function openSection(page: Page, title: string | RegExp) {
  const details = page.locator('details', { has: page.getByRole('heading', { name: title }) })
  if (!(await details.evaluate((d: HTMLDetailsElement) => d.open))) await details.locator('> summary').click()
  await expect(details).toHaveJSProperty('open', true)
}

/** An open job in the list of "My time" (a technician's phone). */
export const openJob = (page: Page, order: string) => page.locator('[data-testid="open-jobs"] > li').filter({ hasText: `WO-${order}` })

/** Opens Quick control from the list, on that job or on the first one. */
export async function openControl(page: Page, order?: string) {
  await page.goto('./#/work')
  await (order ? openJob(page, order) : page.locator('[data-testid="open-jobs"] > li').first()).getByRole('link').click()
  await expect(page).toHaveURL(/#\/work\/control$/)
}

/** Something of the ⋯ menu of Quick control, for that job or the first one of the list. */
export async function controlMenu(page: Page, item: string, order?: string) {
  await openControl(page, order)
  await page.getByRole('region', { name: 'Control rápido' }).getByRole('button', { name: 'Más opciones' }).click()
  await page.getByRole('dialog').getByRole('button', { name: item, exact: true }).click()
}

/** Finishes a job from Quick control. */
export async function finishJob(page: Page, order: string, how = 'Terminé todo el trabajo') {
  await controlMenu(page, 'Terminar trabajo', order)
  await page.getByRole('dialog', { name: 'Terminar trabajo' }).getByRole('button', { name: how }).click()
}

/** A row of the job page's ⋯ (1.50): Editar, En espera, Terminar trabajo, Duplicar, Borrar… */
export async function jobMenu(page: Page, item: string) {
  await page.getByRole('main').getByRole('button', { name: 'Más opciones', exact: true }).click()
  const menu = page.getByRole('dialog')
  await menu.getByRole('button', { name: item, exact: true }).or(menu.getByRole('link', { name: item, exact: true })).click()
}

/** The job page's "PDF" button opens the ways to get it. */
export const openPdf = (page: Page) => page.getByRole('button', { name: 'PDF', exact: true }).click()
