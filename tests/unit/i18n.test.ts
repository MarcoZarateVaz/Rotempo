import { describe, expect, it } from 'vitest'
import es from '../../src/i18n/locales/es.json'
import en from '../../src/i18n/locales/en.json'
import it_ from '../../src/i18n/locales/it.json'

const keys = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v ? keys(v, `${p}${k}.`) : [`${p}${k}`]))

describe('translations', () => {
  it('English and Italian have exactly the same keys as Spanish', () => {
    const base = keys(es).sort()
    expect(keys(en).sort()).toEqual(base)
    expect(keys(it_).sort()).toEqual(base)
  })
})

describe('translation coverage', () => {
  it('every static key used in the code exists in Spanish', async () => {
    const { readFileSync, readdirSync, statSync } = await import('node:fs')
    const { join } = await import('node:path')
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
    const flatEs = new Set(keys(es))
    const missing: string[] = []
    for (const file of walk('src').filter((f) => /\.tsx?$/.test(f))) {
      for (const m of readFileSync(file, 'utf8').matchAll(/\bt\(\s*['"]([a-zA-Z0-9_.]+)['"]/g)) {
        const k = m[1]!
        if (!flatEs.has(k) && !flatEs.has(`${k}_one`)) missing.push(`${file}: ${k}`)
      }
    }
    expect(missing).toEqual([])
  })
})
