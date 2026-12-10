import { expect, test } from '@playwright/test'
import { completeSetup } from './helpers.ts'

const pageAnimation = (page: import('@playwright/test').Page) =>
  page.locator('main [data-page-motion], main .page-fwd, main .page-back, main .page-fade, main .page-zoom').last()

test('changing pages animates the new page from the side it comes from', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  await expect(page.getByRole('heading', { name: 'Trabajos', level: 1 })).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'Ajustes' }).click()
  await expect(pageAnimation(page)).toHaveClass('page-fwd')
  await page.getByRole('navigation').getByRole('link', { name: 'Tablero' }).click()
  await expect(pageAnimation(page)).toHaveClass('page-back')
  await page.getByRole('link', { name: 'Trabajo' }).first().click()
  await expect(pageAnimation(page)).toHaveClass('page-zoom')
})

test('with "reduce motion" on, pages change without animating', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await completeSetup(page)
  await page.goto('./#/admin/jobs')
  await page.getByRole('navigation').getByRole('link', { name: 'Ajustes' }).click()
  const wrapper = page.locator('main .page-fwd')
  await expect(wrapper).toHaveCount(1)
  expect(await wrapper.evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
})
