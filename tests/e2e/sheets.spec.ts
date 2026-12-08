import { expect, test } from '@playwright/test'
import { completeSetup } from './helpers.ts'

// 1×1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test('fills arrival/departure sheet, compares, asks reasons, adds laser mark and annotated photo', async ({ page }) => {
  test.setTimeout(60_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  await page.getByRole('link', { name: /ORD-DEMO-100/ }).click()
  await page.getByRole('link', { name: 'Abrir ficha' }).click()
  await expect(page.getByRole('heading', { name: 'DEMO-001', exact: true })).toBeVisible()
  // Previous setup for same customer+model and serial history.
  await expect(page.getByText(/Configuración anterior del mismo cliente y modelo/)).toBeVisible()
  await expect(page.getByText(/Historial del número de serie DEMO-001/)).toBeVisible()

  await page.getByLabel('Torque ajustado o posición de ajuste · Al llegar').fill('pos 3')
  await page.getByLabel('Torque medido · Al llegar · Lectura').fill('10')
  await page.getByLabel('Torque medido · Al llegar · Lectura').press('Enter')
  await page.getByLabel('Torque medido · Al llegar · Lectura').fill('12')
  await page.getByLabel('Torque medido · Al llegar · Lectura').press('Enter')
  await expect(page.getByText('Promedio: 11 lbf·in')).toBeVisible()
  await page.getByRole('button', { name: /Copiar ajustes de llegada/ }).click()
  await expect(page.getByLabel('Torque ajustado o posición de ajuste · Al salir')).toHaveValue('pos 3')
  await expect(page.getByText('Promedio: 11 lbf·in')).toHaveCount(1) // measured torque not copied
  await page.getByLabel('Torque ajustado o posición de ajuste · Al salir').fill('pos 4')
  await expect(page.getByText('Diferente a la llegada', { exact: true })).toBeVisible()
  await expect(page.getByText('Falta el motivo de 1 diferencia.')).toBeVisible()
  await page.getByLabel('Motivo del cambio · Torque ajustado o posición de ajuste').fill('Ajuste por prueba demo')
  await expect(page.getByText(/Falta el motivo/)).toBeHidden()
  await page.getByRole('button', { name: 'Guardar ficha' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible()

  await page.getByRole('button', { name: /Agregar marcado/ }).click()
  await page.getByRole('dialog').getByLabel('Ubicación').fill('Cara frontal (demo)')
  await page.getByRole('dialog').getByLabel('Marca correcta (verificada)').check()
  await page.getByRole('dialog').getByLabel('Marca legible (verificada)').check()
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Verificado', { exact: true })).toBeVisible()

  const gallery = page.locator('section').filter({ has: page.getByRole('heading', { name: /^Fotos \(/ }) })
  await gallery.getByTestId('photo-gallery-input').setInputFiles({ name: 'demo.png', mimeType: 'image/png', buffer: PNG })
  await expect(gallery.getByRole('heading', { name: 'Fotos (1)' })).toBeVisible()
  await gallery.locator('ul button').first().click()
  await page.getByRole('button', { name: /Anotar/ }).click()
  const canvas = page.getByRole('dialog', { name: 'Anotar' }).locator('div.relative').first()
  const box = (await canvas.boundingBox())!
  await page.mouse.move(box.x + 5, box.y + 5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 5, box.y + box.height - 5)
  await page.mouse.up()
  await page.getByRole('dialog', { name: 'Anotar' }).getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('dialog', { name: 'Foto' }).getByRole('button', { name: 'Cerrar' }).click()
  await expect(gallery.locator('[data-annotated]')).toBeVisible()
})
