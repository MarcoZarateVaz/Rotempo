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
const GRAPHITE = '#1E2329'
const SURFACE = '#F4F6F8'

await mkdir(OUT, { recursive: true })

const iconSvg = await readFile(`${BRAND}/icon.svg`, 'utf8')
const iconDarkSvg = await readFile(`${BRAND}/icon-dark.svg`, 'utf8')
const inner = (svg) => svg.replace(/<metadata>.*?<\/metadata>/gs, '').replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')

// Simplified icon for tiny sizes: drop the dial tick marks (unreadable at 16 px).
const simple = (svg) => svg.replace(/<g stroke="[^"]+" stroke-width="3" stroke-linecap="round">.*?<\/g>/s, '')
const wrap = (body, size = 64) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${body}</svg>`

/** Icon centered on a solid background, scaled to `ratio` of the canvas. */
const onBackground = (body, bg, ratio, extra = '') => {
  const s = 64 * ratio
  const o = (64 - s) / 2
  return wrap(`<rect width="64" height="64" fill="${bg}"/><g transform="translate(${o} ${o}) scale(${ratio})">${body}</g>${extra}`)
}

const png = (svg, w, h = w) => sharp(Buffer.from(svg), { density: 1200 }).resize(w, h).png().toBuffer()

// --- Wordmark as outlined paths so it never depends on installed fonts ---
const fontBuf = await readFile(require.resolve('@fontsource/inter/files/inter-latin-700-normal.woff'))
const font = opentype.parse(fontBuf.buffer.slice(fontBuf.byteOffset, fontBuf.byteOffset + fontBuf.byteLength))
// Lay out glyphs manually (opentype.js cannot run Inter's GSUB tables).
const wordPath = (() => {
  const size = 30
  const scale = size / font.unitsPerEm
  let x = 74
  const parts = []
  let prev = null
  for (const ch of 'Rotempo') {
    const g = font.charToGlyph(ch)
    if (prev) x += font.getKerningValue(prev, g) * scale
    parts.push(g.getPath(x, 43, size).toPathData(2))
    x += (g.advanceWidth ?? 0) * scale + 0.5
    prev = g
  }
  return parts.join(' ')
})()
const logo = (icon, text, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 64" width="260" height="64">${bg ? `<rect width="260" height="64" fill="${bg}"/>` : ''}${icon}<path d="${wordPath}" fill="${text}"/></svg>`
const logoLight = logo(inner(iconSvg), GRAPHITE)
const logoDark = logo(inner(iconDarkSvg), SURFACE)
await writeFile(`${BRAND}/logo-light.svg`, logoLight)
await writeFile(`${BRAND}/logo-dark.svg`, logoDark)
await writeFile(`public/logo-light.svg`, logoLight)
await writeFile(`public/logo-dark.svg`, logoDark)
await writeFile(`public/icon.svg`, iconSvg)

// --- Favicons ---
const fav = wrap(simple(inner(iconSvg)))
await writeFile(`${OUT}/favicon.svg`, fav)
const icoPngs = await Promise.all([16, 32, 48].map((s) => png(fav, s)))
await writeFile(`public/favicon.ico`, await pngToIco(icoPngs))

// --- PWA icons ---
await writeFile(`${OUT}/icon-192.png`, await png(iconSvg, 192))
await writeFile(`${OUT}/icon-512.png`, await png(iconSvg, 512))
// Maskable: keep the glyph inside the 80 % safe circle.
await writeFile(`${OUT}/maskable-512.png`, await png(onBackground(inner(iconDarkSvg), GRAPHITE, 0.6), 512))
await writeFile(`${OUT}/apple-touch-icon.png`, await png(onBackground(inner(iconSvg), SURFACE, 0.8), 180))

// --- Windows tiles / shortcut icons ---
await writeFile(`${OUT}/mstile-150.png`, await png(onBackground(inner(iconDarkSvg), GRAPHITE, 0.6), 150))
await writeFile(`${OUT}/mstile-310.png`, await png(onBackground(inner(iconDarkSvg), GRAPHITE, 0.6), 310))
const badge = (fill, glyph) => `<circle cx="50" cy="50" r="12" fill="${fill}" stroke="${GRAPHITE}" stroke-width="2"/>${glyph}`
const plus = badge('#E8A800', `<path d="M50 43v14M43 50h14" stroke="${GRAPHITE}" stroke-width="3.5" stroke-linecap="round"/>`)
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
