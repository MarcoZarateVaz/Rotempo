import { expect, test, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test.describe.configure({ timeout: 90_000 })

/** With SHOTS=<folder>, pictures of each step for the changelog and the guide. */
const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return
  const ready = page.getByRole('button', { name: 'Cerrar', exact: true })
  if (await ready.isVisible()) await ready.click({ force: true }).catch(() => {})
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
}
const KINDS = [['Cabezal', 'PK 775', '4'], ['Spindle', 'HSK-63', '2'], ['Gripper', 'GR-20', '4']] as const

async function order(page: Page, kinds: ReadonlyArray<readonly [string, string, string]> = KINDS, wo = '104777') {
  await page.goto('./#/work/new')
  if (wo) await page.getByLabel('Número de orden').fill(wo)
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
const side = (page: Page, name: string) => page.getByTestId('sides').getByRole('button', { name })

test('one order with three kinds of piece is one card: each side has its stages and time, and it is sent once', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await order(page)
  await page.goto('./#/work')
  const card = page.getByTestId('order-card')
  await expect(card).toHaveCount(1)
  await expect(card).toContainText('Total de la orden')
  await expect(card.getByTestId('sides').getByRole('button')).toHaveCount(3)
  await shot(page, '6-mi-tiempo')

  await page.goto('./#/work/control')
  await expect(page.getByTestId('quick-count')).toHaveText('1/1')
  await side(page, 'Cabezal ×4').click()
  await page.getByRole('button', { name: /^Entrada: / }).click()
  // Outside the shift it asks about overtime first: the card follows the punch once it is in.
  await expect(page.getByRole('button', { name: /^Salida/ })).toBeVisible()
  await shot(page, '7-lado-cabezales')
  await side(page, 'Spindle ×2').click()
  await expect(side(page, 'Spindle ×2')).toHaveAttribute('aria-pressed', 'true')
  await expect(side(page, 'Cabezal ×4')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('quick-count')).toHaveText('1/1')
  await shot(page, '8-lado-spindles')

  // Jobs: one card, a row for each.
  await page.goto('./#/admin/jobs')
  const jobCard = page.getByTestId('job-card')
  await expect(jobCard).toHaveCount(1)
  await expect(jobCard.getByRole('link')).toHaveCount(3)
  await expect(jobCard).toContainText('Total de la orden')
  await shot(page, '9-lista')

  // Finish the three, one by one: it asks to send only after the last one.
  for (const [i, [, model]] of KINDS.entries()) {
    await page.goto('./#/admin/jobs')
    await jobCard.getByRole('link', { name: model }).click()
    await expect(page.getByTestId('sides').getByRole('button')).toHaveCount(3)
    if (!i) await shot(page, '10-detalle')
    await page.getByRole('button', { name: 'Terminar trabajo' }).first().click()
    await page.getByRole('dialog', { name: 'Terminar trabajo' }).getByRole('button', { name: 'Terminé todo el trabajo' }).click()
    const sent = page.getByRole('dialog', { name: 'Trabajo terminado' })
    if (i < 2) {
      await expect(page.getByTestId('sides').getByRole('button', { name: /Terminado/ })).toHaveCount(i + 1)
      await expect(sent).toBeHidden()
      if (i === 0) {
        await page.goto('./#/work/control')
        await side(page, 'Cabezal ×4').click()
        await expect(page.getByTestId('quick-side-done')).toContainText('Falta: Spindle ×2, Gripper ×4')
        await shot(page, '11-un-lado-terminado')
        await page.getByRole('button', { name: 'Seguir con Spindle ×2' }).click()
        await expect(page.getByTestId('quick-side-done')).toHaveCount(0)
        await expect(side(page, 'Spindle ×2')).toHaveAttribute('aria-pressed', 'true')
      }
    } else {
      for (const [, m] of KINDS) await expect(sent).toContainText(m)
      await sent.getByRole('button', { name: 'Después' }).click()
    }
  }
  await page.goto('./#/work')
  await expect(page.getByTestId('to-send')).toHaveCount(1)
  await page.goto('./#/work/control')
  const done = page.getByTestId('quick-to-send')
  for (const [, m] of KINDS) await expect(done).toContainText(m)
  await shot(page, '12-orden-terminada')
  const [file] = await Promise.all([page.waitForEvent('download'), done.getByRole('button', { name: 'Enviar al líder' }).click()])
  expect(file.suggestedFilename()).toContain('WO-104777')
  await expect(done).toHaveCount(0)
  await page.goto('./#/work')
  await expect(page.getByTestId('to-send')).toHaveCount(0)
})

test('without an order they share the card too, and a second job of that order joins it', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await order(page, KINDS.slice(0, 2), '')
  await page.goto('./#/work/control')
  await expect(page.getByTestId('sides').getByRole('button')).toHaveCount(2)
  await page.getByRole('button', { name: 'Agregar orden' }).click()
  const dlg = page.getByRole('dialog', { name: 'Agregar orden' })
  await dlg.getByLabel('Número de orden').fill('104778')
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  await expect(dlg).toBeHidden()
  await order(page, KINDS.slice(2), '104778')
  await page.goto('./#/work/control')
  await expect(page.getByTestId('sides').getByRole('button')).toHaveCount(3)
  await expect(page.getByTestId('quick-count')).toHaveText('1/1')
})

test('the whole order passes to another technician in one code', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await order(page)
  await page.goto('./#/work')
  await page.getByRole('button', { name: /^Pasar a un compañero/ }).click()
  const dlg = page.getByRole('dialog', { name: 'Pasar a un compañero' })
  await expect(dlg.getByTestId('handoff-qr')).toBeVisible()
  for (const [, m] of KINDS) await expect(dlg).toContainText(m)
})
