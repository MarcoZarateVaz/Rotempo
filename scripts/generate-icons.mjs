// Generates every app icon from the brand SVG sources in assets/brand.
// Run with: npm run icons
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import opentype from 'opentype.js'

const require = createRequire(import.meta.url)
const BRAND = 'assets/brand'
const OUT = 'public/icons'
const GRAPHITE = '#0C2629'
const SURFACE = '#F4F6F8'
const CORAL = '#FF6A4D'

await mkdir(OUT, { recursive: true })

const iconSvg = await readFile(`${BRAND}/icon.svg`, 'utf8')
const iconDarkSvg = await readFile(`${BRAND}/icon-dark.svg`, 'utf8')
// The spring in the colours that go on the coral tile.
const tileSvg = await readFile(`${BRAND}/icon-tile.svg`, 'utf8')
const inner = (svg) => svg.replace(/<metadata>.*?<\/metadata>/gs, '').replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')

const wrap = (body, size = 64) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${body}</svg>`

/** Icon centered on a solid background, scaled to `ratio` of the canvas. */
const onBackground = (body, bg, ratio, extra = '') => {
  const s = 64 * ratio
  const o = (64 - s) / 2
  return wrap(`<rect width="64" height="64" fill="${bg}"/><g transform="translate(${o} ${o}) scale(${ratio})">${body}</g>${extra}`)
}

/** The app icon: the spring on a coral tile. `radius` rounds the corners where the system does not. */
const tile = (ratio, radius = 0) => {
  const o = (64 - 64 * ratio) / 2
  return wrap(`<rect width="64" height="64" rx="${radius}" fill="${CORAL}"/><g transform="translate(${o} ${o}) scale(${ratio})">${inner(tileSvg)}</g>`)
}

const png = (svg, w, h = w) => sharp(Buffer.from(svg), { density: 1200 }).resize(w, h).png().toBuffer()

// --- Wordmark as outlined paths so it never depends on installed fonts ---
const fontBuf = await readFile(require.resolve('@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff'))
const font = opentype.parse(fontBuf.buffer.slice(fontBuf.byteOffset, fontBuf.byteOffset + fontBuf.byteLength))
// Lay out glyphs manually (no GSUB tables needed).
const wordPath = (() => {
  const size = 47
  const scale = size / font.unitsPerEm
  let x = 71
  const y = 32 + (font.tables.os2.sCapHeight * scale) / 2 // capitals centred on the mark
  const parts = []
  let prev = null
  for (const ch of 'ROTEMPO') {
    const g = font.charToGlyph(ch)
    if (prev) x += font.getKerningValue(prev, g) * scale
    parts.push(g.getPath(x, y, size).toPathData(2))
    x += (g.advanceWidth ?? 0) * scale + 0.8
    prev = g
  }
  return parts.join(' ')
})()
const logo = (icon, text, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 248 64" width="248" height="64">${bg ? `<rect width="248" height="64" fill="${bg}"/>` : ''}${icon}<path d="${wordPath}" fill="${text}"/></svg>`
const logoLight = logo(inner(iconSvg), GRAPHITE)
const logoDark = logo(inner(iconDarkSvg), SURFACE)
await writeFile(`${BRAND}/logo-light.svg`, logoLight)
await writeFile(`${BRAND}/logo-dark.svg`, logoDark)
await writeFile(`public/logo-light.svg`, logoLight)
await writeFile(`public/logo-dark.svg`, logoDark)
await writeFile(`public/icon.svg`, iconSvg)
await writeFile(`public/icon-dark.svg`, iconDarkSvg)

// --- Favicons ---
const fav = tile(0.82, 10)
await writeFile(`${OUT}/favicon.svg`, fav)
// The browser tab: no tile, in the colours of the logo for a light or a dark device. Not in the manifest: an installed app's icon can't change.
await writeFile(`${OUT}/tab.svg`, wrap(`<style>.d{display:none}@media (prefers-color-scheme:dark){.l{display:none}.d{display:inline}}</style><g class="l">${inner(iconSvg)}</g><g class="d">${inner(iconDarkSvg)}</g>`))
const icoPngs = await Promise.all([16, 32, 48].map((s) => png(fav, s)))
await writeFile(`public/favicon.ico`, await pngToIco(icoPngs))

// --- PWA icons ---
await writeFile(`${OUT}/icon-192.png`, await png(tile(0.66, 14), 192))
await writeFile(`${OUT}/icon-512.png`, await png(tile(0.66, 14), 512))
// Maskable: keep the glyph inside the 80 % safe circle.
await writeFile(`${OUT}/maskable-512.png`, await png(tile(0.64), 512))
await writeFile(`${OUT}/apple-touch-icon.png`, await png(tile(0.66), 180))
// The report prints the bare mark on its own white box.
await writeFile(`${OUT}/logo-pdf.png`, await png(iconSvg, 512))

// --- Windows tiles / shortcut icons ---
await writeFile(`${OUT}/mstile-150.png`, await png(tile(0.6), 150))
await writeFile(`${OUT}/mstile-310.png`, await png(tile(0.6), 310))
const badge = (fill, glyph) => `<circle cx="50" cy="50" r="12" fill="${fill}" stroke="${GRAPHITE}" stroke-width="2"/>${glyph}`
const plus = badge('#FF6A4D', `<path d="M50 43v14M43 50h14" stroke="${GRAPHITE}" stroke-width="3.5" stroke-linecap="round"/>`)
const play = badge('#1F8A4C', `<path d="M46.5 44l9 6-9 6z" fill="#fff"/>`)
await writeFile(`${OUT}/shortcut-new-96.png`, await png(onBackground(inner(iconSvg), SURFACE, 0.78, plus), 96))
await writeFile(`${OUT}/shortcut-current-96.png`, await png(onBackground(inner(iconSvg), SURFACE, 0.78, play), 96))

// --- iOS splash screens (portrait) ---
export const SPLASH = [
  [1320, 2868, 440, 956, 3], [1290, 2796, 430, 932, 3], [1179, 2556, 393, 852, 3], [1284, 2778, 428, 926, 3],
  [1170, 2532, 390, 844, 3], [1125, 2436, 375, 812, 3], [1242, 2688, 414, 896, 3], [828, 1792, 414, 896, 2],
  [750, 1334, 375, 667, 2], [2048, 2732, 1024, 1366, 2], [1668, 2388, 834, 1194, 2], [1640, 2360, 820, 1180, 2],
  [1620, 2160, 810, 1080, 2],
]
const splashLinks = []
for (const [w, h, cw, ch, dpr] of SPLASH) {
  const logoW = Math.round(w * 0.6)
  const logoPng = await sharp(Buffer.from(logoDark), { density: 1200 }).resize(logoW).png().toBuffer()
  const meta = await sharp(logoPng).metadata()
  const file = `splash-${w}x${h}.png`
  await sharp({ create: { width: w, height: h, channels: 3, background: GRAPHITE } })
    .composite([{ input: logoPng, left: Math.round((w - logoW) / 2), top: Math.round((h - (meta.height ?? 0)) / 2) }])
    .png()
    .toFile(`${OUT}/${file}`)
  splashLinks.push(
    `<link rel="apple-touch-startup-image" href="./icons/${file}" media="(device-width: ${cw}px) and (device-height: ${ch}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)" />`,
  )
}
await writeFile(`${OUT}/splash-links.html`, splashLinks.join('\n') + '\n')
console.log('Icons generated in', OUT)
