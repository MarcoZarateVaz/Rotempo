import { expect, test } from '@playwright/test'
import { completeSetup, PIN, typePin } from './helpers.ts'

test('deleting a job asks for the PIN, the trash restores it and deletes it forever with the PIN', async ({ page }) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/admin/jobs')
  await expect(page.getByRole('link', { name: 'Papelera (0)' })).toBeVisible()
  // Job cards link to #/admin/jobs/<uuid>.
  const cards = page.locator('main li a[href*="/admin/jobs/"]').filter({ hasNot: page.locator('[href$="/new"], [href$="/trash"]') })
  const first = cards.first()
  // Wait for the names (type · model) to load: until then a card can read just "—".
  await expect(first.getByTestId('job-card-title')).toHaveText(/\w/)
  const title = (await first.getByTestId('job-card-title').textContent())!.trim()
  const before = await cards.count()
  await first.click()
  await expect(page).toHaveURL(/#\/admin\/jobs\/[0-9a-f-]+$/)
  const jobUrl = page.url()

  // Delete: wrong PIN keeps the job, the right one sends it to the trash.
  await page.getByText('Más', { exact: true }).click()
  await page.getByRole('button', { name: 'Borrar', exact: true }).click()
  const dlg = page.getByRole('dialog', { name: 'Borrar trabajo' })
  await expect(dlg.getByText('se va a la papelera')).toBeVisible()
  await typePin(page, '0000')
  await expect(dlg.getByText('PIN incorrecto (1 intento)')).toBeVisible()
  await typePin(page, PIN)
  await expect(page).toHaveURL(/#\/admin\/jobs$/)
  await expect(cards).toHaveCount(before - 1)

  // Trash: restore brings it back.
  await page.getByRole('link', { name: 'Papelera (1)' }).click()
  await expect(page.getByRole('heading', { name: 'Papelera' })).toBeVisible()
  await expect(page.getByText(title, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: `Restaurar: ${title}` }).click()
  await expect(page).toHaveURL(jobUrl)
  await expect(page.getByText('No se encontró el trabajo.')).toHaveCount(0)

  // Delete again and erase it for good (asks for the PIN, cancel first).
  await page.getByText('Más', { exact: true }).click()
  await page.getByRole('button', { name: 'Borrar', exact: true }).click()
  await typePin(page, PIN)
  await expect(page).toHaveURL(/#\/admin\/jobs$/)
  await page.getByRole('link', { name: 'Papelera (1)' }).click()
  await page.getByRole('button', { name: `Borrar para siempre: ${title}` }).click()
  const purge = page.getByRole('dialog', { name: 'Borrar para siempre' })
  await purge.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByText(title, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: `Borrar para siempre: ${title}` }).click()
  await typePin(page, PIN)
  await expect(page.getByText('La papelera está vacía.')).toBeVisible()
  await page.goto(jobUrl)
  await expect(page.getByText('No se encontró el trabajo.')).toBeVisible()
})
