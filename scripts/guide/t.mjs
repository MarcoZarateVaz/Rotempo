import fs from 'node:fs'
import path from 'node:path'
import { HERE } from './lib.mjs'
const cache = {}
export function makeT(lang) {
  const d = cache[lang] ??= JSON.parse(fs.readFileSync(path.join(HERE, '..', '..', 'src', 'i18n', 'locales', `${lang}.json`), 'utf8'))
  return (key, vars = {}) => {
    let v = key.split('.').reduce((o, k) => o?.[k], d)
    if (v === undefined) throw new Error(`missing key ${key} (${lang})`)
    for (const [k, x] of Object.entries(vars)) v = v.replaceAll(`{{${k}}}`, x)
    return v
  }
}
