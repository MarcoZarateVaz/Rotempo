import { expect, test } from '@playwright/test'

test.describe('app shell', () => {
  test('makes zero requests outside its own origin', async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin
    const external: string[] = []
    page.on('request', (r) => {
      const url = r.url()
      if (!url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(url)
    })
    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'Vista Trabajo' })).toBeVisible()
    await page.getByRole('link', { name: /Administración|Ir a vista Administrativa/ }).click()
    await page.getByRole('link', { name: 'Ajustes' }).click()
    await expect(page.getByText('Tus datos están guardados solo en este dispositivo.')).toBeVisible()
    expect(external).toEqual([])
  })

  test('switches language with one tap and remembers it', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: 'it', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Vista Lavoro' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'it')
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Vista Lavoro' })).toBeVisible()
    await page.getByRole('button', { name: 'en', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Work view' })).toBeVisible()
  })

  test('toggles dark and light theme', async ({ page }) => {
    await page.goto('./')
    const html = page.locator('html')
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await page.getByRole('button', { name: 'Cambiar tema claro/oscuro' }).click()
    await expect(html).toHaveAttribute('data-theme', 'light')
  })

  test('shows translated starter catalogs in the admin view', async ({ page }) => {
    await page.goto('./#/admin')
    await expect(page.getByText('Verificación de partes de almacén')).toBeVisible()
    await expect(page.getByText('Spindle')).toBeVisible()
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
  test.skip(({ browserName }) => browserName !== 'chromium', 'service worker check runs on Chromium')
  test('keeps working without internet after the first visit', async ({ page, context }) => {
    await page.goto('./')
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })
    // Reload once so the page is controlled by the service worker.
    await page.reload()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Vista Trabajo' })).toBeVisible()
    await context.setOffline(false)
  })
})
