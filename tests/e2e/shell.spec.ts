import { expect, test } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test.describe('app shell', () => {
  test('makes zero requests outside its own origin', async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin
    const external: string[] = []
    page.on('request', (r) => {
      const url = r.url()
      if (!url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(url)
    })
    await completeSetup(page, { demo: true })
    for (const path of ['work', 'admin', 'admin/jobs', 'admin/timesheet', 'admin/stats', 'admin/catalogs', 'admin/reports', 'admin/settings']) {
      await page.goto(`./#/${path}`)
      await page.waitForTimeout(300)
    }
    expect(external).toEqual([])
  })

  test('opens in English on a new device', async ({ page }) => {
    await page.goto('./')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('heading', { name: 'Welcome to Rotempo' })).toBeVisible()
  })

  test('switches language in Settings and remembers it', async ({ page }) => {
    await completeSetup(page)
    // Not in the top bar any more: it is chosen once, in Settings.
    await expect(page.getByRole('banner').getByRole('button', { name: 'it', exact: true })).toHaveCount(0)
    await page.goto('./#/admin/settings')
    await page.getByRole('button', { name: 'it', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'it')
    await page.goto('./#/work')
    await expect(page.getByRole('heading', { name: 'Bacheca timbrature' })).toBeVisible()
  })

  test('toggles dark and light theme', async ({ page }) => {
    await completeSetup(page)
    const html = page.locator('html')
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await page.getByRole('button', { name: 'Cambiar tema claro/oscuro' }).click()
    await expect(html).toHaveAttribute('data-theme', 'light')
  })

  test('is served with noindex and a restrictive CSP', async ({ page }) => {
    await page.goto('./')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
    expect(csp).toContain("connect-src 'self'")
    expect(csp).toContain("default-src 'self'")
    const robots = await page.request.get('./robots.txt')
    expect(await robots.text()).toContain('Disallow: /')
  })
})

test.describe('offline', () => {
  test('keeps working without internet after the first visit', async ({ page, context }) => {
    await completeSetup(page)
    await page.evaluate(async () => { await navigator.serviceWorker.ready })
    await page.reload()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Ingresa tu PIN' })).toBeVisible()
    await context.setOffline(false)
  })
})
