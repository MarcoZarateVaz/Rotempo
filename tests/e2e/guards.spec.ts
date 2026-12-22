import { expect, test, type Page } from '@playwright/test'
import { completeSetup, overtimeQuestion, PIN } from './helpers.ts'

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
  await expect(page.getByTestId('mini-control')).toContainText(`WO-${order}`)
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

test('a punch out forgotten the day before asks for the real time and proposes the end of the shift', async ({ page }) => {
  await start(page, at(17, 13))
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await later(page, at(18, 9))
  if (await page.getByRole('heading', { name: 'Ingresa tu PIN' }).isVisible()) await unlock(page)
  await expect(page.getByText(/Trabajando · desde jue/)).toBeVisible()
  await inOut(page, 'Salida').click()
  const ask = page.getByRole('dialog', { name: '¿A qué hora saliste?' })
  await expect(ask.getByLabel('Hora de salida')).toHaveValue('2026-12-17T16:00')
  await ask.getByRole('button', { name: 'Cancelar' }).click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  // Finishing the stage asks too, and the work goes on in the next stage from now.
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  await page.getByRole('button', { name: 'Terminar y seguir' }).click()
  await ask.getByRole('button', { name: 'Guardar salida' }).click()
  await expect(page.getByText('Etapa 2 de')).toBeVisible()
  await expect(page.getByText(/Trabajando · desde/)).toBeVisible()
  const list = await sessions(page)
  expect(list).toHaveLength(2)
  expect(list[0]!.endAt).toBe(at(17, 16).getTime())
  expect(new Date(list[1]!.startAt).getDate()).toBe(18)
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
  await later(page, at(21, 15))
  if (await page.getByRole('heading', { name: 'Ingresa tu PIN' }).isVisible()) await unlock(page)
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await later(page, at(21, 18, 30))
  if (await page.getByRole('heading', { name: 'Ingresa tu PIN' }).isVisible()) await unlock(page)
  await inOut(page, 'Salida').click()
  await expect(overtimeQuestion(page)).toContainText('2 h 30 min fuera del turno')
  await overtimeQuestion(page).getByRole('button', { name: 'Sí, es extra' }).click()
  await expect(inOut(page, 'Entrada')).toBeVisible()
  expect((await sessions(page)).at(-1)).toMatchObject({ overtime: true })
})

test('locking with a window open puts it away, and it comes back after the PIN', async ({ page }) => {
  await start(page, at(17, 9))
  await page.goto('./#/work')
  await page.getByRole('button', { name: 'Captura manual' }).click()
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
  await expect(page.getByText('WO-100500')).toHaveCount(1)
})

test('sending while punched in says that it has to be sent again', async ({ page }) => {
  await start(page, at(17, 9))
  await inOut(page, 'Entrada').click()
  await expect(inOut(page, 'Salida')).toBeVisible()
  await page.getByRole('link', { name: /WO-100500/ }).click()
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
