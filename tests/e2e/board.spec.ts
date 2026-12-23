import { expect, test } from '@playwright/test'
import { completeSetup, jobMenu, pickJob, unlockIfNeeded } from './helpers.ts'

const p = (n: number) => String(n).padStart(2, '0')
const input = (d: Date) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`

test('creates a job from the board without going to Admin, and duplicates it', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await expect(page).toHaveURL(/#\/work\/new$/)
  await expect(page.getByLabel('Estado')).toHaveCount(0)
  await page.getByLabel('Número de orden').fill('100122')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL(/#\/work$/)
  const card = page.getByRole('listitem').filter({ hasText: 'WO-100122' })
  await expect(card).toBeVisible()

  // Duplicate from the job page: same type and model, new order number.
  await card.getByRole('link').first().click()
  await jobMenu(page, 'Duplicar')
  await expect(page.getByRole('heading', { name: 'Nuevo trabajo (copia)' })).toBeVisible()
  await expect(page.getByLabel('Número de orden')).toHaveValue('')
  await page.getByLabel('Número de orden').fill('100133')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText(/WO-100133/).first()).toBeVisible()
})

test('shows the backup reminder and who has been punched in since yesterday, without an estimate bar', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  const job = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  // The estimate bar was dropped from the board (2026-12): it did not change what the lead does.
  await expect(job.getByText(/de ~.* estimadas/)).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: /respaldo/ })).toBeVisible()
  // The reminder opens the backup right there (data only by default).
  await page.getByRole('button', { name: 'Hacer respaldo' }).click()
  const bk = page.getByRole('dialog', { name: 'Crear respaldo cifrado' })
  await expect(bk.getByText('Solo datos (sin fotos)')).toBeVisible()
  await bk.getByRole('button', { name: 'Cancelar' }).click()
  await expect(bk).toHaveCount(0)

  await page.getByRole('combobox', { name: 'Persona' }).selectOption({ label: 'Técnico Demo A' })
  await page.getByRole('button', { name: 'Entrada: Técnico Demo A' }).click()
  const dlg = page.getByRole('dialog')
  await pickJob(dlg)
  // Yesterday at 10:00.
  const y = new Date()
  y.setDate(y.getDate() - 1)
  y.setHours(10, 0, 0, 0)
  await dlg.getByLabel('Hora de entrada').fill(input(y))
  await dlg.getByRole('button', { name: 'Entrada' }).click()
  await expect(dlg).toBeHidden()
  await expect(job.getByText(/Técnico Demo A · marcado desde ayer/)).toBeVisible()
})

test('holidays and closures in the work schedule', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/settings/schedule')
  // Closed at first; it stays open once opened.
  await expect(page.getByLabel('Fecha', { exact: true })).toBeHidden()
  await page.getByRole('heading', { name: 'Días festivos, PTO y cierres' }).click()
  // Open, the long names still fit in the card.
  expect(await page.locator('section[aria-labelledby="work-h"]').evaluate((e) => e.getBoundingClientRect().right <= document.documentElement.clientWidth)).toBe(true)
  await page.getByLabel('Fecha', { exact: true }).fill('2027-12-27')
  await page.getByRole('button', { name: 'Agregar día' }).click()
  // It asks why: PTO with one tap, or anything else.
  const why = page.getByRole('dialog', { name: '¿Por qué es día libre?' })
  await why.getByRole('button', { name: 'PTO' }).click()
  await expect(why.getByLabel('Motivo')).toHaveValue('PTO')
  await why.getByRole('button', { name: 'Guardar' }).click()
  await expect(why).toBeHidden()
  await page.getByRole('button', { name: /^Cambiar motivo: .*27 (de )?dic (de )?2027 · PTO$/ }).click()
  await why.getByLabel('Motivo').fill('Cita médica')
  await why.getByRole('button', { name: 'Guardar' }).click()
  const chip = page.getByRole('button', { name: /^Borrar: .*27 (de )?dic (de )?2027 · Cita médica$/ })
  await expect(chip).toBeVisible()
  // The company's own days are there from the start, with their name.
  const christmas = page.getByRole('button', { name: /^Borrar: .*25 (de )?dic (de )?2027 · Navidad/ })
  await expect(christmas).toBeVisible()
  await christmas.click()
  await expect(christmas).toHaveCount(0) // saved before the reload
  await page.reload()
  await unlockIfNeeded(page)
  await expect(chip).toBeVisible()
  await expect(christmas).toHaveCount(0)
  await chip.click()
  await expect(chip).toHaveCount(0)
  await page.getByRole('heading', { name: 'Días festivos, PTO y cierres' }).click()
  await expect(page.getByLabel('Fecha', { exact: true })).toBeHidden()
})

test('a photo taken from the board is confirmed with its comment before it is saved', async ({ page }) => {
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64')
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  const card = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  await card.getByRole('button', { name: 'Foto general del trabajo' }).click()
  const picker = page.getByRole('dialog', { name: 'Foto general del trabajo' }).or(page.getByRole('dialog', { name: 'Foto de la etapa actual' }))
  await page.getByTestId('photo-camera-input').setInputFiles({ name: 'board.png', mimeType: 'image/png', buffer: PNG })
  const preview = page.getByRole('dialog', { name: '¿Usar esta foto?' })
  await preview.getByRole('textbox', { name: 'Comentario' }).fill('Llegó así (demo)')
  await preview.getByRole('button', { name: 'Confirmar' }).click()
  await expect(preview).toBeHidden()
  await expect(picker).toBeHidden()
  const saved = await page.evaluate(async () => {
    const req = indexedDB.open('rotempo')
    await new Promise((r) => (req.onsuccess = r))
    const get = req.result.transaction('photos').objectStore('photos').getAll()
    await new Promise((r) => (get.onsuccess = r))
    return (get.result as Array<{ caption?: string }>).map((p) => p.caption)
  })
  expect(saved).toEqual(['Llegó así (demo)'])
})
