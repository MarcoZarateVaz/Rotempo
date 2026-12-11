import { expect, test, type Locator, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

// 40×30 gray PNG: big enough to draw on.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAJ0lEQVR4nO3NMQEAAAwCIKMb3RjbAQVIj0QsFovFYrFYLBaLxX/jAbISCGrs/it7AAAAAElFTkSuQmCC', 'base64')

async function drag(page: Page, canvas: Locator, from: [number, number], to: [number, number]) {
  const b = (await canvas.boundingBox())!
  await page.mouse.move(b.x + b.width * from[0], b.y + b.height * from[1])
  await page.mouse.down()
  for (let i = 1; i <= 5; i++) await page.mouse.move(b.x + b.width * (from[0] + ((to[0] - from[0]) * i) / 5), b.y + b.height * (from[1] + ((to[1] - from[1]) * i) / 5))
  await page.mouse.up()
}

test('a new photo can be marked up (pen, arrow, circle, box, text) before it is saved', async ({ page }) => {
  test.setTimeout(60_000)
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  const card = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  await card.getByRole('button', { name: 'Foto general del trabajo' }).click()
  const picker = page.getByRole('dialog', { name: 'Foto general del trabajo' }).or(page.getByRole('dialog', { name: 'Foto de la etapa actual' }))
  await picker.getByTestId('photo-camera-input').setInputFiles({ name: 'part.png', mimeType: 'image/png', buffer: PNG })
  const preview = page.getByRole('dialog', { name: '¿Usar esta foto?' })
  await preview.getByRole('button', { name: 'Marcar o escribir en la foto' }).click()

  const editor = page.getByRole('dialog', { name: 'Marcar la foto' })
  const canvas = editor.getByTestId('editor-canvas')
  await expect(canvas).toBeVisible()
  await drag(page, canvas, [0.1, 0.8], [0.3, 0.6]) // pen (default)
  await editor.getByRole('button', { name: 'Flecha' }).click()
  await editor.getByRole('button', { name: 'Rojo' }).click()
  await drag(page, canvas, [0.2, 0.2], [0.5, 0.5])
  await editor.getByRole('button', { name: 'Círculo' }).click()
  await drag(page, canvas, [0.5, 0.4], [0.8, 0.7])
  await editor.getByRole('button', { name: 'Cuadro' }).click()
  await editor.getByRole('button', { name: 'Grueso' }).click()
  await drag(page, canvas, [0.6, 0.1], [0.9, 0.3])
  // Undo and redo the box.
  await editor.getByRole('button', { name: 'Deshacer' }).click()
  await editor.getByRole('button', { name: 'Rehacer' }).click()
  // A tap without dragging draws nothing.
  await editor.getByRole('button', { name: 'Flecha' }).click()
  await drag(page, canvas, [0.4, 0.4], [0.4, 0.4])
  await editor.getByRole('button', { name: 'Texto' }).click()
  await canvas.click({ position: { x: 10, y: 10 } })
  await editor.getByTestId('editor-text').fill('Desgaste aquí')
  await editor.getByRole('button', { name: 'Poner texto' }).click()
  await expect(canvas.locator('svg text')).toHaveText('Desgaste aquí')
  await editor.getByRole('button', { name: 'Guardar' }).click()
  await expect(editor).toBeHidden()

  // The marks show on the preview and the button now says so.
  await expect(preview.locator('svg[data-shapes="5"]')).toBeVisible()
  await expect(preview.getByRole('button', { name: 'Editar marcas' })).toBeVisible()
  // Reopening and cancelling with changes asks first; discarding keeps what was saved.
  await preview.getByRole('button', { name: 'Editar marcas' }).click()
  await page.getByRole('button', { name: 'Borrar anotaciones' }).click()
  await page.getByRole('dialog', { name: 'Marcar la foto' }).getByRole('button', { name: 'Cancelar' }).click()
  await page.getByRole('dialog', { name: '¿Descartar las marcas?' }).getByRole('button', { name: 'Descartar' }).click()
  await expect(preview.locator('svg[data-shapes="5"]')).toBeVisible()

  await preview.getByRole('button', { name: 'Confirmar' }).click()
  await expect(preview).toBeHidden()
  const saved = await page.evaluate(async () => {
    const req = indexedDB.open('rotempo')
    await new Promise((r) => (req.onsuccess = r))
    const get = req.result.transaction('photos').objectStore('photos').getAll()
    await new Promise((r) => (get.onsuccess = r))
    return (get.result as Array<{ shapes: Array<{ kind: string; color: string; text?: string }> }>).map((p) => p.shapes.map((s) => s.kind + (s.text ? `:${s.text}` : '')))
  })
  expect(saved).toEqual([['pen', 'arrow', 'ellipse', 'rect', 'text:Desgaste aquí']])
})
