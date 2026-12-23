import { expect, test, type Page } from '@playwright/test'
import { completeSetup, openPdf, openSection, unlockIfNeeded } from './helpers.ts'

const newJob = async (page: Page, order: string, type: string) => {
  await page.goto('./#/admin/jobs/new')
  await page.getByLabel('Número de orden').fill(order)
  const select = page.getByRole('combobox', { name: 'Tipo' })
  await expect(select).not.toHaveValue('') // the first type is picked once the list loads
  await select.selectOption({ label: type })
  await page.getByLabel('Modelo', { exact: true }).fill('GR-80')
  for (let i = 1; i < 4; i++) await page.getByRole('button', { name: 'Uno más' }).click()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('heading', { name: 'Grasa' })).toBeVisible()
}

/** A photo from the "gallery", drawn by the browser so it has a real size. */
const picture = async (page: Page) => Buffer.from(await page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 400; c.height = 300
  const g = c.getContext('2d')!; g.fillStyle = '#789'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#fff'; g.fillRect(170, 40, 60, 220)
  return c.toDataURL('image/jpeg').split(',')[1]!
}), 'base64')

test('grippers: a measurement with its photo, another one added, and the next job of the model starts with them', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page)
  await newJob(page, '100200', 'Gripper')
  const panel = page.locator('section', { has: page.getByRole('heading', { name: 'Medidas al llegar', exact: true }) }).last()
  await expect(panel.locator('xpath=preceding-sibling::*[1]')).toContainText('Etapas')
  await expect(panel.getByText('Faltan 4 de 4')).toBeVisible()
  await openSection(page, 'Medidas al llegar')
  const first = page.getByRole('region', { name: 'Punta a collar' })

  // One box after another, without stopping: the first save must not take the focus or lose anything.
  await first.getByLabel('Gripper 1 (mm)').click()
  for (const v of ['51.4', '51,2', '51.55', '51.3']) { await page.keyboard.type(v); await page.keyboard.press('Tab') }
  await expect(panel.getByText('4 de 4', { exact: true })).toBeVisible()
  await expect(first.getByLabel('Gripper 2 (mm)')).toHaveValue('51.2')
  // Something that is not a number is not saved, and says so.
  await first.getByLabel('Gripper 4 (mm)').fill('5l.3')
  await first.getByLabel('Gripper 1 (mm)').click()
  await expect(first.getByRole('alert')).toHaveText(/solo el número/)
  await first.getByLabel('Gripper 4 (mm)').fill('51.3')

  // The reference photo opens the camera of the app.
  await first.getByRole('button', { name: /Tomar foto de referencia/ }).click()
  await page.getByRole('dialog', { name: 'Punta a collar' }).getByTestId('camera-shoot').click()
  await page.getByRole('dialog', { name: '¿Usar esta foto?' }).getByRole('button', { name: 'Confirmar' }).click()
  await expect(first.getByRole('button', { name: 'Ver la foto de Punta a collar' })).toBeVisible()

  // Another one, with its photo.
  await panel.getByRole('button', { name: 'Agregar otra medida' }).click()
  const dlg = page.getByRole('dialog', { name: 'Nueva medida' })
  await expect(dlg.getByLabel('Nombre')).toHaveValue('Medida 2')
  await dlg.getByTestId('photo-gallery-input').setInputFiles({ name: 'g.jpg', mimeType: 'image/jpeg', buffer: await picture(page) })
  await page.getByRole('dialog', { name: '¿Usar esta foto?' }).getByRole('button', { name: 'Confirmar' }).click()
  await expect(dlg.getByRole('img', { name: 'Foto de referencia' })).toBeVisible()
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  const second = page.getByRole('region', { name: 'Medida 2' })
  await expect(second.getByRole('button', { name: 'Ver la foto de Medida 2' })).toBeVisible()
  await expect(panel.getByText('Faltan 4 de 4')).toBeVisible()
  await second.getByRole('button', { name: 'Cambiar Medida 2' }).click()
  await page.getByRole('dialog', { name: 'Cambiar medida' }).getByLabel('Nombre').fill('Largo del resorte')
  await page.getByRole('dialog', { name: 'Cambiar medida' }).getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('region', { name: 'Largo del resorte' }).getByLabel('Gripper 1 (mm)').fill('30')
  await first.getByLabel('Gripper 1 (mm)').click()
  // Reference photos are not mixed with the job's photos.
  await expect(page.locator('summary', { has: page.getByRole('heading', { name: 'Fotos', exact: true }) })).toContainText('Ninguna')

  await page.waitForTimeout(300)
  await page.reload()
  await unlockIfNeeded(page)
  await expect(first.getByLabel('Gripper 3 (mm)')).toHaveValue('51.55')
  await expect(page.getByRole('region', { name: 'Largo del resorte' }).getByLabel('Gripper 1 (mm)')).toHaveValue('30')
  if (process.env.SHOT) { await panel.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT}/panel.png`, fullPage: true }) }

  await openPdf(page)
  await page.getByRole('link', { name: /^Más opciones del PDF/ }).click()
  await page.getByLabel('Idioma del reporte').selectOption('es')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Descargar PDF/ }).first().click()
  const { copyFile, readFile } = await import('node:fs/promises')
  const path = (await (await download).path())!
  if (process.env.SHOT) await copyFile(path, `${process.env.SHOT}/medidas.pdf`)
  const text = (await readFile(path)).toString('latin1')
  for (const s of ['Medidas al llegar', 'Punta a collar', 'Largo del resorte', '51.55']) expect(text).toContain(s)

  // Same model, another order: same measurements and photos, no numbers.
  await newJob(page, '100201', 'Gripper')
  await expect(first.getByRole('button', { name: 'Ver la foto de Punta a collar' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Largo del resorte' })).toBeVisible()
  await expect(first.getByLabel('Gripper 1 (mm)')).toHaveValue('')
  // Deleting one asks first.
  await page.getByRole('button', { name: 'Cambiar Largo del resorte' }).click()
  await page.getByRole('dialog', { name: 'Cambiar medida' }).getByRole('button', { name: 'Borrar medida' }).click()
  await page.getByRole('dialog', { name: 'Borrar medida' }).getByRole('button', { name: 'Borrar', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Largo del resorte' })).toHaveCount(0)
  await expect(first).toBeVisible()
})

test('heads: measurements only when added, with a small button in "Cómo llegaron"', async ({ page }) => {
  test.setTimeout(60_000)
  await completeSetup(page)
  await newJob(page, '100202', 'Cabezal')
  const section = page.getByRole('heading', { name: 'Medidas al llegar', exact: true })
  await expect(section).toHaveCount(0)
  await openSection(page, 'Cómo llegaron')
  const add = page.getByRole('button', { name: 'Agregar medidas' })
  await add.click()
  const dlg = page.getByRole('dialog', { name: 'Nueva medida' })
  await dlg.getByRole('button', { name: 'Cancelar' }).click()
  await expect(section).toHaveCount(0)
  await add.click()
  await dlg.getByLabel('Nombre').fill('Altura')
  await dlg.getByTestId('photo-gallery-input').setInputFiles({ name: 'g.jpg', mimeType: 'image/jpeg', buffer: await picture(page) })
  await page.getByRole('dialog', { name: '¿Usar esta foto?' }).getByRole('button', { name: 'Confirmar' }).click()
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/head-dialog.png` })
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  await expect(section).toBeVisible()
  await expect(add).toHaveCount(0)
  const measure = page.getByRole('region', { name: 'Altura' })
  await expect(measure.getByRole('button', { name: 'Ver la foto de Altura' })).toBeVisible()
  await measure.getByLabel('Cabezal 2 (mm)').fill('12.5')
  await measure.getByLabel('Cabezal 1 (mm)').click()
  await expect(measure.getByLabel('Cabezal 2 (mm)')).toHaveValue('12.5')

  // The same model has it too; deleted there, the section goes and the button is back.
  await newJob(page, '100203', 'Cabezal')
  await expect(measure).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar Altura' }).click()
  await page.getByRole('dialog', { name: 'Cambiar medida' }).getByRole('button', { name: 'Borrar medida' }).click()
  await page.getByRole('dialog', { name: 'Borrar medida' }).getByRole('button', { name: 'Borrar', exact: true }).click()
  await expect(section).toHaveCount(0)
  await expect(add).toBeVisible()
  if (process.env.SHOT) { await add.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT}/head-button.png` }) }
  // And the next one is not asked for it again.
  await newJob(page, '100204', 'Cabezal')
  await expect(section).toHaveCount(0)
})
