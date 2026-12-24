import { expect, test, type Locator, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

// 40×30 gray PNG: big enough to draw on.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAJ0lEQVR4nO3NMQEAAAwCIKMb3RjbAQVIj0QsFovFYrFYLBaLxX/jAbISCGrs/it7AAAAAElFTkSuQmCC', 'base64')

async function drag(page: Page, canvas: Locator, from: [number, number], to: [number, number]) {
  // The editor grows as it opens: a place measured before it is still is another one after.
  await canvas.evaluate((el) => Promise.all((el.closest('dialog')?.getAnimations() ?? []).map((a) => a.finished)))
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
  await page.getByTestId('photo-camera-input').setInputFiles({ name: 'part.png', mimeType: 'image/png', buffer: PNG })
  const preview = page.getByRole('dialog', { name: '¿Usar esta foto?' })
  await preview.getByRole('button', { name: 'Marcar o escribir en la foto' }).click()

  const editor = page.getByRole('dialog', { name: 'Editar foto' })
  const canvas = editor.getByTestId('editor-canvas')
  await expect(canvas).toBeVisible()
  await drag(page, canvas, [0.1, 0.8], [0.3, 0.6]) // pen (default)
  await editor.getByRole('button', { name: 'Formas' }).click()
  await editor.getByRole('button', { name: 'Color y grosor' }).click()
  await editor.getByRole('button', { name: 'Rojo' }).click()
  await drag(page, canvas, [0.2, 0.2], [0.5, 0.5])
  await editor.getByRole('button', { name: 'Círculo' }).click()
  await drag(page, canvas, [0.5, 0.4], [0.8, 0.7])
  await editor.getByRole('button', { name: 'Cuadro' }).click()
  await editor.getByRole('button', { name: 'Color y grosor' }).click()
  await editor.getByRole('slider', { name: 'Grosor' }).fill('77')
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
  await expect(preview.getByRole('button', { name: 'Editar foto' })).toBeVisible()
  // Reopening and cancelling with changes asks first; discarding keeps what was saved.
  await preview.getByRole('button', { name: 'Editar foto' }).click()
  await page.getByRole('button', { name: 'Borrar anotaciones' }).click()
  await page.getByRole('dialog', { name: 'Editar foto' }).getByRole('button', { name: 'Cancelar' }).click()
  await page.getByRole('dialog', { name: '¿Descartar los cambios?' }).getByRole('button', { name: 'Descartar' }).click()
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

async function openEditorOnNewPhoto(page: Page) {
  await completeSetup(page, { demo: true })
  await page.goto('./#/work')
  const card = page.getByRole('listitem').filter({ hasText: 'ORD-DEMO-100' })
  await card.getByRole('button', { name: 'Foto general del trabajo' }).click()
  const picker = page.getByRole('dialog', { name: 'Foto general del trabajo' }).or(page.getByRole('dialog', { name: 'Foto de la etapa actual' }))
  return picker
}

test('Photo goes straight to the camera, inside the app, so the app never leaves the screen and the photo is kept', async ({ page }) => {
  const picker = await openEditorOnNewPhoto(page)
  let chooser = false
  page.on('filechooser', () => { chooser = true })
  const cam = picker
  await expect(cam.getByTestId('camera-shoot')).toBeEnabled()
  await cam.getByTestId('camera-shoot').click()
  const preview = page.getByRole('dialog', { name: '¿Usar esta foto?' })
  await expect(preview.getByRole('img')).toBeVisible()
  expect(chooser).toBe(false)
  await preview.getByRole('button', { name: 'Confirmar' }).click()
  await expect(preview).toBeHidden()
  const n = await page.evaluate(async () => {
    const req = indexedDB.open('rotempo')
    await new Promise((r) => (req.onsuccess = r))
    const get = req.result.transaction('photos').objectStore('photos').getAll()
    await new Promise((r) => (get.onsuccess = r))
    return (get.result as Array<{ width: number }>).filter((p) => p.width > 0).length
  })
  expect(n).toBe(1)
})

test('Cancel while the photo is being taken keeps nothing', async ({ page }) => {
  // A slow camera: the photo arrives 1.5 s after Shoot.
  await page.addInitScript(() => {
    ;(window as unknown as { ImageCapture: unknown }).ImageCapture = class {
      takePhoto() { return new Promise<Blob>((r) => setTimeout(() => { const c = document.createElement('canvas'); c.width = 40; c.height = 30; c.toBlob((b) => r(b!), 'image/jpeg') }, 1500)) }
    }
  })
  const picker = await openEditorOnNewPhoto(page)
  const cam = picker
  await expect(cam.getByTestId('camera-shoot')).toBeEnabled()
  await cam.getByTestId('camera-shoot').click()
  await cam.getByRole('button', { name: 'Cancelar' }).click()
  await expect(cam).toBeHidden()
  await page.waitForTimeout(2000)
  await expect(page.getByRole('dialog', { name: '¿Usar esta foto?' })).toHaveCount(0)
})

test('a photo that fails to be taken can be tried again in the app', async ({ page }) => {
  // The first shot fails (no full-size photo and no frame); the next one works.
  await page.addInitScript(() => {
    let fails = 1
    ;(window as unknown as { ImageCapture: unknown }).ImageCapture = class { takePhoto() { return Promise.reject(new Error('busy')) } }
    const toBlob = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (cb, ...rest) { if (fails-- > 0) return cb(null); return toBlob.call(this, cb, ...rest) }
  })
  const picker = await openEditorOnNewPhoto(page)
  const cam = picker
  await expect(cam.getByTestId('camera-shoot')).toBeEnabled()
  await cam.getByTestId('camera-shoot').click()
  await expect(cam.getByRole('alert')).toHaveText(/No se pudo tomar la foto/)
  // The viewfinder stays and the button tries again; the phone camera is only an extra choice.
  await expect(cam.locator('video')).toBeVisible()
  await expect(cam.getByRole('button', { name: 'Usar la cámara del teléfono' })).toBeVisible()
  await cam.getByRole('button', { name: 'Intentar de nuevo' }).click()
  await expect(page.getByRole('dialog', { name: '¿Usar esta foto?' })).toBeVisible()
})

test('without camera access, the phone camera is offered instead', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'))
  })
  const picker = await openEditorOnNewPhoto(page)
  const cam = picker
  await expect(cam.getByRole('alert')).toHaveText(/permiso de cámara/)
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), cam.getByRole('button', { name: 'Usar la cámara del teléfono' }).click()])
  await chooser.setFiles({ name: 'part.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.getByRole('dialog', { name: '¿Usar esta foto?' })).toBeVisible()
})

test('a mark can be picked again to move it, recolor it, edit its text or delete it', async ({ page }) => {
  test.setTimeout(60_000)
  await openEditorOnNewPhoto(page)
  await page.getByTestId('photo-camera-input').setInputFiles({ name: 'part.png', mimeType: 'image/png', buffer: PNG })
  const preview = page.getByRole('dialog', { name: '¿Usar esta foto?' })
  await preview.getByRole('button', { name: 'Marcar o escribir en la foto' }).click()
  const editor = page.getByRole('dialog', { name: 'Editar foto' })
  const canvas = editor.getByTestId('editor-canvas')
  await editor.getByRole('button', { name: 'Formas' }).click()
  await editor.getByRole('button', { name: 'Cuadro' }).click()
  await drag(page, canvas, [0.1, 0.1], [0.3, 0.3])
  await editor.getByRole('button', { name: 'Texto' }).click()
  const b = (await canvas.boundingBox())!
  await canvas.click({ position: { x: b.width * 0.5, y: b.height * 0.8 } })
  await editor.getByTestId('editor-text').fill('Golpe')
  await editor.getByRole('button', { name: 'Poner texto' }).click()

  // Move: pick the box by its middle and drag it to the right.
  await editor.getByRole('button', { name: 'Mover' }).click()
  await drag(page, canvas, [0.2, 0.2], [0.6, 0.4])
  await expect(editor.getByTestId('editor-selection')).toBeVisible()
  const rect = canvas.locator('svg rect')
  expect(Number(await rect.getAttribute('x')) / 40).toBeGreaterThan(0.45)
  // Picked: a color applies to it.
  await editor.getByRole('button', { name: 'Color y grosor' }).click()
  await editor.getByRole('button', { name: 'Rojo' }).click()
  await expect(rect).toHaveAttribute('stroke', '#FF3B3B')
  // Undo puts the color back, then the position.
  await editor.getByRole('button', { name: 'Deshacer' }).click()
  await expect(rect).toHaveAttribute('stroke', '#FFC21A')
  await editor.getByRole('button', { name: 'Deshacer' }).click()
  expect(Number(await rect.getAttribute('x')) / 40).toBeLessThan(0.15)
  await editor.getByRole('button', { name: 'Rehacer' }).click()

  // Pick the text, change it, then delete the box.
  await canvas.click({ position: { x: b.width * 0.52, y: b.height * 0.8 } })
  await editor.getByRole('button', { name: 'Editar texto' }).click()
  await editor.getByTestId('editor-text').fill('Golpe fuerte')
  await editor.getByRole('button', { name: 'Cambiar' }).click()
  await expect(canvas.locator('svg text')).toHaveText('Golpe fuerte')
  // While a text is being edited the photo is still: tapping the box neither picks it nor
  // takes the edit, and there is no delete or undo that could lose what is typed.
  await canvas.click({ position: { x: b.width * 0.52, y: b.height * 0.8 } })
  await editor.getByRole('button', { name: 'Editar texto' }).click()
  await editor.getByTestId('editor-text').fill('Golpe arriba')
  await canvas.click({ position: { x: b.width * 0.6, y: b.height * 0.4 } })
  await expect(editor.getByRole('button', { name: 'Borrar esta marca' })).toHaveCount(0)
  await expect(editor.getByRole('button', { name: 'Deshacer' })).toBeDisabled()
  await editor.getByRole('button', { name: 'Cambiar' }).click()
  await expect(canvas.locator('svg text')).toHaveText('Golpe arriba')
  await expect(canvas.locator('svg rect')).toHaveCount(1)
  // A mark dragged past the edge stops at the edge, so it can be picked again.
  await drag(page, canvas, [0.6, 0.4], [1.4, 0.4])
  expect(Number(await rect.getAttribute('x')) + Number(await rect.getAttribute('width'))).toBeLessThanOrEqual(40.01)
  await drag(page, canvas, [0.95, 0.4], [0.6, 0.4])
  expect(Number(await rect.getAttribute('x')) / 40).toBeLessThan(0.8)
  await editor.getByRole('button', { name: 'Borrar esta marca' }).click()
  await expect(canvas.locator('svg rect')).toHaveCount(0)
  await expect(editor.getByTestId('editor-selection')).toHaveCount(0)
  await editor.getByTestId('editor-save').click()
  await expect(preview.locator('svg[data-shapes="1"]')).toBeVisible()
})

test('the gallery is inside the camera, and closing the camera leaves the photo for later', async ({ page }) => {
  const cam = await openEditorOnNewPhoto(page)
  await expect(cam.getByTestId('camera-shoot')).toBeVisible()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), cam.getByRole('button', { name: 'Galería' }).click()])
  await chooser.setFiles({ name: 'part.png', mimeType: 'image/png', buffer: PNG })
  const preview = page.getByRole('dialog', { name: '¿Usar esta foto?' })
  await expect(preview).toBeVisible()
  await expect(cam).toBeHidden()
  await preview.getByRole('button', { name: 'Cancelar' }).click()
  await expect(preview).toBeHidden()
  await expect(cam).toBeHidden()
})

test('a dimension takes its value in the middle, and each end can be moved on its own', async ({ page }) => {
  test.setTimeout(60_000)
  await openEditorOnNewPhoto(page)
  await page.getByTestId('photo-camera-input').setInputFiles({ name: 'part.png', mimeType: 'image/png', buffer: PNG })
  const preview = page.getByRole('dialog', { name: '¿Usar esta foto?' })
  await preview.getByRole('button', { name: 'Marcar o escribir en la foto' }).click()
  const editor = page.getByRole('dialog', { name: 'Editar foto' })
  const canvas = editor.getByTestId('editor-canvas')
  const line = canvas.locator('svg g[data-dim] line')
  const at = async (a: string) => Number(await line.getAttribute(a)) / (a.startsWith('x') ? 40 : 30)
  await editor.getByRole('button', { name: 'Cota' }).click()
  await drag(page, canvas, [0.1, 0.5], [0.7, 0.5])
  await expect(editor.getByTestId('editor-loupe')).toHaveCount(0)

  // Save without a value asks for it instead of dropping the line.
  await editor.getByTestId('editor-save').click()
  await expect(editor.getByTestId('editor-text')).toBeFocused()
  // An end can be adjusted before the value is typed; the magnifier shows while it moves.
  const b = (await canvas.boundingBox())!
  await page.mouse.move(b.x + b.width * 0.7, b.y + b.height * 0.5)
  await page.mouse.down()
  await expect(editor.getByTestId('editor-loupe')).toBeVisible()
  await page.mouse.move(b.x + b.width * 0.9, b.y + b.height * 0.5, { steps: 4 })
  await page.mouse.up()
  expect(await at('x2')).toBeGreaterThan(0.8)
  await editor.getByTestId('editor-text').fill('51.4')
  await editor.getByRole('button', { name: 'Poner cota' }).click()
  const value = canvas.locator('svg g[data-dim] text')
  await expect(value).toHaveText('51.4')
  expect(Number(await value.getAttribute('x')) / 40).toBeCloseTo(0.5, 1)

  // Its kind can be changed once placed, and undone.
  const mark = canvas.locator('svg g[data-dim]')
  await expect(mark).toHaveAttribute('data-style', 'bars')
  await editor.getByRole('button', { name: 'Flechas' }).click()
  await expect(mark).toHaveAttribute('data-style', 'arrows')
  await editor.getByRole('button', { name: 'Guías' }).click()
  await expect(mark).toHaveAttribute('data-style', 'guides')
  await editor.getByRole('button', { name: 'Deshacer' }).click()
  await editor.getByRole('button', { name: 'Deshacer' }).click()
  await expect(mark).toHaveAttribute('data-style', 'bars')
  // Undoing lets go of it: a tap on its start picks it again.
  const now = (await canvas.boundingBox())! // the value's box is gone, so the photo is bigger
  await canvas.click({ position: { x: now.width * 0.1, y: now.height * 0.5 } })
  await expect(editor.getByTestId('editor-dim-end')).toHaveCount(2)

  // The start moves alone and the value follows the middle; undo brings it back.
  const x2 = await at('x2')
  await drag(page, canvas, [0.1, 0.5], [0.3, 0.5])
  expect(await at('x1')).toBeGreaterThan(0.25)
  expect(await at('x2')).toBeCloseTo(x2, 2)
  expect(Number(await value.getAttribute('x')) / 40).toBeCloseTo(0.6, 1)
  await editor.getByRole('button', { name: 'Deshacer' }).click()
  expect(await at('x1')).toBeLessThan(0.2)

  // Tapping the number corrects it. Save keeps what is typed.
  const c = (await canvas.boundingBox())!
  await canvas.click({ position: { x: c.width * 0.5, y: c.height * 0.5 } })
  await expect(editor.getByTestId('editor-text')).toHaveValue('51.4')
  await editor.getByTestId('editor-text').fill('51.6')
  await editor.getByTestId('editor-save').click()
  await expect(editor).toBeHidden()
  await expect(preview.locator('svg g[data-dim="51.6"]')).toBeVisible()
})

test('the menu slides, the pens and colors unfold, and the highlighter lets the photo show through', async ({ page }) => {
  await openEditorOnNewPhoto(page)
  await page.getByTestId('photo-camera-input').setInputFiles({ name: 'part.png', mimeType: 'image/png', buffer: PNG })
  await page.getByRole('dialog', { name: '¿Usar esta foto?' }).getByRole('button', { name: 'Marcar o escribir en la foto' }).click()
  const editor = page.getByRole('dialog', { name: 'Editar foto' })
  const canvas = editor.getByTestId('editor-canvas')
  const button = (name: string) => editor.getByRole('button', { name, exact: true })
  const line = (n: number) => canvas.locator('svg g[data-mark="pen"]').nth(n)
  const width = async (n: number) => Number(await line(n).locator('path').last().getAttribute('stroke-width'))

  await drag(page, canvas, [0.1, 0.2], [0.4, 0.2])
  await button('Resaltador').click()
  // Tapping the pen in use again unfolds the colors; drawing folds them back.
  await expect(button('Rojo')).toHaveCount(0)
  await button('Resaltador').click()
  await button('Rojo').click()
  await expect(button('Rojo')).toHaveAttribute('aria-pressed', 'true')
  await drag(page, canvas, [0.1, 0.6], [0.4, 0.6])
  await expect(button('Rojo')).toHaveCount(0)
  await expect(button('Resaltador')).toHaveAttribute('aria-pressed', 'true')
  await expect(line(1)).toHaveAttribute('opacity', '0.45')
  expect(await width(1)).toBeCloseTo((await width(0)) * 4, 3)

  // Picked again, it keeps being a highlighter with the thickness chosen.
  await button('Mover').click()
  await canvas.click({ position: { x: (await canvas.boundingBox())!.width * 0.25, y: (await canvas.boundingBox())!.height * 0.6 } })
  await button('Color y grosor').click()
  const slider = editor.getByRole('slider', { name: 'Grosor' })
  await expect(slider).toHaveValue('50')
  // It slides, percent by percent, and the mark follows; the whole slide is one step to undo.
  await slider.evaluate((el) => Promise.all(el.closest('.unfold')!.getAnimations().map((a) => a.finished)))
  const s = (await slider.boundingBox())!, before = await width(1)
  const seen = new Set<number>()
  await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2)
  await page.mouse.down()
  for (let i = 1; i <= 6; i++) {
    await page.mouse.move(s.x + s.width * (0.5 - i * 0.06), s.y + s.height / 2)
    seen.add(await width(1))
  }
  await page.mouse.up()
  expect(seen.size).toBe(6)
  expect(await width(1)).toBeLessThan(before * 0.6)
  await expect(editor.getByTestId('editor-thickness')).toHaveText(`${await slider.inputValue()}%`)
  await button('Deshacer').click()
  expect(await width(1)).toBeCloseTo(before, 5)
  // Shapes remembers the last figure, and the end of the menu can be reached.
  await button('Formas').click()
  await button('Cuadro').click()
  await button('Texto').click()
  await button('Formas').click()
  await expect(button('Cuadro')).toHaveAttribute('aria-pressed', 'true')
  await button('Recortar').click()
  await expect(editor.getByTestId('editor-crop-photo')).toBeVisible()
})
