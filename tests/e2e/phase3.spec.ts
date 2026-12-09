import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { completeSetup, PIN } from './helpers.ts'

test('checklist, parts, signature, PDF report, QR labels, Excel, history and insights', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })

  await page.goto('./#/admin')
  await expect(page.getByText('1 trabajo vence en los próximos 2 días')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tendencias' })).toBeVisible()
  await expect(page.getByText('Errores de almacén: 1 de 4 refacciones')).toBeVisible()

  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()
  await expect(page.getByText('Vence pronto').first()).toBeVisible()

  // Checklist
  await expect(page.getByRole('heading', { name: /Checklist demo de cierre/ })).toBeVisible()
  await page.getByLabel('Pieza limpia (demo)').click()
  await expect(page.getByLabel('Pieza limpia (demo)')).toBeChecked()
  await expect(page.getByText('1 de 3')).toBeVisible()

  // Part delivered wrong
  await page.getByLabel('Número de parte').fill('DEMO-P-777')
  await page.getByLabel('Almacén la entregó correcta').uncheck()
  await page.getByLabel('¿Qué estuvo mal?').fill('Cantidad incompleta (demo)')
  await page.getByRole('button', { name: 'Agregar refacción' }).click()
  await expect(page.getByText('Incorrecta: Cantidad incompleta (demo)')).toBeVisible()

  // Signature
  await page.getByLabel('Nombre de quien aprueba').fill('Persona Demo')
  const pad = page.getByRole('img', { name: 'Firma aquí' })
  await pad.scrollIntoViewIfNeeded()
  const box = (await pad.boundingBox())!
  await page.mouse.move(box.x + 20, box.y + 40)
  await page.mouse.down()
  await page.mouse.move(box.x + 120, box.y + 90, { steps: 8 })
  await page.mouse.move(box.x + 200, box.y + 30, { steps: 8 })
  await page.mouse.up()
  await page.getByRole('button', { name: 'Aprobar y firmar' }).click()
  await expect(page.getByTestId('approval-signed')).toContainText('Persona Demo')

  // PDF in Italian + QR labels
  await page.getByRole('link', { name: 'Reporte PDF' }).click()
  await expect(page.getByAltText('QR')).toHaveCount(1)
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

  // Excel + global history
  await page.goto('./#/admin/reports')
  const [xlsx] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Descargar Excel/ }).click()])
  expect(xlsx.suggestedFilename()).toMatch(/\.xlsx$/)
  expect(readFileSync((await xlsx.path())!).subarray(0, 2).toString()).toBe('PK')
  await expect(page.getByRole('heading', { name: 'Historial global de cambios' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: /Refacción\s*creado/  }).first()).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: /Aprobación\s*creado/  }).first()).toBeVisible()
})

test('leaving presentation mode asks for the PIN', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/settings')
  const toggle = page.getByRole('checkbox', { name: /Modo presentación/ })
  await toggle.click()
  await expect(page.getByRole('status').filter({ hasText: /presentación/i })).toBeVisible()
  await toggle.click()
  await expect(page.getByRole('dialog', { name: 'PIN para salir del modo presentación' })).toBeVisible()
  await page.keyboard.type(PIN)
  await page.keyboard.press('Enter')
  await expect(toggle).not.toBeChecked()
})
