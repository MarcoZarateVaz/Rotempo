/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import type { Plugin } from 'vite'

// The dev server needs inline scripts and a websocket for hot reload.
// The production build keeps the strict CSP from index.html untouched.
const devCsp = (): Plugin => ({
  name: 'rotempo-dev-csp',
  apply: 'serve',
  transformIndexHtml: (html) =>
    html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'").replace("connect-src 'self'", "connect-src 'self' ws: wss:"),
})

// Relative base so the app works from any host path and from a local server.
import pkg from './package.json' with { type: 'json' }

// VITE_CHANNEL=beta builds the test copy published at /beta/ (see .github/workflows/pages.yml).
const beta = process.env.VITE_CHANNEL === 'beta'

// Chrome only looks at the icon addresses in the manifest, never at the pictures: a new picture under the same
// address leaves installed apps with the old icon. The ?v= comes from the file itself, so it changes with the picture.
const icon = (file: string) =>
  `icons/${file}?v=${createHash('sha256').update(readFileSync(new URL(`./public/icons/${file}`, import.meta.url))).digest('hex').slice(0, 8)}`

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __APP_CHANNEL__: JSON.stringify(beta ? 'beta' : 'stable') },
  // Fonts are never inlined as data: URLs, which the CSP (font-src 'self') would block.
  build: { assetsInlineLimit: (file: string) => (/\.woff2?$/.test(file) ? false : undefined) },
  plugins: [
    react(),
    devCsp(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt', // user decides when to apply an update
      injectRegister: false, // registered manually in src/pwa/registerSW.ts
      includeAssets: ['favicon.ico', 'icon.svg', 'icon-dark.svg', 'logo-light.svg', 'logo-dark.svg', 'robots.txt', 'icons/*.png', 'icons/*.svg'],
      manifest: {
        id: './',
        name: beta ? 'Rotempo Beta' : 'Rotempo',
        short_name: beta ? 'Rotempo β' : 'Rotempo',
        description: 'Tiempos y seguimiento de reconstrucción. 100 % local.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#0C2629',
        background_color: '#0C2629',
        icons: [
          { src: icon('icon-192.png'), sizes: '192x192', type: 'image/png' },
          { src: icon('icon-512.png'), sizes: '512x512', type: 'image/png' },
          { src: icon('maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: icon('favicon.svg'), sizes: 'any', type: 'image/svg+xml' },
        ],
        shortcuts: [
          { name: 'Nuevo trabajo', short_name: 'Nuevo', url: './#/jobs/new', icons: [{ src: icon('shortcut-new-96.png'), sizes: '96x96', type: 'image/png' }] },
          { name: 'Trabajo actual', short_name: 'Actual', url: './#/work', icons: [{ src: icon('shortcut-current-96.png'), sizes: '96x96', type: 'image/png' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,txt,webmanifest}'],
        // jsPDF's optional helpers for .html() and SVG (html2canvas, DOMPurify, canvg) are never used: don't cache ~380 KB for nothing.
        globIgnores: ['**/splash-links.html', '**/html2canvas-*.js', '**/purify.es-*.js', '**/index.es-*.js', 'guia/**', 'beta/**'],
        navigateFallback: 'index.html',
        // The step-by-step guide (public/guia) is a plain web page with large GIFs: online only, never the app shell.
        // The beta copy under /beta/ is a separate app with its own service worker: never answer it with this one.
        navigateFallbackDenylist: [/\/guia\//, /\/beta\//],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts?(x)'],
    setupFiles: ['tests/unit/setup.ts'],
  },
})
