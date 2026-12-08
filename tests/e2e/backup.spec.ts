import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { completeSetup, unlockIfNeeded } from './helpers.ts'

test('creates an encrypted backup and restores it completely on a fresh device', async ({ page, browser }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  await page.getByLabel('Estado').selectOption('')
  await expect(page.getByText(/^[1-9]\d* trabajos$/)).toBeVisible()
  const count = await page.getByText(/^\d+ trabajos$/).textContent()
  await page.goto('./#/admin/settings')
  await page.getByRole('button', { name: 'Crear respaldo' }).first().click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('Contraseña del respaldo').fill('clave-de-prueba-1')
  await dlg.getByLabel('Repite la contraseña').fill('clave-de-prueba-1')
  const [download] = await Promise.all([page.waitForEvent('download'), dlg.getByRole('button', { name: 'Crear respaldo' }).click()])
  const path = await download.path()
  const bytes = readFileSync(path)
  expect(bytes.subarray(0, 8).toString()).toBe('ROTEMPO1')
  expect(bytes.includes(Buffer.from('Cliente A'))).toBe(false) // encrypted

  // A second "device": new browser context with empty storage.
  const ctx2 = await browser.newContext()
  const p2 = await ctx2.newPage()
  await completeSetup(p2)
  await p2.goto('./#/admin/settings')
  await p2.getByRole('button', { name: 'Importar respaldo' }).click()
  const d2 = p2.getByRole('dialog')
  await d2.getByLabel('Archivo de respaldo (.rtbk)').setInputFiles(path)
  await d2.getByLabel('Contraseña del respaldo').fill('mala')
  await d2.getByRole('button', { name: 'Abrir' }).click()
  await expect(d2.getByText('Contraseña incorrecta o archivo dañado.')).toBeVisible()
  await d2.getByLabel('Contraseña del respaldo').fill('clave-de-prueba-1')
  await d2.getByRole('button', { name: 'Abrir' }).click()
  await d2.getByLabel(/Reemplazar todo/).check()
  await Promise.all([p2.waitForEvent('load'), d2.getByRole('button', { name: 'Restaurar' }).click()])
  await unlockIfNeeded(p2)
  await p2.goto('./#/admin/jobs')
  await p2.getByLabel('Estado').selectOption('')
  await expect(p2.getByText(/^\d+ trabajos$/)).toHaveText(count!)
  await ctx2.close()
})
