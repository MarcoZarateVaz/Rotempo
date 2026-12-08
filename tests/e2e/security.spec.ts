import { expect, test } from '@playwright/test'
import { completeSetup, PIN } from './helpers.ts'

test('asks for the PIN on open, waits after wrong attempts and keeps the timer running', async ({ page }) => {
  await completeSetup(page, { demo: true })
  // Start a timer on the demo open job.
  await page.goto('./#/work')
  await page.getByRole('button', { name: /Iniciar/ }).first().click()
  await expect(page.getByText('Trabajando')).toBeVisible()
  const clock = page.getByLabel('Tiempo de trabajo acumulado')
  // Reopen the app: locked.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ingresa tu PIN' })).toBeVisible()
  for (let i = 1; i <= 3; i++) {
    await page.keyboard.type('0000')
    await page.keyboard.press('Enter')
    if (i < 3) await expect(page.getByText(`PIN incorrecto (${i} ${i === 1 ? 'intento' : 'intentos'})`)).toBeVisible()
  }
  await expect(page.getByText(/Espera \d+ segundos/)).toBeVisible()
  // While waiting even the right PIN does nothing; wait is enforced in the DB, so we unlock by moving the lock forward.
  await page.evaluate(async () => {
    const req = indexedDB.open('rotempo')
    await new Promise((r) => (req.onsuccess = r))
    const db = req.result
    const tx = db.transaction('security', 'readwrite')
    const store = tx.objectStore('security')
    const get = store.get('pin')
    await new Promise((r) => (get.onsuccess = r))
    store.put({ ...get.result, lockedUntil: Date.now() - 1 })
    await new Promise((r) => (tx.oncomplete = r))
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ingresa tu PIN' })).toBeVisible()
  await expect(page.getByText(/Espera/)).toBeHidden()
  await page.keyboard.type(PIN)
  await page.keyboard.press('Enter')
  await expect(page.getByText('Trabajando')).toBeVisible()
  const t1 = await clock.textContent()
  await page.waitForTimeout(2100)
  expect(await clock.textContent()).not.toBe(t1)
})

test('changes the PIN only with the current one', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/settings')
  await page.getByRole('button', { name: 'Cambiar PIN' }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('PIN actual').fill('1111')
  await dlg.getByLabel('PIN nuevo').fill('97531')
  await dlg.getByLabel('Confirma tu PIN').fill('97531')
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  await expect(dlg.getByText('El PIN actual no es correcto.')).toBeVisible()
  await dlg.getByLabel('PIN actual').fill(PIN)
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  await expect(dlg).toBeHidden()
  await page.getByRole('button', { name: 'Bloquear ahora' }).click()
  await page.keyboard.type('97531')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
})
