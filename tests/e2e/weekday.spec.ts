import { expect, test } from '@playwright/test'
import { completeSetup, punchIn } from './helpers.ts'

const SHOTS = process.env.SHOTS_DIR

// The phone's date/time picker never shows the day of the week, so every date field does.
test('date and date-time fields show the day of the week', async ({ page }, info) => {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  await punchIn(page, 'Técnico Demo A')
  const job = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  await job.getByRole('listitem').first().getByRole('button', { name: /^Salida: / }).click()
  const dlg = page.getByRole('dialog')
  const field = dlg.locator('input[type="datetime-local"]')
  await field.fill('2026-12-11T14:00')
  const hint = dlg.getByTestId('weekday-hint')
  await expect(hint).toContainText('Viernes')
  await expect(hint).toContainText('11 dic 2026')
  if (SHOTS && info.project.name === 'phone') await page.screenshot({ path: `${SHOTS}/1-salida.png` })
  await field.fill('2026-12-07T06:30')
  await expect(hint).toContainText('Lunes')
  await dlg.getByRole('button', { name: 'Cancelar' }).click()

  // A plain date field (holidays in Settings) too.
  await page.goto('./#/admin/settings/schedule')
  const card = page.locator('section[aria-labelledby="work-h"]')
  const holiday = card.locator('input[type="date"]')
  await page.getByRole('heading', { name: 'Días festivos, PTO y cierres' }).click()
  await holiday.fill('2026-12-25')
  await expect(card.getByTestId('weekday-hint')).toContainText('Viernes')
  if (SHOTS && info.project.name === 'phone') {
    await holiday.scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${SHOTS}/2-feriado.png` })
  }
})
