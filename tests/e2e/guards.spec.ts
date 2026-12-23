import { expect, test, type Page } from '@playwright/test'
import { completeSetup, controlMenu, openJob, overtimeQuestion, PIN } from './helpers.ts'

// Thursday Dec 17, 2026. The shift is Monday to Friday, 7:00 to 16:00.
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m)

const start = async (page: Page, when: Date, order = '100500') => {
  await page.clock.install({ time: when })
  await completeSetup(page, { tech: 'Ana' })
  await page.removeLocatorHandler(overtimeQuestion(page))
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill(order)
  await page.getByLabel('Modelo', { exact: true }).fill('VP-730')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(openJob(page, order)).toBeVisible()
  await expect(page).not.toHaveURL(/new$/)
  await page.goto('./#/work/control')
  await expect(page.getByTestId('quick-stage')).not.toHaveText('—')
}
const inOut = (page: Page, w: 'Entrada' | 'Salida') => page.getByRole('button', { name: `${w}: Ana` })
/** Punched; then the clock moves (the save must be done before). */
const later = async (page: Page, when: Date) => { await page.waitForTimeout(500); await page.clock.setSystemTime(when); await page.reload(); await page.waitForTimeout(500) }
const unlock = async (page: Page) => { for (const d of PIN) await page.getByRole('button', { name: d, exact: true }).click(); await page.getByRole('button', { name: 'Aceptar' }).click() }
const sessions = (page: Page) => page.evaluate(() => new Promise<Array<{ startAt: number; endAt?: number; overtime?: boolean }>>((resolve) => {
  const open = indexedDB.open('rotempo')
  open.onsuccess = () => { const r = open.result.transaction('timeEntries').objectStore('timeEntries').getAll(); r.onsuccess = () => resolve(r.result.sort((a, b) => a.startAt - b.startAt)) }
}))

const days = (page: Page) => page.getByRole('dialog', { name: /¿Saliste a las 4:00/ })
const openAt = async (page: Page, when: Date) => { await later(page, when); if (await page.getByRole('heading', { name: 'Ingresa tu PIN' }).isVisible()) await unlock(page) }

const morning = (page: Page) => page.getByRole('dialog', { name: '¿Sigues trabajando en esto?' })
const range = async (page: Page) => (await sessions(page)).map((s) => [s.startAt, s.endAt])

test('work left open: one question in the morning, and the days before are taken from 7 to 4', async ({ page }) => {
  await start(page, at(16, 8)) // Wednesday
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await openAt(page, at(18, 9))
  await expect(morning(page)).toContainText('Antier y ayer: salida a las 4:00')
  await expect(morning(page).getByRole('listitem')).toHaveCount(0)
  await expect(page.getByTestId('resume')).toContainText('WO-100500')
  await expect(page.getByTestId('resume')).toContainText(/Etapa 1 de \d+ · Desarmado/)
  await morning(page).getByRole('button', { name: 'Sí, sigo en esto' }).click()
  await expect(morning(page)).toBeHidden()
  const first = (await range(page))[0]![0]!
  expect(new Date(first).getDate()).toBe(16)
  await expect.poll(() => range(page)).toEqual([[first, at(16, 16).getTime()], [at(17, 7).getTime(), at(17, 16).getTime()], [at(18, 7).getTime(), undefined]])
  // Still in today: Out needs no more questions.
  await inOut(page, 'Salida').click()
  await expect(inOut(page, 'Entrada')).toBeVisible()
  expect((await range(page)).every((r) => r[1] !== undefined)).toBe(true)
})

test('every morning it asks once whether to go on with the last stage', async ({ page }) => {
  await start(page, at(15, 8)) // Tuesday
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await later(page, at(15, 10))
  if (await page.getByRole('heading', { name: 'Ingresa tu PIN' }).isVisible()) await unlock(page)
  await expect(morning(page)).toBeHidden() // The same day: nothing to ask.
  await inOut(page, 'Salida').click()
  await expect(inOut(page, 'Entrada')).toBeVisible()
  // Wednesday: closed without answering, it is asked again on the next opening. Then "not today", and no more.
  await openAt(page, at(16, 7, 10))
  await expect(morning(page).getByRole('listitem')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(morning(page)).toBeHidden()
  await openAt(page, at(16, 7, 12))
  await morning(page).getByRole('button', { name: 'Hoy no estoy trabajando' }).click()
  await expect(morning(page)).toBeHidden()
  await openAt(page, at(16, 7, 14))
  await expect(inOut(page, 'Entrada')).toBeVisible()
  await expect(morning(page)).toBeHidden()
  expect(await range(page)).toHaveLength(1)
  // Thursday, arrived at 7:30.
  await openAt(page, at(17, 7, 45))
  await expect(page.getByTestId('resume')).toContainText('Entrada: 7:00')
  await morning(page).getByRole('button', { name: 'Cambiar hora' }).click()
  await morning(page).getByLabel('Hora de entrada').fill('08:30')
  await morning(page).getByRole('button', { name: 'Sí, sigo en esto' }).click()
  await expect(morning(page).getByRole('alert')).toContainText('no puede ser más tarde')
  await morning(page).getByLabel('Hora de entrada').fill('07:30')
  await morning(page).getByRole('button', { name: 'Sí, sigo en esto' }).click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  expect((await range(page)).at(-1)).toEqual([at(17, 7, 30).getTime(), undefined])
  await inOut(page, 'Salida').click()
  await expect(inOut(page, 'Entrada')).toBeVisible()
  // Friday: something else. It goes to My time and nothing is punched. On Saturday nothing is asked.
  await openAt(page, at(18, 7, 5))
  await morning(page).getByRole('button', { name: 'No, voy a otra etapa o trabajo' }).click()
  await expect(page.getByRole('heading', { name: 'Mi tiempo' })).toBeAttached()
  await openAt(page, at(19, 9))
  await expect(page.getByRole('heading', { name: 'Mi tiempo' })).toBeAttached()
  await expect(morning(page)).toBeHidden()
  expect(await range(page)).toHaveLength(2)
})

test('before the shift starts it does not ask whether they are still on it; at 7:00 it does', async ({ page }) => {
  await start(page, at(16, 8)) // Wednesday
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await inOut(page, 'Salida').click()
  await expect(inOut(page, 'Entrada')).toBeVisible()
  // Thursday 6:34, punched out: just the app.
  await openAt(page, at(17, 6, 34))
  await expect(inOut(page, 'Entrada')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await openAt(page, at(17, 7))
  await expect(page.getByTestId('resume')).toContainText('Entrada: 7:00')
  await morning(page).getByRole('button', { name: 'Sí, sigo en esto' }).click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  // Friday 6:34, left open since Thursday: not yet either, and with the app open it comes by itself at 7:00.
  await openAt(page, at(18, 6, 34))
  await expect(inOut(page, 'Salida')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  expect((await range(page)).at(-1)).toEqual([at(17, 7).getTime(), undefined])
  await page.clock.setSystemTime(at(18, 7))
  await page.clock.runFor(61_000)
  if (await page.getByRole('heading', { name: 'Ingresa tu PIN' }).isVisible()) await unlock(page)
  await expect(morning(page)).toContainText('Ayer: salida a las 4:00')
})

test('work left open: a day that was different is corrected from the morning question', async ({ page }) => {
  await start(page, at(15, 8)) // Tuesday
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await openAt(page, at(18, 9))
  await morning(page).getByRole('button', { name: 'Corregir' }).click()
  const row = (n: number) => morning(page).getByRole('listitem').nth(n)
  await expect(row(0)).toContainText('Martes')
  await row(0).getByRole('button', { name: 'No', exact: true }).click()
  await morning(page).getByRole('button', { name: 'Sí, sigo en esto' }).click()
  await expect(row(0).getByRole('alert')).toHaveText('Pon la hora de salida.')
  await row(0).getByLabel('¿A qué hora saliste?').fill('14:30')
  await row(1).getByRole('button', { name: 'No', exact: true }).click()
  await row(1).getByRole('button', { name: 'No trabajé ese día' }).click()
  await row(2).getByRole('button', { name: 'No', exact: true }).click()
  await row(2).getByLabel('¿A qué hora saliste?').fill('18:00')
  await morning(page).getByRole('button', { name: 'Sí, sigo en esto' }).click()
  await expect(morning(page)).toBeHidden()
  await expect.poll(async () => (await sessions(page)).map((s) => [s.endAt, !!s.overtime]))
    .toEqual([[at(15, 14, 30).getTime(), false], [at(17, 18).getTime(), true], [undefined, false]])
})

test('work left open: without an answer it goes on, and punching out later closes each day at 4', async ({ page }) => {
  await start(page, at(17, 13)) // Thursday
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await openAt(page, at(18, 9))
  await page.keyboard.press('Escape')
  await expect(morning(page)).toBeHidden()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await expect(page.getByTestId('quick-timer')).toHaveText(/^2 h 0\d min$/) // Today since 7:00, not the night.
  expect((await sessions(page)).map((s) => s.endAt)).toEqual([undefined])
  await openAt(page, at(19, 9)) // Saturday: nothing is asked.
  await expect(inOut(page, 'Salida')).toBeVisible()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await inOut(page, 'Salida').click()
  await expect(inOut(page, 'Entrada')).toBeVisible()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  expect((await sessions(page)).map((s) => s.endAt)).toEqual([at(17, 16).getTime(), at(18, 16).getTime()])
})

test('work left open after the shift: only they know when they left, so the hour is asked', async ({ page }) => {
  await start(page, at(17, 17)) // Thursday
  await inOut(page, 'Entrada').click()
  await overtimeQuestion(page).getByRole('button', { name: 'Sí, es extra' }).click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await openAt(page, at(19, 9)) // Saturday
  await inOut(page, 'Salida').click()
  await days(page).getByLabel('¿A qué hora saliste?').fill('19:00')
  await days(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(inOut(page, 'Entrada')).toBeVisible()
  expect((await sessions(page)).map((s) => [s.endAt, !!s.overtime])).toEqual([[at(17, 19).getTime(), true], [at(18, 16).getTime(), false]])
})

test('outside the shift it asks if it is overtime, on the way in and on the way out', async ({ page }) => {
  await start(page, at(19, 9)) // Saturday
  await inOut(page, 'Entrada').click()
  await overtimeQuestion(page).getByRole('button', { name: 'Sí, es extra' }).click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  // The next stage of the same morning does not ask again.
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  await page.getByRole('button', { name: 'Terminar y seguir' }).click()
  await expect(page.getByText('Etapa 2 de')).toBeVisible()
  await inOut(page, 'Salida').click()
  await expect(inOut(page, 'Entrada')).toBeVisible()
  expect((await sessions(page)).map((s) => s.overtime)).toEqual([true, true])
  // Monday 15:00, out at 18:30.
  await openAt(page, at(21, 15))
  await expect(morning(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await later(page, at(21, 18, 30))
  if (await page.getByRole('heading', { name: 'Ingresa tu PIN' }).isVisible()) await unlock(page)
  await inOut(page, 'Salida').click()
  await expect(overtimeQuestion(page)).toContainText('2 h 30 min fuera del turno')
  await overtimeQuestion(page).getByRole('button', { name: 'Sí, es extra' }).click()
  await expect(inOut(page, 'Entrada')).toBeVisible()
  expect((await sessions(page)).at(-1)).toMatchObject({ overtime: true })
  // Tuesday 5:45, well before the shift: nothing is asked on opening, only when punching in.
  await openAt(page, at(22, 5, 45))
  await expect(inOut(page, 'Entrada')).toBeVisible()
  await expect(morning(page)).toBeHidden()
  await inOut(page, 'Entrada').click()
  await overtimeQuestion(page).getByRole('button', { name: 'Sí, es extra' }).click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  const last = (await sessions(page)).at(-1)!
  expect(last).toMatchObject({ overtime: true })
  expect(new Date(last.startAt as number).getHours()).toBe(5)
})

test('locking with a window open puts it away, and it comes back after the PIN', async ({ page }) => {
  await start(page, at(17, 9))
  await controlMenu(page, 'Captura manual')
  const dlg = page.getByRole('dialog', { name: /tiempo|sesión/i })
  await dlg.getByLabel('Nota').fill('a medias')
  await page.clock.fastForward('16:00')
  await expect(page.getByRole('heading', { name: 'Ingresa tu PIN' })).toBeVisible()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await unlock(page)
  await expect(dlg.getByLabel('Nota')).toHaveValue('a medias')
  // The lock screen's own window still works.
  await page.clock.fastForward('16:00')
  await page.getByRole('button', { name: /Olvidé/ }).click()
  await expect(page.locator('dialog[open]')).toHaveCount(1)
  await page.locator('dialog[open]').getByRole('button', { name: 'Cancelar' }).click()
  await unlock(page)
  await expect(dlg).toBeVisible()
})

test('new job: extra digits are pointed out, and the same order and model offers the one already there', async ({ page }) => {
  await start(page, at(17, 9))
  await page.goto('./#/work/new')
  await page.getByLabel('Número de orden').fill('1005007')
  await expect(page.getByText('No se tomó: 7')).toBeVisible()
  await page.getByLabel('Modelo', { exact: true }).fill('vp 730')
  await expect(page.getByText('Se usa «VP-730»')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar' }).click()
  const twin = page.getByRole('dialog', { name: 'Ese trabajo ya existe' })
  await twin.getByRole('button', { name: 'Abrir el que ya está' }).click()
  await expect(page).toHaveURL(/#\/admin\/jobs\/.+/)
  await page.goto('./#/admin/jobs')
  await expect(page.getByRole('main').getByText('WO-100500')).toHaveCount(1)
})

test('sending while punched in says that it has to be sent again', async ({ page }) => {
  await start(page, at(17, 9))
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await page.getByRole('link', { name: /WO-100500/ }).click()
  await page.getByRole('button', { name: 'Enviar al líder' }).click()
  await expect(page.getByTestId('still-in').first()).toContainText('envíalo otra vez')
})

test('only a sideways swipe changes the job, and the timer fits with large text', async ({ page }) => {
  await start(page, at(17, 9))
  await page.goto('./#/work/new')
  await page.getByLabel('Número de orden').fill('100501')
  await page.getByLabel('Modelo', { exact: true }).fill('VP-730')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).not.toHaveURL(/new$/)
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('./#/work/control')
  const order = page.getByRole('link', { name: /WO-10050/ })
  await expect(order).toBeVisible()
  await expect(order).toContainText('VP-730') // the names load after the number
  const before = await order.innerText()
  const swipe = (dx: number, dy: number) => page.getByRole('region', { name: 'Control rápido' }).evaluate((el, [x, y]) => {
    const t = (cx: number, cy: number) => new Touch({ identifier: 1, target: el, clientX: cx, clientY: cy })
    el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(200, 500)] }))
    el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [t(200 + x!, 500 + y!)] }))
  }, [dx, dy])
  await swipe(-90, -160)
  await page.waitForTimeout(200)
  expect(await order.innerText()).toBe(before)
  await swipe(-120, 20)
  await expect(order).not.toHaveText(before)
  await page.evaluate(() => { document.documentElement.style.fontSize = '150%' })
  const box = (await page.getByTestId('quick-timer').boundingBox())!
  const text = await page.getByTestId('quick-timer').evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width })
  expect(text).toBeLessThanOrEqual(box.width)
})

test('days without coming in: one tap in the morning question', async ({ page }) => {
  await start(page, at(15, 8)) // Tuesday
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  const first = (await range(page))[0]![0]!
  await openAt(page, at(18, 9)) // Friday
  await morning(page).getByRole('button', { name: /^No vine esos días/ }).click()
  await expect(page.getByTestId('away')).toContainText('No viniste: antier y ayer')
  await morning(page).getByRole('button', { name: 'Sí, sigo en esto' }).click()
  await expect.poll(() => range(page)).toEqual([[first, at(15, 16).getTime()], [at(18, 7).getTime(), undefined]])
})

test('a night shift: in at 22:00, still in after midnight, and the next night it asks for that one', async ({ page }) => {
  await start(page, at(15, 21, 50)) // Tuesday
  await page.goto('./#/admin/settings')
  await page.evaluate(() => new Promise<void>((resolve) => {
    const open = indexedDB.open('rotempo')
    open.onsuccess = () => {
      const s = open.result.transaction('settings', 'readwrite').objectStore('settings')
      const r = s.get('app')
      r.onsuccess = () => { s.put({ ...r.result, workSchedule: { workDays: [1, 2, 3, 4, 5], start: '22:00', end: '06:00', mealStart: '02:00', mealEnd: '03:00' } }).onsuccess = () => resolve() }
    }
  }))
  await openAt(page, at(15, 21, 55))
  await page.goto('./#/work/control')
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  const first = (await range(page))[0]![0]!
  await openAt(page, at(16, 3))
  await expect(inOut(page, 'Salida')).toBeVisible()
  await expect(morning(page)).toBeHidden()
  await openAt(page, at(16, 21, 50)) // Not started yet.
  await expect(inOut(page, 'Salida')).toBeVisible()
  await expect(morning(page)).toBeHidden()
  await openAt(page, at(16, 22, 5))
  await expect(morning(page)).toContainText('Ayer: salida a las 6:00')
  await morning(page).getByRole('button', { name: 'Sí, sigo en esto' }).click()
  await expect.poll(() => range(page)).toEqual([[first, at(16, 6).getTime()], [at(16, 22).getTime(), undefined]])
})

test('a job left open over a company holiday skips it, and punching in that day asks about overtime', async ({ page }) => {
  await start(page, at(23, 10)) // Wednesday; the 24th and 25th are company holidays
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await openAt(page, at(28, 9))
  await morning(page).getByRole('button', { name: 'Sí, sigo en esto' }).click()
  await expect(morning(page)).toBeHidden()
  const first = (await range(page))[0]![0]!
  await expect.poll(() => range(page)).toEqual([[first, at(23, 16).getTime()], [at(28, 7).getTime(), undefined]])
  await inOut(page, 'Salida').click()
  await expect(inOut(page, 'Entrada')).toBeVisible()
  await openAt(page, at(31, 9))
  if (await morning(page).isVisible()) await morning(page).getByRole('button', { name: /^No/ }).click()
  await inOut(page, 'Entrada').click()
  await expect(overtimeQuestion(page)).toBeVisible()
})
