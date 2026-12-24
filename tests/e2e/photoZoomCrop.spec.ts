import { readFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { completeSetup, openControl, openJob } from './helpers.ts'

test.use({ hasTouch: true })

type Pt = [number, number]
/** Fingers from their first place to the last, in shares of an element. */
async function touch(page: Page, el: Locator, from: Pt[], to: Pt[]) {
  // The editor grows as it opens: a place measured before it is still is another one after.
  await el.evaluate((el) => Promise.all((el.closest('dialog')?.getAnimations() ?? []).map((a) => a.finished)))
  const b = (await el.boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: Pt[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x: b.x + b.width * x, y: b.y + b.height * y, id })) })
  for (let n = 1; n <= from.length; n++) await send('touchStart', from.slice(0, n))
  for (let i = 1; i <= 8; i++) await send('touchMove', from.map(([x, y], n) => [x + ((to[n]![0] - x) * i) / 8, y + ((to[n]![1] - y) * i) / 8]))
  await send('touchEnd', [])
  await cdp.detach()
}

/** 800×600: red, green, blue and white quarters. */
const picture = async (page: Page) => Buffer.from(await page.evaluate(() => {
  const c = document.createElement('canvas')
  c.width = 800; c.height = 600
  const g = c.getContext('2d')!
  ;['#f00', '#0f0', '#00f', '#fff'].forEach((color, i) => { g.fillStyle = color; g.fillRect((i % 2) * 400, Math.floor(i / 2) * 300, 400, 300) })
  return c.toDataURL('image/png').split(',')[1]!
}), 'base64')

const stored = (page: Page) => page.evaluate(async () => {
  const req = indexedDB.open('rotempo')
  await new Promise((r) => (req.onsuccess = r))
  const get = req.result.transaction('photos').objectStore('photos').getAll()
  await new Promise((r) => (get.onsuccess = r))
  const p = (get.result as Array<{ blob: Blob; width: number; height: number; jobId: string; crop?: object; full?: { width: number }; shapes: Array<Record<string, number>> }>)[0]!
  const bmp = await createImageBitmap(p.blob)
  const c = document.createElement('canvas')
  c.width = 1; c.height = 1
  c.getContext('2d')!.drawImage(bmp, 0, 0, 1, 1)
  const rgb = [...c.getContext('2d')!.getImageData(0, 0, 1, 1).data].slice(0, 3)
  return { width: p.width, height: p.height, real: [bmp.width, bmp.height], jobId: p.jobId, crop: p.crop, full: p.full?.width, shapes: p.shapes, rgb }
})

const newJob = async (page: Page, order: string, model: string) => {
  await page.goto('./#/work')
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill(order)
  await page.getByLabel('Modelo', { exact: true }).fill(model)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(openJob(page, order)).toBeVisible()
}

test('zoom with two fingers, crop, and edit a photo again after it was saved', async ({ page }) => {
  test.setTimeout(90_000)
  await completeSetup(page, { tech: 'Ana' })
  await newJob(page, '100501', 'Modelo Uno')
  await newJob(page, '100502', 'Modelo Dos')
  await openControl(page, '100501')
  await expect(page.getByText('WO-100501')).toBeVisible()
  await expect(page.getByRole('button', { name: /Ver y editar fotos/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Foto', exact: true }).click()
  await page.getByTestId('photo-gallery-input').setInputFiles({ name: 'part.png', mimeType: 'image/png', buffer: await picture(page) })
  await page.getByRole('button', { name: 'Marcar o escribir en la foto' }).click()
  const editor = page.getByRole('dialog', { name: 'Editar foto' })
  const canvas = editor.getByTestId('editor-canvas')
  const marks = canvas.locator('svg[data-shapes]')

  // A sideways stroke on the photo draws; it does not turn the page behind to another job.
  await editor.getByRole('button', { name: 'Formas' }).click()
  await touch(page, canvas, [[0.9, 0.9]], [[0.1, 0.9]])
  await expect(marks).toHaveAttribute('data-shapes', '1')
  await editor.getByRole('button', { name: 'Deshacer' }).click()

  // Two fingers zoom, and leave no mark.
  await touch(page, canvas, [[0.4, 0.4], [0.6, 0.6]], [[0.2, 0.2], [0.8, 0.8]])
  await expect(marks).toHaveAttribute('data-shapes', '0')
  await expect(editor.getByTestId('editor-zoom')).toHaveText('300%')
  // Zoomed in, a mark lands under the finger.
  await editor.getByRole('button', { name: 'Cuadro' }).click()
  await touch(page, canvas, [[0.4, 0.4]], [[0.6, 0.6]])
  const rect = canvas.locator('svg rect')
  expect(Number(await rect.getAttribute('x')) / 800).toBeCloseTo(0.4, 1)
  expect(Number(await rect.getAttribute('y')) / 600).toBeCloseTo(0.4, 1)
  // With Move, a finger on an empty spot moves the photo.
  await editor.getByRole('button', { name: 'Mover' }).click()
  const before = (await canvas.boundingBox())!
  await touch(page, canvas, [[0.36, 0.5]], [[0.46, 0.5]])
  expect((await canvas.boundingBox())!.x).toBeGreaterThan(before.x + 10)
  await editor.getByTestId('editor-zoom').click()
  await expect(editor.getByTestId('editor-zoom')).toHaveCount(0)
  // The wheel and the buttons zoom too.
  await editor.getByRole('button', { name: 'Acercar' }).click()
  await expect(editor.getByTestId('editor-zoom')).toHaveText('150%')

  // Crop to the right half by its left side.
  await editor.getByRole('button', { name: 'Recortar' }).click()
  await touch(page, editor.getByTestId('editor-crop-photo'), [[0, 0.5]], [[0.5, 0.5]])
  await editor.getByTestId('editor-crop').click()
  await expect(canvas).toBeVisible()
  await expect(marks).toHaveAttribute('viewBox', '0 0 400 600')
  // Undo and redo take the crop back and forth.
  await editor.getByRole('button', { name: 'Deshacer' }).click()
  await expect(marks).toHaveAttribute('viewBox', '0 0 800 600')
  await editor.getByRole('button', { name: 'Rehacer' }).click()
  await expect(marks).toHaveAttribute('viewBox', '0 0 400 600')
  await editor.getByTestId('editor-save').click()
  await expect(editor).toBeHidden()
  await page.getByRole('button', { name: 'Confirmar' }).click()

  await expect(page.getByText('WO-100501')).toBeVisible()
  const open = page.getByRole('button', { name: 'Ver y editar fotos (1)' })
  await expect(open).toBeVisible()
  let p = await stored(page)
  expect(p).toMatchObject({ width: 400, height: 600, real: [400, 600], full: 800 })
  expect(p.rgb[1]).toBeGreaterThan(p.rgb[0]!) // green over white: no red left
  // The box is still on the same spot of the picture: its right side was on 0.6 of the whole photo, 0.2 of the right half.
  expect(p.shapes[0]!.x2).toBeCloseTo(0.2, 1)

  // Later: the marks are still marks, and the crop can be undone.
  await page.reload()
  const lock = page.getByRole('heading', { name: 'Ingresa tu PIN' })
  if (await lock.isVisible()) await page.keyboard.type('2580\n')
  await open.click()
  await page.getByRole('dialog', { name: 'Fotos' }).locator('ul button').click()
  await page.getByRole('button', { name: 'Editar foto', exact: true }).click()
  await expect(marks).toHaveAttribute('data-shapes', '1')
  await editor.getByRole('button', { name: 'Color y grosor' }).click()
  await editor.getByRole('button', { name: 'Rojo' }).click()
  await editor.getByRole('button', { name: 'Formas' }).click()
  await editor.getByRole('button', { name: 'Cuadro' }).click()
  await touch(page, canvas, [[0.3, 0.6]], [[0.8, 0.9]])
  await editor.getByRole('button', { name: 'Recortar' }).click()
  await editor.getByRole('button', { name: 'Foto completa' }).click()
  // Saved without tapping Crop: what is on screen is what is kept.
  await editor.getByTestId('editor-save').click()
  await expect(editor).toBeHidden()
  p = await stored(page)
  expect(p).toMatchObject({ width: 800, height: 600, real: [800, 600] })
  expect(p.crop).toBeUndefined()
  expect(p.full).toBeUndefined()
  expect(p.shapes).toHaveLength(2)
  expect(p.shapes[0]!.x1).toBeCloseTo(0.4, 1)
  expect(p.shapes[1]!.x1).toBeCloseTo(0.65, 1)
})

test('the edited photo is downloaded with its marks and crop, and a finger held on it opens no phone menu', async ({ page }) => {
  test.setTimeout(60_000)
  await completeSetup(page, { tech: 'Ana' })
  await newJob(page, '100501', 'Modelo Uno')
  await openControl(page, '100501')
  await page.getByRole('button', { name: 'Foto', exact: true }).first().click()
  await page.getByTestId('photo-gallery-input').setInputFiles({ name: 'part.png', mimeType: 'image/png', buffer: await picture(page) })
  await page.getByRole('button', { name: 'Marcar o escribir en la foto' }).click()
  const editor = page.getByRole('dialog', { name: 'Editar foto' })
  const canvas = editor.getByTestId('editor-canvas')
  await expect(canvas).toBeVisible()

  // The phone asks for its menu with this event, wherever the finger is held.
  const menuOpens = (el: Locator) => el.evaluate((n) => n.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))
  expect(await menuOpens(canvas.locator('img'))).toBe(false)

  // Only the right half, green above and white below, with a thick mark across the middle of what is left.
  await editor.getByRole('button', { name: 'Recortar', exact: true }).click()
  const whole = editor.getByTestId('editor-crop-photo')
  expect(await menuOpens(whole.locator('img'))).toBe(false)
  await touch(page, whole, [[0, 0.5]], [[0.5, 0.5]])
  await editor.getByTestId('editor-crop').click()
  await editor.getByRole('button', { name: 'Color y grosor' }).click()
  await editor.getByRole('slider', { name: 'Grosor' }).fill('100')
  await editor.getByRole('button', { name: 'Rojo' }).click()
  await touch(page, canvas, [[0.1, 0.25]], [[0.9, 0.25]])

  const [file] = await Promise.all([page.waitForEvent('download'), editor.getByRole('button', { name: 'Descargar foto' }).click()])
  expect(file.suggestedFilename()).toMatch(/^rotempo-[\d-]+\.jpg$/)
  await expect(editor.getByRole('status')).toContainText('Foto descargada')
  const bytes = await readFile(await file.path())
  const got = await page.evaluate(async (b64) => {
    const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))]))
    const c = document.createElement('canvas')
    c.width = bmp.width; c.height = bmp.height
    const g = c.getContext('2d')!
    g.drawImage(bmp, 0, 0)
    const at = (x: number, y: number) => [...g.getImageData(x * bmp.width, y * bmp.height, 1, 1).data].slice(0, 3).map((v) => (v > 127 ? 1 : 0)).join('')
    return { size: [bmp.width, bmp.height], mark: at(0.5, 0.25), above: at(0.5, 0.1), below: at(0.5, 0.8) }
  }, bytes.toString('base64'))
  expect(Math.abs(got.size[0]! - 400)).toBeLessThan(12)
  expect(got).toMatchObject({ size: [got.size[0], 600], mark: '100', above: '010', below: '111' })
  // The editor stays open, still to be saved in the job.
  await expect(editor.getByTestId('editor-save')).toBeEnabled()
})
