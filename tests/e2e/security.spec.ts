import { expect, test } from '@playwright/test'
import { completeSetup, PIN, punchIn, typePin } from './helpers.ts'

test('asks for the PIN on open, waits after wrong attempts and keeps people punched in', async ({ page }) => {
  await completeSetup(page, { demo: true })
  // Punch a demo technician into the demo open job.
  await page.goto('./#/work')
  await punchIn(page, 'Técnico Demo A')
  await expect(page.getByRole('button', { name: 'Salida: Técnico Demo A' })).toBeVisible()
  // Reopening soon after (Android closed it in the background) doesn't ask for the PIN.
  await page.reload()
  await expect(page.getByRole('button', { name: 'Salida: Técnico Demo A' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ingresa tu PIN' })).toHaveCount(0)
  // Reopening after the idle time (15 minutes by default) does.
  await page.evaluate(() => localStorage.setItem('rotempo.lastActive', String(Date.now() - 5 * 3_600_000)))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ingresa tu PIN' })).toBeVisible()
  for (let i = 1; i <= 3; i++) {
    await typePin(page, '0000')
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
  const lock = page.getByRole('heading', { name: 'Ingresa tu PIN' })
  await expect(lock).toBeVisible()
  await expect(page.getByText(/Espera/)).toBeHidden()
  await typePin(page, PIN)
  // Checking the PIN (PBKDF2) is slow on purpose and slower still with several browsers testing at once.
  await expect(lock).toBeHidden({ timeout: 20_000 })
  // The punch survived the reload: it is stored, not counted in memory.
  await expect(page.getByRole('button', { name: 'Salida: Técnico Demo A' })).toBeVisible()
})

test('changes the PIN only with the current one', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/settings/pin')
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
  await expect(page.getByRole('heading', { level: 1, name: 'PIN y bloqueo' })).toBeVisible()
})
