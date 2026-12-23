import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { completeSetup, openPdf, openSection } from './helpers.ts'

test('checklist, parts, PDF report, Excel, history and insights', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })

  await page.goto('./#/admin')
  // No promised date since 1.40: no "due soon" notice.
  await expect(page.getByText(/vence en los próximos/)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Tendencias' })).toBeVisible()
  await expect(page.getByText('Errores de almacén: 1 de 4 refacciones')).toBeVisible()
  // One menu (1.50); summary, health and averages are tabs of "Taller", and the rest is inside "Más".
  await expect(page.getByRole('navigation', { name: 'Menú' }).getByRole('link')).toHaveText(['Trabajos', 'Horas', 'Taller', 'Más'])
  await page.getByRole('navigation', { name: 'Salud del taller' }).getByRole('link', { name: 'Promedios' }).click()
  await expect(page).toHaveURL(/#\/admin\/stats$/)
  await expect(page.getByRole('navigation', { name: 'Menú' }).getByRole('link', { name: 'Taller' })).toHaveAttribute('aria-current', 'page')

  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()
  await expect(page.getByText('Vence pronto')).toHaveCount(0)

  // Checklist
  await openSection(page, /Checklist demo de cierre/)
  await expect(page.getByRole('heading', { name: /Checklist demo de cierre/ })).toBeVisible()
  await page.getByLabel('Pieza limpia (demo)').click()
  await expect(page.getByLabel('Pieza limpia (demo)')).toBeChecked()
  await expect(page.getByText('1 de 3')).toBeVisible()

  // Part delivered wrong: the form opens from its button (1.40).
  const parts = page.locator('section', { has: page.getByRole('heading', { name: 'Refacciones' }) })
  await openSection(page, 'Refacciones')
  await expect(parts.getByLabel('Número de parte')).toHaveCount(0)
  await parts.getByRole('button', { name: 'Agregar refacción' }).click()
  await parts.getByLabel('Número de parte').fill('DEMO-P-777')
  await parts.getByLabel('Almacén la entregó correcta').uncheck()
  await parts.getByLabel('¿Qué estuvo mal?').fill('Cantidad incompleta (demo)')
  await parts.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Incorrecta: Cantidad incompleta (demo)')).toBeVisible()

  // PDF in Italian
  await openPdf(page)
  await page.getByRole('link', { name: /^Más opciones del PDF/ }).click()
  await page.getByLabel('Idioma del reporte').selectOption('it')
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Descargar PDF/ }).click()])
  expect(pdf.suggestedFilename()).toMatch(/ORD-DEMO-100-it\.pdf$/)
  const bytes = readFileSync((await pdf.path())!)
  expect(bytes.subarray(0, 4).toString()).toBe('%PDF')
  expect(bytes.length).toBeGreaterThan(5000)

  // One tap from the punch board, for an open job: English by default.
  await page.goto('./#/work')
  const card = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  const [quick] = await Promise.all([page.waitForEvent('download'), card.getByRole('button', { name: /^Descargar PDF/ }).click()])
  expect(quick.suggestedFilename()).toMatch(/ORD-DEMO-100-en\.pdf$/)

  // Share hands the PDF to the device's share sheet (stubbed here: there is no real one).
  await page.evaluate(() => {
    const w = window as unknown as { shared?: string[] }
    w.shared = []
    Object.assign(navigator, {
      canShare: () => true,
      share: async (d: { files: File[] }) => { w.shared!.push(...d.files.map((f) => `${f.name}|${f.type}|${f.size}`)) },
    })
  })
  await card.getByRole('button', { name: /^Compartir/ }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toHaveLength(1)
  const [sharedFile] = await page.evaluate(() => (window as unknown as { shared: string[] }).shared)
  expect(sharedFile).toMatch(/^.*ORD-DEMO-100-en\.pdf\|application\/pdf\|\d{4,}/)

  // Excel (the change history lives on each job's page)
  // Excel lives in Settings since 1.40; the old address still leads there.
  await page.goto('./#/admin/reports')
  await expect(page).toHaveURL(/#\/admin\/settings\/reports$/)
  const [xlsx] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Descargar Excel/ }).click()])
  expect(xlsx.suggestedFilename()).toMatch(/\.xlsx$/)
  expect(readFileSync((await xlsx.path())!).subarray(0, 2).toString()).toBe('PK')
  await expect(page.getByRole('heading', { name: 'Historial global de cambios' })).toHaveCount(0)
})
