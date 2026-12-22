import { expect, test, type Page } from '@playwright/test'
import { completeSetup } from './helpers.ts'

const sessions = (page: Page) => page.evaluate(() => new Promise<Array<{ stage: string; open: boolean }>>((resolve) => {
  const open = indexedDB.open('rotempo')
  open.onsuccess = () => {
    const r = open.result.transaction('timeEntries').objectStore('timeEntries').getAll()
    r.onsuccess = () => resolve(r.result.sort((a, b) => a.startAt - b.startAt).map((e) => ({ stage: e.jobStageId, open: e.endAt === undefined })))
  }
}))

test('quick control: ◀ ▶ look at the stages without moving the time', async ({ page }) => {
  // Inside the shift, so nothing is asked about overtime.
  await page.clock.install({ time: new Date(2026, 11, 17, 10) })
  await completeSetup(page, { tech: 'Ana' })
  await page.goto('./#/work')
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill('100700')
  await page.getByLabel('Modelo', { exact: true }).fill('Modelo Flechas')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'WO-100700' }).first()).toBeVisible()
  await page.goto('./#/work/control')

  const stage = page.getByTestId('quick-stage')
  const prev = page.getByRole('button', { name: 'Etapa anterior' })
  const next = page.getByRole('button', { name: 'Etapa siguiente' })
  const punchIn = page.getByRole('button', { name: 'Entrada: Ana' })
  const punchOut = page.getByRole('button', { name: 'Salida: Ana' })
  const finish = page.getByRole('button', { name: 'Terminar', exact: true })
  await expect(stage).not.toHaveText('—')
  const first = await stage.innerText()
  await expect(prev).toBeDisabled()

  // Working on stage 1 and looking at stage 3: the time stays on 1, and it says so.
  await punchIn.click()
  await expect(punchOut).toBeVisible()
  await next.click()
  await next.click()
  await expect(page.getByText('Etapa 3 de')).toBeVisible()
  const third = await stage.innerText()
  await expect(page.getByRole('status').filter({ hasText: `Tu tiempo corre en la etapa 1: ${first}` })).toBeVisible()
  await expect(punchIn).toBeVisible()
  expect(await sessions(page)).toHaveLength(1)
  await page.getByRole('button', { name: `Volver a ${first}` }).click()
  await expect(stage).toHaveText(first)
  await expect(punchOut).toBeVisible()

  // Finishing another stage leaves the time where it was.
  await next.click()
  await finish.click()
  await expect(page.getByRole('dialog')).toContainText(`Tu tiempo sigue corriendo en la etapa 1: ${first}`)
  await page.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click()
  await expect(stage).toHaveText(first)
  await expect(punchOut).toBeVisible()
  expect(await sessions(page)).toHaveLength(1)

  // The finished one is shown as such, and cannot be finished twice.
  await next.click()
  await expect(page.getByTestId('quick-stage-done')).toHaveText('Hecha')
  await expect(page.getByText('Entrada aquí vuelve a abrir esta etapa.')).toBeVisible()
  await expect(finish).toBeDisabled()

  // In on stage 3 moves the time there; after going out it stays on 3, also when the control is opened again.
  await next.click()
  await page.clock.fastForward('10:00')
  await punchIn.click()
  await expect(punchOut).toBeVisible()
  await expect(stage).toHaveText(third)
  const two = await sessions(page)
  expect(two.map((s) => s.open)).toEqual([false, true])
  expect(two[0]!.stage).not.toBe(two[1]!.stage)
  await punchOut.click()
  await expect(punchIn).toBeVisible()
  await expect(stage).toHaveText(third)
  await page.reload()
  await expect(stage).toHaveText(third)

  // Up to the last stage, where ▶ is off.
  while (await next.isEnabled()) await next.click()
  await expect(page.getByText(/Etapa (\d+) de \1$/)).toBeVisible()
})
