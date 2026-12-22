import { expect, test, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

const pageAnimation = (page: Page) =>
  page.locator('main [data-page-motion], main .page-fwd, main .page-back, main .page-fade, main .page-zoom').last()

test('changing pages animates the new page from the side it comes from', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  await expect(page.getByRole('heading', { name: 'Trabajos', level: 1 })).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'Ajustes' }).click()
  await expect(pageAnimation(page)).toHaveClass('page-fwd')
  await page.getByRole('navigation', { name: 'Administración' }).getByRole('link', { name: 'Salud del taller' }).click()
  await expect(pageAnimation(page)).toHaveClass('page-back')
  await page.getByRole('banner').getByRole('link', { name: 'Trabajo', exact: true }).click()
  await expect(pageAnimation(page)).toHaveClass('page-zoom')
  // Browser Back and Forward: Back comes from the left, Forward from the right again.
  // (Links, not page.goto: a typed-in hash has no history index, like a hand-edited URL.)
  await page.getByRole('banner').getByRole('link', { name: 'Administración', exact: true }).click()
  await expect(page).toHaveURL(/#\/admin$/)
  await page.getByRole('navigation').getByRole('link', { name: 'Trabajos' }).click()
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
  await page.getByRole('navigation').getByRole('link', { name: 'Ajustes' }).click()
  await expect(page.getByRole('heading', { name: 'Ajustes', level: 1 })).toBeVisible()
  const wrapper = page.locator('main .page-fwd')
  await expect(wrapper).toHaveCount(1)
  // Neither the page nor its blocks move.
  const names = await wrapper.evaluate((el) => [el, ...el.querySelectorAll(':scope > * > *')].map((e) => getComputedStyle(e).animationName))
  expect(names.length).toBeGreaterThan(1)
  expect(names.every((n) => n === 'none')).toBe(true)
})

test('the admin PIN screen covers the whole screen while the page animates in', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/settings')
  // Turning it on locks Admin at once; leave to Work from the lock screen.
  await page.getByRole('checkbox', { name: 'Pedir PIN al entrar a la vista administrativa' }).click()
  await page.getByRole('dialog', { name: 'Ingresa tu PIN' }).getByRole('button', { name: 'Cancelar' }).click()
  await expect(page).toHaveURL(/#\/work$/)
  // Freeze animations at their first frame, then enter Admin.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 })
  await page.getByRole('banner').getByRole('link', { name: 'Administración', exact: true }).click()
  const lock = page.getByRole('dialog', { name: 'Ingresa tu PIN' })
  await expect(lock).toBeVisible()
  const box = (await lock.boundingBox())!
  const view = page.viewportSize()!
  expect(box).toEqual({ x: 0, y: 0, width: view.width, height: view.height })
})
