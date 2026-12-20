import { expect, test } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test("a technician's phone punches only its owner, in one tap per stage", async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await expect(page.getByText('Hola, Ana Técnica')).toBeVisible()
  // No list of people to pick from, and no link to manage them.
  await expect(page.getByRole('combobox', { name: 'Persona' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Administrar personal' })).toHaveCount(0)

  // The technician creates the job.
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill('OT-TEC-1')
  await page.getByLabel('Modelo nuevo').fill('Modelo Técnico')
  await page.getByRole('button', { name: 'Guardar' }).click()
  const card = page.getByRole('listitem').filter({ hasText: 'OT-TEC-1' }).first()
  await expect(card).toBeVisible()

  // One tap: in, on the first stage. No dialog.
  await card.getByRole('button', { name: /^Entrada: / }).first().click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Trabajando').first()).toBeVisible()
  await expect(card.getByText('Ana Técnica', { exact: true })).toBeVisible()

  // One tap: out, from the top card.
  await page.getByRole('button', { name: 'Salida: Ana Técnica' }).click()
  await expect(page.getByText(/Fuera · Toca Entrada/)).toBeVisible()

  // The Jobs side shows only jobs, hours and settings.
  await page.getByRole('link', { name: 'Trabajos' }).first().click()
  await expect(page).toHaveURL(/#\/admin\/jobs$/)
  const nav = page.getByRole('navigation', { name: 'Administración' })
  await expect(nav.getByRole('link')).toHaveCount(3)
  await page.goto('./#/admin/health')
  await expect(page).toHaveURL(/#\/admin\/jobs$/)

  // Settings says who uses the phone.
  await page.goto('./#/admin/settings')
  await expect(page.getByText('Técnico: Ana Técnica')).toBeVisible()
})
