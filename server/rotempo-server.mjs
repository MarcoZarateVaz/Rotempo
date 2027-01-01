#!/usr/bin/env node
/**
 * Servidor de Rotempo: entrega la app (dist/) y guarda los trabajos que mandan los técnicos para que el líder los reciba.
 * Un solo archivo, sin dependencias. Instalación: docs/SERVIDOR.md
 *
 *   node rotempo-server.mjs                     arranca
 *   node rotempo-server.mjs agregar             pregunta paso a paso: puesto, equipo y nombre
 *   node rotempo-server.mjs agregar Marco tecnico   crea el código de un teléfono (tecnico | lider)
 *   node rotempo-server.mjs agregar Ana tecnico Norte   lo mismo, en un equipo: cada líder recibe solo lo de su equipo
 *   node rotempo-server.mjs agregar Sara gerente   como un líder, pero recibe lo de todos los equipos
 *   node rotempo-server.mjs equipo Marco Norte  lo cambia de equipo, con el mismo código ("-" lo deja sin equipo)
 *   node rotempo-server.mjs renombrar Marco Junior  le cambia el nombre, con el mismo código
 *   node rotempo-server.mjs quitar Marco        ese teléfono deja de entrar
 *   node rotempo-server.mjs lista
 *
 * Variables: PORT (8080), HOST (127.0.0.1), ROTEMPO_DATA (./data), ROTEMPO_APP (../dist), TLS_CERT y TLS_KEY (rutas, para https directo).
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { createReadStream, createWriteStream, readFileSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import http from 'node:http'
import https from 'node:https'
import { createInterface } from 'node:readline'
import { extname, join, resolve, sep } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const DATA = resolve(process.env.ROTEMPO_DATA ?? join(here, 'data'))
const APP = resolve(process.env.ROTEMPO_APP ?? join(here, '../dist'))
const DEVICES = join(DATA, 'devices.json')
const JOBS = join(DATA, 'jobs')
const MAX_BYTES = 200 * 1024 * 1024
const ID = /^[\w-]{1,64}$/
const ROLES = { tecnico: 'tech', técnico: 'tech', tech: 'tech', lider: 'lead', líder: 'lead', lead: 'lead', gerente: 'lead' }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.gif': 'image/gif', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }

// Only the hash is stored: the file alone does not let anyone in.
const hash = (code) => createHash('sha256').update(code.toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex')
const missing = (e) => { if (e.code !== 'ENOENT') throw e }
/** Read on every request, so a phone that is removed is out at once. */
const devices = async () => JSON.parse((await readFile(DEVICES, 'utf8').catch(missing)) ?? '[]')
const saveDevices = async (list) => {
  await mkdir(DATA, { recursive: true, mode: 0o700 })
  await writeFile(`${DEVICES}.tmp`, JSON.stringify(list, null, 2), { mode: 0o600 })
  await rename(`${DEVICES}.tmp`, DEVICES)
}

const same = (a, b) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase()
/** What a phone sent stays with the team it was in, also after it is removed or moved: its folder keeps an entry without a code. */
const formerly = ({ id, name, role, team }) => ({ id, name, role, team, gone: true })

const json = (res, status, body) => res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body))

async function api(req, res, path) {
  // `app` tells the phone that this address does have a Rotempo server, even without a code.
  const code = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  const all = await devices()
  const me = code && all.find((d) => d.hash === hash(code))
  if (!me) return json(res, 401, { app: 'rotempo' })
  if (path === 'me' && req.method === 'GET') return json(res, 200, { app: 'rotempo', name: me.name, role: me.role, team: me.team, all: me.all })

  const [area, a, b, extra] = path.split('/')
  if (area !== 'jobs' || extra !== undefined) return json(res, 404, {})

  // A technician only writes, and only in their own folder; the lead only reads.
  if (req.method === 'PUT' && a && b === undefined) {
    if (me.role !== 'tech') return json(res, 403, {})
    if (!ID.test(a)) return json(res, 400, {})
    if (Number(req.headers['content-length']) > MAX_BYTES) return json(res, 413, {})
    const dir = join(JOBS, me.id)
    await mkdir(dir, { recursive: true, mode: 0o700 })
    const tmp = join(dir, `${randomUUID()}.tmp`)
    let size = 0
    const limit = new Transform({ transform(chunk, _enc, cb) { size += chunk.length; cb(size > MAX_BYTES ? Object.assign(new Error('too big'), { status: 413 }) : null, chunk) } })
    try {
      await pipeline(req, limit, createWriteStream(tmp, { mode: 0o600, flush: true }))
      // The old copy stays until the new one is whole.
      await rename(tmp, join(dir, `${a}.rtjob`))
    } catch (e) { await rm(tmp, { force: true }); throw e }
    return json(res, 200, { app: 'rotempo' })
  }
  if (req.method === 'GET') {
    if (me.role !== 'lead') return json(res, 403, {})
    // Folders from before teams, of phones already removed, have no entry: they belong to no team.
    const teamOf = (folder) => all.find((d) => d.id === folder)?.team
    const mine = (folder) => me.all || same(teamOf(folder), me.team)
    if (a === undefined) {
      const out = []
      for (const device of ((await readdir(JOBS).catch(missing)) ?? []).filter(mine)) for (const file of await readdir(join(JOBS, device))) {
        if (!file.endsWith('.rtjob')) continue
        out.push({ key: `${device}/${file.slice(0, -6)}`, at: Math.trunc((await stat(join(JOBS, device, file))).mtimeMs), ...(me.all ? { team: teamOf(device) } : {}) })
      }
      return json(res, 200, out.sort((x, y) => x.at - y.at))
    }
    if (!ID.test(a) || !ID.test(b ?? '')) return json(res, 400, {})
    if (!mine(a)) return json(res, 403, {})
    return sendFile(res, join(JOBS, a, `${b}.rtjob`), { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' })
  }
  return json(res, 405, {})
}

async function sendFile(res, file, headers, head = false) {
  const s = await stat(file).catch(() => undefined)
  if (!s?.isFile()) return json(res, 404, {})
  res.writeHead(200, { ...headers, 'content-length': s.size })
  if (head) return res.end()
  await pipeline(createReadStream(file), res)
}

async function serve(req, res) {
  res.setHeader('x-content-type-options', 'nosniff')
  res.setHeader('x-frame-options', 'DENY')
  let path
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { return json(res, 400, {}) }
  if (path.startsWith('/api/')) return api(req, res, path.slice(5))
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, {})
  const file = resolve(APP, `.${path.endsWith('/') ? `${path}index.html` : path}`)
  if (!file.startsWith(APP + sep) || path.includes('\0')) return json(res, 404, {})
  // Only the files with a hash in their name can be kept; the rest is asked for again, so updates arrive.
  const cache = path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
  return sendFile(res, file, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': cache }, req.method === 'HEAD')
}

const [cmd, name, role, group] = process.argv.slice(2)
const stored = await devices()
const list = stored.filter((d) => !d.gone)
/** As it was written the first time: Norte and norte are one team. */
const teamName = (team) => (!team || team === '-' ? undefined : stored.find((d) => same(d.team, team))?.team ?? team)
const addDevice = async ({ name, role, all, team }) => {
  const abc = 'ABCDEFGHJKMNPQRSTVWXYZ23456789' // without the ones that look alike
  let code = ''
  while (code.length < 20) for (const b of randomBytes(32)) if (b < 240 && code.length < 20) code += abc[b % abc.length]
  await saveDevices([...(await devices()), { id: randomUUID(), name, role, team, ...(all ? { all } : {}), hash: hash(code) }])
  console.log(`\nCódigo de ${name}: ${code.match(/.{5}/g).join('-')}\nSolo se muestra esta vez. Escríbelo en el aparato al abrir Rotempo por primera vez, o en Ajustes > Modo de trabajo.`)
}
/** `agregar` alone asks for everything, one phone after another (1.66, Joker). Ctrl+D leaves. */
async function askDevices() {
  const rl = createInterface({ input: process.stdin })
  const lines = rl[Symbol.asyncIterator]()
  const ask = async (text) => {
    process.stdout.write(text)
    const { value, done } = await lines.next()
    if (done) { console.log('\nListo.'); process.exit(0) }
    return value.trim()
  }
  const pick = { 1: 'gerente', 2: 'lider', 3: 'tecnico' }
  do {
    console.log('\nAgregar un aparato. ¿Quién lo va a usar?\n  1. Gerente (recibe lo de todos los equipos)\n  2. Líder\n  3. Técnico')
    let kind
    while (!kind) { const a = (await ask('Escribe 1, 2 o 3: ')).toLowerCase(); kind = pick[a] ?? (ROLES[a] && a) }
    const all = kind === 'gerente'
    let team
    if (!all) {
      const teams = [...new Set((await devices()).filter((d) => !d.gone && d.team).map((d) => d.team))]
      if (teams.length) console.log(`\nEquipos:\n${teams.map((x, i) => `  ${i + 1}. ${x}`).join('\n')}`)
      const a = await ask(teams.length ? 'Equipo (su número, o el nombre de uno nuevo; Enter = sin equipo): ' : '\nNombre del equipo (Enter = sin equipo): ')
      team = teams[a - 1] ?? teams.find((x) => same(x, a)) ?? (a === '-' ? undefined : a || undefined)
    }
    let who = ''
    while (!who) {
      who = await ask('Nombre de la persona: ')
      if ((await devices()).some((d) => !d.gone && same(d.name, who))) { console.log(`Ya existe ${who}. Usa otro nombre, también para su segundo aparato.`); who = '' }
    }
    await addDevice({ name: who, role: ROLES[kind], all, team })
  } while (/^s/i.test(await ask('\n¿Agregar otro? (s/n): ')))
  rl.close()
}
if (cmd === 'agregar' && !name) {
  await askDevices()
} else if (cmd === 'agregar') {
  const r = ROLES[role?.toLowerCase()]
  if (!r) throw new Error('Uso: agregar <nombre> <tecnico|lider|gerente> [equipo]. Con "agregar" solo, te lo pregunta paso a paso.')
  const all = role.toLowerCase() === 'gerente'
  if (all && group) throw new Error('El gerente recibe lo de todos los equipos: no lleva equipo.')
  if (list.some((d) => d.name.toLowerCase() === name.toLowerCase())) throw new Error(`Ya existe ${name}. Quítalo primero, o usa otro nombre para su segundo teléfono.`)
  await addDevice({ name, role: r, all, team: teamName(group) })
} else if (cmd === 'renombrar') {
  const d = list.find((x) => same(x.name, name))
  if (!name || !role) throw new Error('Uso: renombrar <nombre> <nombre nuevo>')
  if (!d) throw new Error(`No existe ${name}`)
  if (list.some((x) => x !== d && same(x.name, role))) throw new Error(`Ya existe ${role}. Usa otro nombre.`)
  await saveDevices(stored.map((x) => (x === d ? { ...d, name: role } : x)))
  console.log(`${d.name} ahora se llama ${role}. Su código es el mismo.`)
} else if (cmd === 'quitar') {
  if (!list.some((d) => same(d.name, name))) throw new Error(`No existe ${name}`)
  await saveDevices(stored.map((d) => (!d.gone && same(d.name, name) ? formerly(d) : d)))
  console.log(`${name} ya no puede entrar. Lo que ya había mandado se conserva.`)
} else if (cmd === 'lista') {
  for (const d of list) console.log(`${d.name}\t${d.all ? 'gerente' : d.role === 'lead' ? 'líder' : 'técnico'}\t${d.all ? 'todos los equipos' : d.team ?? 'sin equipo'}`)
  // Most likely a team name with a typo: what its technicians send reaches nobody.
  const members = list.filter((d) => !d.all)
  for (const team of new Set(members.map((d) => d.team))) if (!members.some((d) => d.role === 'lead' && same(d.team, team))) console.log(`Ojo: ${team ? `el equipo ${team} no tiene` : 'los que están sin equipo no tienen'} líder.`)
} else if (cmd === 'equipo') {
  const d = list.find((x) => same(x.name, name))
  if (!role) throw new Error('Uso: equipo <nombre> <equipo>  ("-" lo deja sin equipo)')
  if (!d) throw new Error(`No existe ${name}`)
  if (d.all) throw new Error(`${d.name} es gerente y ya recibe lo de todos los equipos.`)
  const team = teamName(role)
  // A new folder: the lead of the new team doesn't get what was sent to the other one.
  if (!same(d.team, team)) await saveDevices([...stored.map((x) => (x === d ? formerly(d) : x)), { ...d, id: randomUUID(), team }])
  console.log(`${d.name} está ${team ? `en el equipo ${team}` : 'sin equipo'}. Su código es el mismo.`)
} else if (cmd) {
  throw new Error(`No conozco "${cmd}". Usa: agregar, renombrar, equipo, quitar o lista.`)
} else {
  const { TLS_CERT, TLS_KEY, PORT = '8080', HOST = '127.0.0.1' } = process.env
  const handler = (req, res) => serve(req, res).catch((e) => {
    if (e.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(e)
    if (res.headersSent) res.destroy()
    else { res.setHeader('connection', 'close'); json(res, e.status ?? 500, {}) }
  })
  const server = TLS_CERT ? https.createServer({ cert: readFileSync(TLS_CERT), key: readFileSync(TLS_KEY) }, handler) : http.createServer(handler)
  // Photos over a slow connection take longer than Node's 5 minutes.
  server.requestTimeout = 30 * 60_000
  server.listen(Number(PORT), HOST, () => console.log(`Rotempo en ${TLS_CERT ? 'https' : 'http'}://${HOST}:${server.address().port}`))
}
