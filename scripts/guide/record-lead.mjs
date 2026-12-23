// GIFs 12-15: the area lead's phone (joins the technicians' files, PDF, warehouse, backup).
import { launch, tap, type, scrollTo, BASE, TMP, HERE } from './lib.mjs'
import { makeT } from './t.mjs'
import { CAPS } from './caps.mjs'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
const lang = process.argv[2] || 'es'
const T = makeT(lang); const C = CAPS[lang]
const { browser, page, rec } = await launch({ lang })
const btn = (name, o = {}) => page.getByRole('button', { name, exact: o.exact ?? false })
const dlg = () => page.getByRole('dialog').last()
const langBtn = { es: 'Español', en: 'English', it: 'Italiano' }[lang]
// Made-up jobs from three made-up technicians: the files of the e2e test, with the names and orders the rest of the guide uses.
const FIX = path.join(HERE, '..', '..', 'tests', 'fixtures', 'envios')
const NAMES = [['ORD-5001', 'WO-104172'], ['ORD-5002', 'WO-104180'], ['ORD-5003', 'WO-104191'], ['Prueba Ana', { es: 'Ana', en: 'Anna', it: 'Anna' }[lang]], ['Prueba Beto', C.mate], ['Prueba Carlos', C.mate2],
  ['Otro Cliente Prueba', C.customer2], ['Cliente Prueba', lang === 'en' ? 'Demo Customer' : 'Cliente Demo']]
const rename = (x) => NAMES.reduce((a, [from, to]) => a.replaceAll(from, to).replaceAll(from.replaceAll(' ', '_'), to.replaceAll(' ', '_')), x)
const OUT = path.join(TMP, `envios-${lang}`)
fs.mkdirSync(OUT, { recursive: true })
const files = fs.readdirSync(FIX).filter((f) => f.endsWith('.rtjob')).sort().map((f) => {
  const to = path.join(OUT, rename(f))
  fs.writeFileSync(to, gzipSync(rename(gunzipSync(fs.readFileSync(path.join(FIX, f))).toString('utf8'))))
  return to
})
async function unlock() {
  const lock = page.getByRole('heading', { name: T('pin.enter') })
  if (await lock.isVisible().catch(() => false)) {
    for (const d of '2580') { await btn(d, { exact: true }).click(); await page.waitForTimeout(120) }
    await page.keyboard.press('Enter').catch(() => {})
    await lock.waitFor({ state: 'hidden' }); await page.waitForTimeout(800)
  }
}
async function clean() {
  await unlock()
  const close = btn(T('pwa.close'), { exact: true })
  if (await close.isVisible().catch(() => false)) await close.click()
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300)
}
try {
  await page.clock.install({ time: new Date('2026-12-21T09:10:00-05:00') })
  await page.goto(BASE); await page.waitForTimeout(1000)
  if (lang !== 'en') await btn(langBtn).click()
  await btn(T('common.next'), { exact: true }).click()
  await btn(new RegExp(T('device.lead'))).click(); await page.waitForTimeout(600)
  for (let i = 0; i < 2; i++) { for (const d of '2580') { await btn(d, { exact: true }).click(); await page.waitForTimeout(120) } await btn(T('common.next'), { exact: true }).click(); await page.waitForTimeout(700) }
  await btn(T('setup.start')).click(); await page.waitForTimeout(1500); await clean()

  // 12. Import the technicians' files, several at once
  await page.getByRole('link', { name: T('nav.jobs') }).first().click(); await page.waitForTimeout(1200); await clean()
  await rec.start('12-lider-importar', C.imp1)
  await page.waitForTimeout(2600)
  rec.caption(C.imp2)
  await page.waitForTimeout(1000)
  const imp = btn(T('jobShare.importShort'), { exact: true })
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), tap(page, imp)])
  await page.waitForTimeout(500)
  await chooser.setFiles(files)
  rec.caption(C.imp3)
  await page.waitForTimeout(2800)
  await tap(page, dlg().getByRole('button', { name: T('jobShare.importAll') }))
  rec.caption(C.imp4)
  await page.waitForTimeout(2800)
  await tap(page, dlg().getByRole('button', { name: T('common.close'), exact: true }))
  rec.caption(C.imp5)
  await tap(page, btn(T('common.all'), { exact: true })); await page.waitForTimeout(600)
  await page.waitForTimeout(2600)
  await rec.stop(1000)

  // 13. PDF of a job
  await clean()
  await rec.start('13-pdf', C.pdf1)
  await tap(page, page.getByRole('link', { name: /WO-104172/ }).first())
  await page.waitForTimeout(1600)
  rec.caption(C.pdf2)
  await tap(page, btn('PDF', { exact: true }))
  await page.waitForTimeout(1500)
  rec.caption(C.pdf2b)
  await tap(page, page.getByRole('link', { name: T('jobs.pdfMore') }))
  await page.waitForTimeout(700)
  const ls = page.getByRole('combobox', { name: T('pdf.language') })
  await tap(page, ls, { after: 200 }); await ls.selectOption(lang); await page.waitForTimeout(900)
  const dl = btn(T('pdf.download')).first()
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), tap(page, dl)])
  rec.caption(C.pdf3)
  const pdfPath = `${TMP}/${lang}-lead-job.pdf`
  await download.saveAs(pdfPath)
  await page.waitForTimeout(2200)
  for (const f of fs.readdirSync(TMP).filter((f) => f.startsWith(`${lang}-pdfpage`))) fs.rmSync(`${TMP}/${f}`)
  execFileSync('pdftoppm', ['-png', '-r', '150', '-l', '2', pdfPath, `${TMP}/${lang}-pdfpage`])
  const pages = fs.readdirSync(TMP).filter((f) => f.startsWith(`${lang}-pdfpage`)).sort()
  const crops = [[0, 0, 100, 100, C.pdf4], [0, 0, 42, 58, C.pdf4], [0, 50, 38, 100, C.pdf5]]
  for (const [pi, y, h, w, cap] of crops) {
    const full = `${TMP}/${pages[Math.min(pi, pages.length - 1)]}`, out = full.replace('.png', `-c${y}-${h}.png`)
    execFileSync('python3', [`${HERE}/crop.py`, full, out, String(y), String(h), String(w)])
    rec.still(out, cap, 3400)
  }
  await rec.stop(300)

  // 14. Handed to the warehouse
  await page.goto(BASE + '#/admin/jobs'); await page.waitForTimeout(800); await clean()
  await btn(T('jobs.chipDone'), { exact: true }).click()
  await page.getByRole('link', { name: /WO-104180/ }).first().click(); await page.waitForTimeout(900)
  await rec.start('14-entregado-almacen', C.wh1)
  await page.waitForTimeout(1500)
  const mark = btn(T('jobs.markShipped'))
  await scrollTo(page, mark)
  await page.waitForTimeout(1200)
  rec.caption(C.wh2)
  await page.waitForTimeout(900)
  await tap(page, mark)
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
  await page.waitForTimeout(2800)
  await rec.stop(1000)

  // 15. Backup (data only, photos with a double confirmation)
  await clean()
  await rec.start('15-respaldo', C.bk1)
  await tap(page, page.getByRole('navigation').getByRole('link', { name: T('nav.more'), exact: true }))
  await page.waitForTimeout(500)
  await tap(page, page.getByRole('link', { name: T('nav.settings') }).last())
  await page.waitForTimeout(500)
  await tap(page, page.getByRole('link', { name: T('settings.group.backup') }))
  await page.waitForTimeout(600)
  const mk = btn(T('backup.export'), { exact: true }).first()
  await scrollTo(page, mk)
  await tap(page, mk)
  rec.caption(C.bk2)
  await page.waitForTimeout(2400)
  await tap(page, dlg().getByRole('button', { name: T('backup.addPhotos') }))
  rec.caption(C.bk3)
  await page.waitForTimeout(2600)
  await tap(page, dlg().getByRole('button', { name: T('common.cancel'), exact: true }))
  rec.caption(C.bk4)
  const pw = dlg().locator('input[type="password"]')
  await type(page, pw.nth(0), 'taller2026', { delay: 60 })
  await type(page, pw.nth(1), 'taller2026', { delay: 60 })
  await Promise.all([page.waitForEvent('download', { timeout: 60000 }), tap(page, dlg().getByRole('button', { name: T('backup.export'), exact: true }))])
  await page.waitForTimeout(800)
  rec.caption(C.bk5)
  await page.waitForTimeout(3000)
  await rec.stop(800)
} catch (e) { console.error(e); await page.screenshot({ path: `${TMP}/error-lead-${lang}.png` }); process.exitCode = 1 }
await browser.close()
