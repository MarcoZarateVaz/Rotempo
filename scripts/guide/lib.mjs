import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

export const HERE = path.dirname(fileURLToPath(import.meta.url))
/** Scratch files (frames, PDFs); ignored by git. */
export const TMP = path.join(HERE, '.tmp')
const GIFS = path.join(HERE, '..', '..', 'public', 'guia', 'gifs')

export const BASE = process.env.GUIDE_URL || 'http://localhost:4173/'
const W = 400, H = 760
/** GUIDE_REHEARSE=1 goes through every step quickly without writing any GIF, to find what changed in the app. */
const REHEARSE = !!process.env.GUIDE_REHEARSE

const INIT = `
(() => {
  const css = '.__ring{position:fixed;z-index:2147483647;pointer-events:none;border-radius:50%;border:4px solid #FF3B6B;box-shadow:0 0 0 4px rgba(255,59,107,.35);transform:translate(-50%,-50%);transition:all .45s ease-out}' +
    '.__tap{position:fixed;z-index:2147483647;pointer-events:none;border-radius:50%;background:rgba(255,59,107,.55);transform:translate(-50%,-50%);width:26px;height:26px;transition:all .4s ease-out}'
  const add = () => { const s = document.createElement('style'); s.textContent = css; document.documentElement.appendChild(s) }
  if (document.documentElement) add(); else document.addEventListener('DOMContentLoaded', add)
  window.__ring = (x, y) => { const r = document.createElement('div'); r.className = '__ring'; r.style.left = x + 'px'; r.style.top = y + 'px'; r.style.width = r.style.height = '70px'; r.style.opacity = '0'; document.body.appendChild(r); requestAnimationFrame(() => { r.style.width = r.style.height = '40px'; r.style.opacity = '1' }); setTimeout(() => r.remove(), 900) }
  addEventListener('pointerdown', (e) => { const r = document.createElement('div'); r.className = '__tap'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); requestAnimationFrame(() => { r.style.width = r.style.height = '60px'; r.style.opacity = '0' }); setTimeout(() => r.remove(), 600) }, true)
})()`

export async function launch({ lang, init }) {
  const L = lang === 'en' ? 'en_US' : lang === 'it' ? 'it_IT' : 'es_MX'
  const browser = await chromium.launch({ env: { ...process.env, LANG: `${L}.UTF-8`, LANGUAGE: L }, executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: [`--lang=${lang === 'en' ? 'en-US' : lang === 'it' ? 'it-IT' : 'es-MX'}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${path.join(TMP, 'fakecam.y4m')}`] })
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, permissions: ['camera'], acceptDownloads: true, reducedMotion: 'no-preference', locale: lang === 'en' ? 'en-US' : lang === 'it' ? 'it-IT' : 'es-MX', timezoneId: 'America/New_York' })
  await ctx.addInitScript(INIT)
  if (init) await ctx.addInitScript(init)
  const page = await ctx.newPage()
  if (REHEARSE) { const wait = page.waitForTimeout.bind(page); page.waitForTimeout = (ms) => wait(Math.min(ms, 150)); page.setDefaultTimeout(8000) }
  const cdp = await ctx.newCDPSession(page)
  const rec = new Recorder(page, cdp, lang)
  await cdp.send('Page.enable')
  cdp.on('Page.screencastFrame', async (f) => {
    rec.onFrame(f)
    try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }) } catch {}
  })
  await cdp.send('Page.startScreencast', { format: 'png', maxWidth: W, maxHeight: H, everyNthFrame: 1 })
  return { browser, ctx, page, rec }
}

export class Recorder {
  constructor(page, cdp, lang) { this.page = page; this.cdp = cdp; this.lang = lang; this.seg = null; this.last = null }
  onFrame(f) {
    const fr = { t: f.metadata.timestamp, data: f.data }
    this.last = fr
    if (this.seg) this.seg.frames.push(fr)
  }
  async start(name, cap) {
    // Nudge a repaint so the segment starts with a frame.
    this.seg = { name, frames: this.last ? [{ ...this.last }] : [], caps: [], t0: Date.now() / 1000 }
    this.seg.frames.forEach((f) => (f.t = this.seg.t0))
    if (cap) this.seg.caps.push({ t: this.seg.t0 - 1, text: cap })
    await this.page.evaluate(() => { document.body.style.outline = '0px solid transparent'; requestAnimationFrame(() => (document.body.style.outline = '')) })
    await this.page.waitForTimeout(300)
  }
  caption(text) { if (this.seg) this.seg.caps.push({ t: Date.now() / 1000, text }) }
  async stop(holdMs = 1800) {
    await this.page.waitForTimeout(holdMs)
    const seg = this.seg; this.seg = null
    seg.t1 = Date.now() / 1000
    if (REHEARSE) return console.log(`${this.lang} ${seg.name}: ok`)
    const dir = path.join(TMP, this.lang, seg.name)
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
    const frames = seg.frames.map((f, i) => { const p = `${dir}/f${String(i).padStart(5, '0')}.png`; fs.writeFileSync(p, Buffer.from(f.data, 'base64')); return { t: f.t, p } })
    fs.writeFileSync(`${dir}/manifest.json`, JSON.stringify({ t0: seg.t0, t1: seg.t1, frames, caps: seg.caps, extra: seg.extra ?? [] }))
    execFileSync('python3', [path.join(HERE, 'compose.py'), dir, path.join(GIFS, this.lang, `${seg.name}.gif`)], { stdio: 'inherit' })
  }
  /** From here on the GIF shows another phone: its recorder carries the segment on and stops it. */
  passTo(other) {
    other.seg = this.seg; this.seg = null
    if (other.last) other.seg.frames.push({ ...other.last, t: Date.now() / 1000 })
  }
  /** Adds still images (e.g. a PDF page) after the recording, each with a caption. */
  still(path, text, ms = 3500) { this.seg.extra = [...(this.seg.extra ?? []), { path, text, ms }] }
}

export async function tap(page, loc, { wait = 450, after = 650 } = {}) {
  await loc.scrollIntoViewIfNeeded()
  let b = await loc.boundingBox()
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(100)
    const n = await loc.boundingBox()
    if (n && b && Math.abs(n.x - b.x) < 0.5 && Math.abs(n.y - b.y) < 0.5) break
    b = n
  }
  await page.evaluate(([x, y]) => window.__ring(x, y), [b.x + b.width / 2, b.y + b.height / 2])
  await page.waitForTimeout(wait)
  await loc.click()
  await page.waitForTimeout(after)
}

export async function type(page, loc, text, { delay = 70 } = {}) {
  await tap(page, loc, { after: 200 })
  await loc.pressSequentially(text, { delay: REHEARSE ? 5 : delay })
  await page.waitForTimeout(400)
}

export async function scrollTo(page, loc) {
  await loc.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  await page.waitForTimeout(900)
}
