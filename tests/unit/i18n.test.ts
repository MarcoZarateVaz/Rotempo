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
