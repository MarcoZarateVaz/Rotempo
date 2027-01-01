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
    for (const path of ['work', 'admin', 'admin/jobs', 'admin/stats', 'admin/catalogs', 'admin/reports', 'admin/settings', 'admin/settings/phone', 'admin/settings/backup']) {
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
    await page.goto('./#/admin/settings/phone')
    await page.getByRole('button', { name: 'it', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'it')
    await page.goto('./#/work')
    await expect(page.getByRole('heading', { name: 'Bacheca timbrature' })).toBeVisible()
  })

  test('the theme and the logo follow the device until one is picked', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await completeSetup(page)
    const html = page.locator('html'), bar = page.locator('meta[name="theme-color"]')
    await expect(html).toHaveAttribute('data-theme', 'dark')
    const dark = await bar.getAttribute('content')
    await page.goto('./#/admin/settings/phone')
    const theme = page.getByRole('group', { name: 'Tema' })
    await expect(theme.getByRole('button', { name: 'Automático', pressed: true })).toBeVisible()
    // The device changes with the app open.
    await page.emulateMedia({ colorScheme: 'light' })
    await expect(html).toHaveAttribute('data-theme', 'light')
    await expect(bar).not.toHaveAttribute('content', dark!)
    await theme.getByRole('button', { name: 'Oscuro' }).click()
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await page.reload()
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await theme.getByRole('button', { name: 'Claro' }).click()
    await expect(html).toHaveAttribute('data-theme', 'light')
  })

  test('on first use the logo has the colours of the device', async ({ page }) => {
    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme })
      await page.goto('./')
      await expect(page.locator(`img[src="./logo-${colorScheme}.svg"]`).first()).toBeVisible()
      await expect(page.locator(`img[src="./logo-${colorScheme === 'dark' ? 'light' : 'dark'}.svg"]`).first()).toBeHidden()
    }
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
    await expect(page.getByRole('heading', { name: /Rotempo|Tablero|Mi tiempo|Trabajo/ }).first()).toBeVisible()
    await expect(page.locator('main')).toBeVisible()
    await context.setOffline(false)
  })
})

test.describe('step-by-step guide', () => {
  test('the board and Settings link to the guide in the app language, and the guide page opens', async ({ page }) => {
    await completeSetup(page)
    // First time: no people yet, the board points to the guide.
    await expect(page.getByRole('link', { name: 'Abrir la guía' })).toHaveAttribute('href', './guia/es.html')
    await page.goto('./#/admin/settings')
    const link = page.getByRole('region', { name: 'Guía paso a paso' }).getByRole('link', { name: 'Abrir la guía' })
    await expect(link).toHaveAttribute('target', '_blank')
    // Served as its own page (not the app shell), even with the service worker running.
    await page.goto('./guia/es.html')
    await expect(page.getByRole('heading', { level: 1, name: 'Guía paso a paso de Rotempo' })).toBeVisible()
    await expect(page.locator('section.step img')).toHaveCount(15)
    // Every step has its animation, in the three languages.
    for (const lang of ['es', 'en', 'it']) {
      await page.goto(`./guia/${lang}.html`)
      for (const src of await page.locator('section.step img').evaluateAll((all) => all.map((i) => (i as HTMLImageElement).src))) {
        const gif = await page.request.get(src)
        expect(gif.headers()['content-type'], src).toContain('image/gif')
      }
    }
  })
})
