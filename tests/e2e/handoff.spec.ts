import { expect, test, type Browser, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

test.describe.configure({ timeout: 90_000 })

const newJob = async (page: Page, order: string, model: string, customer = 'Smucker') => {
  await page.goto('./#/work')
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill(order)
  await page.getByLabel('Modelo', { exact: true }).fill(model)
  await page.getByLabel('Cliente', { exact: true }).fill(customer)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: `WO-${order}` }).first()).toBeVisible()
}
const card = (page: Page, order: string) => page.getByRole('listitem').filter({ hasText: `WO-${order}` }).first()

/** Another phone. Its camera sees whatever picture is put in `window.seen`. */
async function phone(browser: Browser, name: string) {
  const ctx = await browser.newContext({ ...test.info().project.use, serviceWorkers: 'block' })
  await ctx.addInitScript(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1280; canvas.height = 720
    const w = window as unknown as { seen?: HTMLImageElement }
    setInterval(() => {
      const c = canvas.getContext('2d')!
      c.fillStyle = '#777'; c.fillRect(0, 0, 1280, 720)
      if (w.seen) c.drawImage(w.seen, 400, 120, 480, 480)
    }, 100)
    navigator.mediaDevices.getUserMedia = async () => canvas.captureStream(10)
  })
  const page = await ctx.newPage()
  await completeSetup(page, { tech: name })
  return page
}
const show = (page: Page, src: string) => page.evaluate(async (s) => {
  const img = new Image(); img.src = s; await img.decode()
  ;(window as unknown as { seen?: HTMLImageElement }).seen = img
}, src)

test('a job passes to another technician by QR code, without its time', async ({ browser, page }) => {
  await completeSetup(page, { tech: 'Marco' })
  await newJob(page, '104501', 'PK 870')
  await card(page, '104501').getByRole('button', { name: /^Entrada: / }).first().click()
  await page.goto('./#/work/control')
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  await page.getByRole('button', { name: 'Terminar y seguir' }).click()
  await expect(page.getByText('Etapa 2 de')).toBeVisible()
  await page.goto('./#/work')
  await card(page, '104501').getByRole('button', { name: /^Pasar a un compañero/ }).click()
  const qr = page.getByTestId('handoff-qr')
  await expect(qr).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Pasar a un compañero' })).toContainText('No lleva tus horas')
  const src = (await qr.getAttribute('src'))!
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'No está aquí: enviar archivo' }).click()])
  expect(file.suggestedFilename()).toBe('rotempo-formato-WO-104501.txt')
  const path = test.info().outputPath('formato.txt')
  await file.saveAs(path)

  const luis = await phone(browser, 'Luis')
  await luis.getByRole('button', { name: 'Recibir', exact: true }).click()
  await show(luis, src)
  const got = luis.getByRole('dialog', { name: 'Marco te pasa un trabajo' })
  await expect(got).toContainText('WO-104501')
  await expect(got).toContainText('Smucker')
  await expect(got).toContainText('Va en la etapa 2:')
  await expect(got).toContainText('La etapa 1 ya la hizo Marco.')
  await got.getByRole('button', { name: 'Agregar a mis trabajos' }).click()
  // Nobody is punched in: straight to the control, on that job, at zero.
  await expect(luis).toHaveURL(/#\/work\/control$/)
  await expect(luis.getByTestId('quick-count')).toHaveText('1/1')
  await expect(luis.getByText('Etapa 2 de')).toBeVisible()
  await expect(luis.getByTestId('quick-timer')).toHaveText('00:00:00')

  // The file says the same, and the job is not added twice.
  await luis.evaluate(() => { delete (window as unknown as { seen?: HTMLImageElement }).seen })
  await luis.goto('./#/work')
  await luis.getByRole('button', { name: 'Recibir', exact: true }).click()
  await luis.getByLabel('Abrir archivo').last().setInputFiles(path)
  await expect(got).toContainText('Ya tienes este trabajo')
  await expect(got.getByRole('button', { name: 'Agregar a mis trabajos' })).toHaveCount(0)
  await luis.context().close()
})

test('receiving while punched in stays on the board; another code or file is refused', async ({ browser, page }) => {
  await completeSetup(page, { tech: 'Marco' })
  await newJob(page, '104502', 'VP 955')
  await card(page, '104502').getByRole('button', { name: /^Pasar a un compañero/ }).click()
  const src = (await page.getByTestId('handoff-qr').getAttribute('src'))!

  const luis = await phone(browser, 'Luis')
  await newJob(luis, '104503', 'VP 730')
  await card(luis, '104503').getByRole('button', { name: /^Entrada: / }).first().click()
  // Outside the shift it asks about overtime first: wait until the time is running.
  await expect(luis.getByRole('button', { name: 'Salida: Luis' }).first()).toBeVisible()
  await luis.getByRole('button', { name: 'Recibir', exact: true }).click()
  await luis.getByLabel('Abrir archivo').last().setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') })
  await expect(luis.getByRole('dialog', { name: 'Recibir un trabajo' })).toContainText('no es el formato de un trabajo')
  await show(luis, src)
  await luis.getByRole('button', { name: 'Agregar a mis trabajos' }).click()
  await expect(luis.getByText('WO-104502 ya está en tus trabajos.')).toBeVisible()
  await expect(card(luis, '104502')).toBeVisible()
  await luis.context().close()
})

test('the control counts open jobs and finished ones until they are sent to the lead', async ({ page }) => {
  await completeSetup(page, { tech: 'Marco' })
  for (const [o, m] of [['104511', 'A 1'], ['104512', 'B 2'], ['104513', 'C 3']] as const) await newJob(page, o, m)
  await card(page, '104512').getByRole('button', { name: 'Terminar trabajo' }).click()
  await page.getByRole('dialog', { name: 'Terminar trabajo' }).getByRole('button', { name: 'Terminé todo el trabajo' }).click()
  await page.getByRole('dialog', { name: 'Trabajo terminado' }).getByRole('button', { name: 'Después' }).click()
  await page.goto('./#/work/control')
  const count = page.getByTestId('quick-count')
  const next = page.getByRole('button', { name: 'Trabajo siguiente' })
  await expect(count).toHaveText(/\d\/3/)
  while ((await count.innerText()) !== '1/3') await next.click()
  await next.click()
  await expect(count).toHaveText('2/3')
  await next.click()
  await expect(count).toHaveText('3/3')
  const finished = page.getByTestId('quick-finished')
  await expect(finished).toContainText('Falta enviar al líder')
  await expect(page.getByRole('button', { name: /^Entrada: / })).toHaveCount(0)
  await Promise.all([page.waitForEvent('download'), finished.getByRole('button', { name: 'Enviar al líder' }).click()])
  await expect(count).toHaveText(/\d\/2/)
  await expect(finished).toHaveCount(0)
  await expect(page.getByTestId('share-downloaded')).toBeVisible()
})
