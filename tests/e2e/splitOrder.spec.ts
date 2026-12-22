import { expect, test, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test.describe.configure({ timeout: 90_000 })

const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
}
const KINDS = [['Cabezal', 'PK 775', '4'], ['Spindle', 'HSK-63', '2'], ['Gripper', 'GR-20', '4']] as const

async function order(page: Page, kinds: ReadonlyArray<readonly [string, string, string]>) {
  await page.goto('./#/work/new')
  await page.getByLabel('Número de orden').fill('104777')
  await page.getByLabel('Cliente', { exact: true }).fill('Niagara')
  for (const [i, [type, model, qty]] of kinds.entries()) {
    if (i) await page.getByRole('button', { name: 'Agregar otro tipo de pieza' }).click()
    const p = page.getByTestId('piece').nth(i)
    await p.getByRole('combobox', { name: 'Tipo' }).selectOption({ label: type })
    await p.getByLabel('Modelo', { exact: true }).fill(model)
    await p.getByLabel('Cantidad').fill(qty)
  }
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page).not.toHaveURL(/new$/)
}
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Separar orden' })
const piece = (page: Page, model: string) => dialog(page).getByRole('group', { name: model })

test('an order that was really two: the piece given another number leaves with its time running', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await order(page, [KINDS[0], KINDS[2]])
  await page.goto('./#/work/control')
  await page.getByTestId('sides').getByRole('button', { name: 'Gripper ×4' }).click()
  await page.getByRole('button', { name: /^Entrada: / }).click()
  await expect(page.getByRole('button', { name: /^Salida/ })).toBeVisible()
  await shot(page, '1-boton')

  await page.getByRole('button', { name: 'Separar orden' }).click()
  await expect(dialog(page).getByTestId('split-piece')).toHaveCount(2)
  await expect(dialog(page).getByRole('button', { name: 'Guardar' })).toBeDisabled()
  const field = piece(page, 'GR-20').getByLabel('Número de orden')
  await expect(field).toHaveValue('104777')
  await field.fill('1047')
  await dialog(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  await field.fill('104778')
  await expect(piece(page, 'GR-20')).toContainText('Queda aparte, como WO-104778.')
  await shot(page, '2-ventana')
  await dialog(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(dialog(page)).toBeHidden()

  // Same piece on screen, still punched in, now an order of its own.
  await expect(page.getByTestId('quick-count')).toHaveText(/\/2$/)
  await expect(page.getByLabel('Control rápido').getByText('WO-104778')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Salida/ })).toBeVisible()
  await expect(page.getByTestId('sides')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Separar orden' })).toHaveCount(0)
  await shot(page, '3-control')
  await page.goto('./#/admin/jobs')
  await expect(page.getByTestId('job-card')).toHaveCount(2)
  await expect(page.getByTestId('job-card').filter({ hasText: 'WO-104777' })).toContainText('PK 775')
  await expect(page.getByTestId('job-card').filter({ hasText: 'WO-104778' })).toContainText('GR-20')
  await shot(page, '4-lista')

  // Finished on its own, it can go to the lead without waiting for the other order.
  await page.getByTestId('job-card').filter({ hasText: 'WO-104778' }).click()
  await page.getByRole('button', { name: 'Terminar trabajo' }).first().click()
  await page.getByRole('dialog', { name: 'Terminar trabajo' }).getByRole('button', { name: 'Terminé todo el trabajo' }).click()
  const sent = page.getByRole('dialog', { name: 'Trabajo terminado' })
  await expect(sent).toContainText('GR-20')
  await expect(sent).not.toContainText('PK 775')
})

test('three pieces from the job page: two stay together, then each on its own order', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await order(page, KINDS)
  await page.goto('./#/admin/jobs')
  await page.getByTestId('job-card').getByRole('link', { name: /HSK-63/ }).click()
  await page.getByRole('button', { name: 'Separar orden' }).click()
  await expect(dialog(page).getByTestId('split-piece')).toHaveCount(3)
  await piece(page, 'GR-20').getByLabel('Número de orden').fill('104778')
  await piece(page, 'HSK-63').getByLabel('Número de orden').fill('104778')
  await expect(piece(page, 'HSK-63')).toContainText('Queda junto con')
  await shot(page, '5-tres-piezas')
  await dialog(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByTestId('sides').getByRole('button')).toHaveCount(2)
  await page.getByRole('button', { name: 'Separar orden' }).click()
  await expect(dialog(page).getByTestId('split-piece')).toHaveCount(2)
  await piece(page, 'GR-20').getByLabel('Número de orden').fill('104777')
  await expect(piece(page, 'GR-20')).toContainText('Ya tienes la orden WO-104777')
  await piece(page, 'GR-20').getByLabel('Número de orden').fill('104779')
  await dialog(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByTestId('sides')).toHaveCount(0)
  await page.goto('./#/admin/jobs')
  await expect(page.getByTestId('job-card')).toHaveCount(3)
})
