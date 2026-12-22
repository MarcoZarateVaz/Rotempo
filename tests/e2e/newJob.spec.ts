import { expect, test, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

/** With SHOTS=<folder>, pictures of each step for the changelog and the guide. */
const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return
  const ready = page.getByRole('button', { name: 'Cerrar', exact: true })
  if (await ready.isVisible()) await ready.click({ force: true }).catch(() => {})
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
}
const save = (page: Page) => page.getByRole('button', { name: 'Guardar', exact: true }).click()
const piece = (page: Page, n: number) => page.getByTestId('piece').nth(n - 1)
const model = (page: Page, n = 1) => piece(page, n).getByLabel('Modelo', { exact: true })
const options = (page: Page) => page.getByRole('listbox').getByRole('option')

/** A job of that type and model, without an order. */
async function add(page: Page, type: string, name: string) {
  await page.goto('./#/work/new')
  await piece(page, 1).getByRole('combobox', { name: 'Tipo' }).selectOption({ label: type })
  await model(page).fill(name)
  await save(page)
  await expect(page).not.toHaveURL(/new$/)
}

test('the model list opens whole, filters while typing, and creates a model only when none matches', async ({ page }) => {
  test.setTimeout(45_000)
  await completeSetup(page, { tech: 'Ana Técnica' })
  for (const m of ['PK 775', 'PK 870', 'VP-730']) await add(page, 'Cabezal', m)
  await add(page, 'Spindle', 'HSK-63')
  await page.goto('./#/work/new')
  await piece(page, 1).getByRole('combobox', { name: 'Tipo' }).selectOption({ label: 'Cabezal' })
  await model(page).click()
  await expect(options(page)).toHaveText(['PK 775', 'PK 870', 'VP-730']) // only this type's
  await shot(page, '1-lista-completa')
  await model(page).fill('pk')
  await expect(options(page)).toHaveText(['PK 775', 'PK 870', 'Crear «pk»'])
  await shot(page, '2-filtrando')
  await model(page).fill('pk77')
  await expect(options(page)).toHaveText(['PK 775', 'Crear «pk77»'])
  await options(page).first().click()
  await expect(model(page)).toHaveValue('PK 775')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  // Written another way it is the same one: nothing to create.
  await model(page).fill('pk-775')
  await expect(options(page)).toHaveText(['PK 775'])
  await model(page).fill('PK 990')
  await expect(options(page)).toHaveText(['Crear «PK 990»'])
  await shot(page, '3-crear-nuevo')
  await options(page).click()
  await expect(page.getByText('Es nuevo: se agrega')).toBeVisible()
  await save(page)
  await expect(page).not.toHaveURL(/new$/)
  await page.goto('./#/work/new')
  await piece(page, 1).getByRole('combobox', { name: 'Tipo' }).selectOption({ label: 'Cabezal' })
  await model(page).focus()
  await expect(options(page)).toHaveCount(4)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(model(page)).toHaveValue('PK 775')
  await expect(page).toHaveURL(/new$/)
})

test('4 grippers and 4 heads without an order are two jobs, and the order added later goes to both', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Cliente', { exact: true }).fill('Niagara')
  await piece(page, 1).getByRole('combobox', { name: 'Tipo' }).selectOption({ label: 'Gripper' })
  await model(page).fill('GR-20')
  await piece(page, 1).getByLabel('Cantidad').fill('4')
  await page.getByRole('button', { name: 'Agregar otro tipo de pieza' }).click()
  // The same piece twice is not two jobs.
  await piece(page, 2).getByRole('combobox', { name: 'Tipo' }).selectOption({ label: 'Gripper' })
  await model(page, 2).fill('gr 20')
  await save(page)
  await expect(page.getByRole('alert')).toContainText('mismo tipo y modelo')
  await piece(page, 2).getByRole('combobox', { name: 'Tipo' }).selectOption({ label: 'Cabezal' })
  await model(page, 2).fill('PK 775')
  await piece(page, 2).getByLabel('Cantidad').fill('4')
  await piece(page, 1).evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 130))
  await shot(page, '4-dos-piezas')
  await save(page)
  await expect(page).toHaveURL(/#\/admin\/jobs$/)
  await expect(page.getByRole('main').getByText('Sin número de orden')).toHaveCount(1) // one card with both
  await shot(page, '5-dos-trabajos')

  await page.getByRole('main').getByRole('link', { name: /PK 775/ }).click()
  await page.getByRole('button', { name: 'Agregar orden' }).click()
  const dlg = page.getByRole('dialog', { name: 'Agregar orden' })
  await expect(dlg.getByTestId('order-followers')).toContainText('GR-20')
  await dlg.getByLabel('Número de orden').fill('12')
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  await expect(dlg.getByRole('alert')).toContainText('6 números')
  await dlg.getByLabel('Número de orden').fill('104777')
  await shot(page, '6-agregar-orden')
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  await expect(dlg).toBeHidden()
  await page.goto('./#/admin/jobs')
  await expect(page.getByRole('main').getByText('WO-104777')).toHaveCount(1)
  await expect(page.getByTestId('job-card').getByRole('link')).toHaveCount(2)
})

test('quick control: a job without its order says so and takes it there', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await add(page, 'Cabezal', 'PK 775')
  await page.goto('./#/work/control')
  await expect(page.getByText('Sin número de orden')).toBeVisible()
  await shot(page, '7-control-rapido')
  await page.getByRole('button', { name: 'Agregar orden' }).click()
  await page.getByRole('dialog').getByLabel('Número de orden').fill('104778')
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('link', { name: /WO-104778/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Agregar orden' })).toHaveCount(0)
})

test('the lead joins a job that got its order later with the one already there', async ({ page }) => {
  await completeSetup(page)
  await add(page, 'Cabezal', 'PK 775')
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill('104779')
  await piece(page, 1).getByRole('combobox', { name: 'Tipo' }).selectOption({ label: 'Cabezal' })
  await model(page).fill('PK 775')
  await save(page)
  await expect(page).not.toHaveURL(/new$/)
  await expect(page.getByTestId('same-work')).toHaveCount(0)
  await page.goto('./#/admin/jobs')
  await page.getByRole('main').getByRole('link', { name: /Sin número de orden/ }).click()
  await page.getByRole('button', { name: 'Agregar orden' }).click()
  await page.getByRole('dialog').getByLabel('Número de orden').fill('104779')
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByTestId('same-work')).toContainText('misma orden y modelo')
  await shot(page, '8-unir')
  await page.getByRole('button', { name: 'Unir con este' }).click()
  await page.getByRole('dialog', { name: '¿Unir los dos trabajos?' }).getByRole('button', { name: 'Unir' }).click()
  await expect(page.getByText('Trabajos unidos.')).toBeVisible()
  await page.goto('./#/admin/jobs')
  await expect(page.getByRole('main').getByText('WO-104779')).toHaveCount(1)
})

test('the WO- of the order field is easy to read in both themes', async ({ page }) => {
  await completeSetup(page, { tech: 'Ana Técnica' })
  await page.goto('./#/work/new')
  const prefix = page.getByText('WO-', { exact: true })
  await expect(prefix).toBeVisible()
  for (const theme of ['light', 'dark']) {
    await page.evaluate((v) => { document.documentElement.dataset.theme = v }, theme)
    await page.waitForTimeout(400) // the colours fade from one theme to the other
    const contrast = await prefix.evaluate((el) => {
      const luminance = (color: string) => {
        const [r, g, b] = color.match(/[\d.]+/g)!.slice(0, 3).map((n) => {
          const c = Number(n) / 255
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const { color, backgroundColor } = getComputedStyle(el)
      const [dark, light] = [luminance(color), luminance(backgroundColor)].sort((a, b) => a - b)
      return (light + 0.05) / (dark + 0.05)
    })
    expect(contrast, theme).toBeGreaterThan(7)
    if (process.env.SHOTS) await prefix.locator('xpath=ancestor::label').screenshot({ path: `${process.env.SHOTS}/wo-${theme}.png` })
  }
})
