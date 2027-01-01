import { expect, test, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

const pageAnimation = (page: Page) =>
  page.locator('main [data-page-motion], main .page-fwd, main .page-back, main .page-fade').last()

test('changing pages animates the new page from the side it comes from', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  await expect(page.getByRole('heading', { name: 'Trabajos', level: 1 })).toBeVisible()
  const menu = page.getByRole('navigation', { name: 'Menú' })
  await menu.getByRole('link', { name: 'Más' }).click()
  await expect(pageAnimation(page)).toHaveClass('page-fwd')
  await page.getByRole('list', { name: 'Más' }).getByRole('link', { name: /^Ajustes/ }).click()
  await expect(page).toHaveURL(/#\/admin\/settings$/)
  await expect(pageAnimation(page)).toHaveClass('page-fwd')
  await expect(menu.getByRole('link', { name: 'Más' })).toHaveAttribute('aria-current', 'page')
  // Browser Back and Forward: Back comes from the left, Forward from the right again.
  // (Links, not page.goto: a typed-in hash has no history index, like a hand-edited URL.)
  await menu.getByRole('link', { name: 'Taller' }).click()
  await expect(page).toHaveURL(/#\/admin$/)
  await expect(pageAnimation(page)).toHaveClass('page-back')
  await menu.getByRole('link', { name: 'Trabajos' }).click()
  await expect(page).toHaveURL(/#\/admin\/jobs$/)
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await expect(page).toHaveURL(/#\/admin\/jobs\/new$/)
  await expect(pageAnimation(page)).toHaveClass('page-fwd')
  await page.goBack()
  await expect(page).toHaveURL(/#\/admin\/jobs$/)
  await expect(pageAnimation(page)).toHaveClass('page-back')
  await page.goForward()
  await expect(page).toHaveURL(/#\/admin\/jobs\/new$/)
  await expect(pageAnimation(page)).toHaveClass('page-fwd')
})

test('with "reduce motion" on, pages change without animating', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  await page.getByRole('navigation').getByRole('link', { name: 'Más' }).click()
  await expect(page.getByRole('heading', { name: 'Más', level: 1 })).toBeVisible()
  const wrapper = page.locator('main .page-fwd')
  await expect(wrapper).toHaveCount(1)
  // Neither the page nor its blocks move.
  const names = await wrapper.evaluate((el) => [el, ...el.querySelectorAll(':scope > * > *')].map((e) => getComputedStyle(e).animationName))
  expect(names.length).toBeGreaterThan(1)
  expect(names.every((n) => n === 'none')).toBe(true)
})

test('the admin PIN screen covers the whole screen while the page animates in', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/settings/pin')
  // Turning it on locks Admin at once; leave to Work from the lock screen.
  await page.getByRole('checkbox', { name: 'Pedir PIN al entrar a la vista administrativa' }).click()
  await page.getByRole('dialog', { name: 'Ingresa tu PIN' }).getByRole('button', { name: 'Cancelar' }).click()
  await expect(page).toHaveURL(/#\/work$/)
  // Freeze animations at their first frame, then enter Admin.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 })
  await page.getByRole('banner').getByRole('link', { name: 'Trabajos', exact: true }).click()
  const lock = page.getByRole('dialog', { name: 'Ingresa tu PIN' })
  await expect(lock).toBeVisible()
  const box = (await lock.boundingBox())!
  const view = page.viewportSize()!
  expect(box).toEqual({ x: 0, y: 0, width: view.width, height: view.height })
})

/** Slides played by the highlights and rings shown, counted from the start of the page. */
const countSlides = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { slides: number }
  w.slides = 0
  const animate = Element.prototype.animate
  Element.prototype.animate = function (...a) { w.slides++; return animate.apply(this, a) }
})
const slides = (page: Page) => page.evaluate(() => (window as unknown as { slides: number }).slides)

test('the highlight slides to the chosen option and ends exactly on it', async ({ page }) => {
  await countSlides(page)
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  const done = page.getByRole('button', { name: /^Terminados/ })
  await expect(done).toBeVisible()
  const before = await slides(page)
  await done.click()
  await expect(done).toHaveAttribute('aria-pressed', 'true')
  expect(await slides(page)).toBeGreaterThan(before)
  const mark = done.locator('xpath=..').locator('> span[aria-hidden]')
  await expect(async () => {
    const [a, b] = [(await mark.boundingBox())!, (await done.boundingBox())!]
    for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(a[k] - b[k])).toBeLessThan(1)
  }).toPass()
})

test('with "reduce motion" on, the highlight jumps and windows just appear', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await countSlides(page)
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  await page.getByRole('button', { name: /^Terminados/ }).click()
  await page.getByRole('button', { name: /^Filtros/ }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  expect(await sheet.evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
  expect(await slides(page)).toBe(0)
})

test('a window fades out with what it held, and the page works at once', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  const open = page.getByRole('button', { name: /^Filtros/ })
  await open.click()
  const sheet = page.getByRole('dialog', { name: 'Filtros' })
  await sheet.getByRole('combobox', { name: 'Tipo' }).selectOption({ index: 1 })
  await expect(sheet).toHaveCSS('opacity', '1')
  const leaving = await sheet.evaluate(async (d: HTMLDialogElement) => {
    ;[...d.querySelectorAll('button')].at(-1)!.click()
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    return { open: d.open, held: !!d.querySelector('select'), display: getComputedStyle(d).display }
  })
  expect(leaving).toEqual({ open: false, held: true, display: 'block' })
  await expect(sheet).toBeHidden()
  await expect(page.locator('dialog select')).toHaveCount(0)
  await open.click()
  await expect(sheet.getByRole('combobox', { name: 'Tipo' })).toBeVisible()
})
