#!/usr/bin/env node
/**
 * Servidor de Rotempo: entrega la app (dist/) y guarda los trabajos que mandan los técnicos para que el líder los reciba.
 * Un solo archivo, sin dependencias. Instalación: docs/SERVIDOR.md
 *
 *   node rotempo-server.mjs                     arranca
 *   node rotempo-server.mjs menu                pregunta el idioma y qué hacer: agregar, ver, renombrar, cambiar de equipo o quitar
 *   node rotempo-server.mjs agregar             pregunta paso a paso: puesto, equipo y nombre
 *   node rotempo-server.mjs agregar Marco tecnico   crea el código de un teléfono (tecnico | lider)
 *   node rotempo-server.mjs agregar Ana tecnico Norte   lo mismo, en un equipo: cada líder recibe solo lo de su equipo
 *   node rotempo-server.mjs agregar Sara gerente   como un líder, pero recibe lo de todos los equipos
 *   node rotempo-server.mjs equipo Marco Norte  lo cambia de equipo, con el mismo código ("-" lo deja sin equipo)
 *   node rotempo-server.mjs renombrar Marco Junior  le cambia el nombre, con el mismo código
 *   node rotempo-server.mjs quitar Marco        ese teléfono deja de entrar
 *   node rotempo-server.mjs lista
 *
 * Variables: PORT (8080), HOST (127.0.0.1), ROTEMPO_DATA (./data), ROTEMPO_APP (../dist), ROTEMPO_LANG (en | es | it, para no preguntar el idioma), TLS_CERT y TLS_KEY (rutas, para https directo).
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
const MANAGER = ['gerente', 'manager', 'direttore']
const ROLES = { tecnico: 'tech', técnico: 'tech', tech: 'tech', technician: 'tech', lider: 'lead', líder: 'lead', lead: 'lead', responsabile: 'lead', ...Object.fromEntries(MANAGER.map((x) => [x, 'lead'])) }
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

async function api(req, res, path, query) {
  // `app` tells the phone that this address does have a Rotempo server, even without a code.
  const code = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  const all = await devices()
  const me = code && all.find((d) => d.hash === hash(code))
  if (!me) return json(res, 401, { app: 'rotempo' })
  if (path === 'me' && req.method === 'GET') {
    // Who leads each team (1.67): shown on every device, and the teams a technician can help.
    const names = (role, team) => all.filter((d) => !d.gone && d.role === role && !d.all && same(d.team, team)).map((d) => d.name)
    // The technicians of a team are only for its lead and the manager.
    const team = (name) => ({ name, leads: names('lead', name), ...(me.all ? { techs: names('tech', name) } : {}) })
    const teams = [...new Map(all.filter((d) => !d.gone && d.team).map((d) => [d.team.toLowerCase(), d.team])).values()].sort()
    // Those without a team are one among them (see docs/SERVIDOR.md): the manager sees them too.
    if (me.all && all.some((d) => !d.gone && !d.all && !d.team)) teams.push('')
    return json(res, 200, { app: 'rotempo', name: me.name, role: me.role, team: me.team, all: me.all, ...(me.all ? {} : { leads: names('lead', me.team) }), ...(me.role === 'lead' && !me.all ? { techs: names('tech', me.team) } : {}), teams: teams.map(team) })
  }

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
    // Work done for another team (1.67): its lead gets it too. Kept beside the job, also for when it is deleted.
    const helped = join(dir, `${a}.help`), help = query.get('help')
    const team = help && all.find((d) => d.team && same(d.team, help))?.team
    let size = 0
    const limit = new Transform({ transform(chunk, _enc, cb) { size += chunk.length; cb(size > MAX_BYTES ? Object.assign(new Error('too big'), { status: 413 }) : null, chunk) } })
    try {
      await pipeline(req, limit, createWriteStream(tmp, { mode: 0o600, flush: true }))
      // The old copy stays until the new one is whole.
      await rename(tmp, join(dir, `${a}.rtjob`))
      if (team) await writeFile(helped, team, { mode: 0o600 })
      else await rm(helped, { force: true })
    } catch (e) { await rm(tmp, { force: true }); throw e }
    return json(res, 200, { app: 'rotempo' })
  }
  if (req.method === 'GET') {
    if (me.role !== 'lead') return json(res, 403, {})
    // Folders from before teams, of phones already removed, have no entry: they belong to no team.
    const teamOf = (folder) => all.find((d) => d.id === folder)?.team
    const helps = async (folder, job) => !!me.team && same(await readFile(join(JOBS, folder, `${job.replace(/_deleted$/, '')}.help`), 'utf8').catch(missing), me.team)
    const mine = async (folder, job) => me.all || same(teamOf(folder), me.team) || helps(folder, job)
    if (a === undefined) {
      const out = []
      for (const device of (await readdir(JOBS).catch(missing)) ?? []) for (const file of await readdir(join(JOBS, device))) {
        if (!file.endsWith('.rtjob') || !(await mine(device, file.slice(0, -6)))) continue
        out.push({ key: `${device}/${file.slice(0, -6)}`, at: Math.trunc((await stat(join(JOBS, device, file))).mtimeMs), ...(me.all ? { team: teamOf(device) } : {}) })
      }
      return json(res, 200, out.sort((x, y) => x.at - y.at))
    }
    if (!ID.test(a) || !ID.test(b ?? '')) return json(res, 400, {})
    if (!(await mine(a, b))) return json(res, 403, {})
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
  let path, query
  try { const url = new URL(req.url, 'http://x'); path = decodeURIComponent(url.pathname); query = url.searchParams } catch { return json(res, 400, {}) }
  if (path.startsWith('/api/')) return api(req, res, path.slice(5), query)
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, {})
  const file = resolve(APP, `.${path.endsWith('/') ? `${path}index.html` : path}`)
  if (!file.startsWith(APP + sep) || path.includes('\0')) return json(res, 404, {})
  // Only the files with a hash in their name can be kept; the rest is asked for again, so updates arrive.
  const cache = path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
  return sendFile(res, file, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': cache }, req.method === 'HEAD')
}

/** What the commands say, in the three languages of the app. `askLanguage` picks one. */
const TEXTS = {
  en: {
    pick: (n) => `Type a number from 1 to ${n}: `, yes: /^y/i, done: 'Done.',
    menu: ['Add a device', 'See the list', 'Change a name', 'Change the team', 'Remove a device', 'Exit'], what: 'What do you want to do?',
    who: 'Add a device. Who will use it?', roles: ['Manager (gets what every team sends)', 'Lead', 'Technician'],
    role: { manager: 'manager', lead: 'lead', tech: 'technician' }, every: 'all teams', noTeam: 'no team',
    teams: 'Teams:', teamPick: 'Team (its number, or the name of a new one; Enter = no team): ', teamNew: 'Team name (Enter = no team): ',
    person: "Person's name: ", another: 'Add another one? (y/n): ', device: 'Device (its number or its name; Enter = go back): ', newName: 'New name: ', none: 'There are no devices yet.',
    sure: (n) => `Remove ${n}? Its code stops working and can't be brought back. (y/n): `,
    code: (n, c) => `Code for ${n}: ${c}\nIt is only shown this once. Type it on the device when you first open Rotempo, or in Settings > Work mode.`,
    exists: (n) => `${n} already exists. Use another name, also for a person's second device.`, unknown: (n) => `There is no ${n}`,
    renamed: (a, b) => `${a} is now called ${b}. The code is the same.`, removed: (n) => `${n} can no longer get in. What was already sent is kept.`,
    moved: (n, t) => `${n} is ${t ? `in team ${t}` : 'in no team'}. The code is the same.`, isManager: (n) => `${n} is a manager and already gets what every team sends.`,
    managerTeam: 'The manager gets what every team sends: no team goes here.', noLead: (t) => `Careful: ${t ? `team ${t} has` : 'the ones with no team have'} no lead.`,
    usage: { agregar: 'Usage: agregar <name> <technician|lead|manager> [team]. "agregar" alone asks step by step.', renombrar: 'Usage: renombrar <name> <new name>', equipo: 'Usage: equipo <name> <team>  ("-" leaves it with no team)' },
    command: (c) => `Unknown command "${c}". Use: menu, agregar (add), renombrar (rename), equipo (team), quitar (remove) or lista (list).`,
  },
  es: {
    pick: (n) => `Escribe un número del 1 al ${n}: `, yes: /^s/i, done: 'Listo.',
    menu: ['Agregar un aparato', 'Ver la lista', 'Cambiar un nombre', 'Cambiar de equipo', 'Quitar un aparato', 'Salir'], what: '¿Qué quieres hacer?',
    who: 'Agregar un aparato. ¿Quién lo va a usar?', roles: ['Gerente (recibe lo de todos los equipos)', 'Líder', 'Técnico'],
    role: { manager: 'gerente', lead: 'líder', tech: 'técnico' }, every: 'todos los equipos', noTeam: 'sin equipo',
    teams: 'Equipos:', teamPick: 'Equipo (su número, o el nombre de uno nuevo; Enter = sin equipo): ', teamNew: 'Nombre del equipo (Enter = sin equipo): ',
    person: 'Nombre de la persona: ', another: '¿Agregar otro? (s/n): ', device: 'Aparato (su número o su nombre; Enter = regresar): ', newName: 'Nombre nuevo: ', none: 'Todavía no hay aparatos.',
    sure: (n) => `¿Quitar a ${n}? Su código deja de servir y no se puede recuperar. (s/n): `,
    code: (n, c) => `Código de ${n}: ${c}\nSolo se muestra esta vez. Escríbelo en el aparato al abrir Rotempo por primera vez, o en Ajustes > Modo de trabajo.`,
    exists: (n) => `Ya existe ${n}. Usa otro nombre, también para el segundo aparato de una persona.`, unknown: (n) => `No existe ${n}`,
    renamed: (a, b) => `${a} ahora se llama ${b}. Su código es el mismo.`, removed: (n) => `${n} ya no puede entrar. Lo que ya había mandado se conserva.`,
    moved: (n, t) => `${n} está ${t ? `en el equipo ${t}` : 'sin equipo'}. Su código es el mismo.`, isManager: (n) => `${n} es gerente y ya recibe lo de todos los equipos.`,
    managerTeam: 'El gerente recibe lo de todos los equipos: no lleva equipo.', noLead: (t) => `Ojo: ${t ? `el equipo ${t} no tiene` : 'los que están sin equipo no tienen'} líder.`,
    usage: { agregar: 'Uso: agregar <nombre> <tecnico|lider|gerente> [equipo]. Con "agregar" solo, te lo pregunta paso a paso.', renombrar: 'Uso: renombrar <nombre> <nombre nuevo>', equipo: 'Uso: equipo <nombre> <equipo>  ("-" lo deja sin equipo)' },
    command: (c) => `No conozco "${c}". Usa: menu, agregar, renombrar, equipo, quitar o lista.`,
  },
  it: {
    pick: (n) => `Scrivi un numero da 1 a ${n}: `, yes: /^s/i, done: 'Fatto.',
    menu: ['Aggiungere un dispositivo', "Vedere l'elenco", 'Cambiare un nome', 'Cambiare squadra', 'Togliere un dispositivo', 'Uscire'], what: 'Cosa vuoi fare?',
    who: 'Aggiungere un dispositivo. Chi lo userà?', roles: ['Direttore (riceve i lavori di tutte le squadre)', 'Responsabile', 'Tecnico'],
    role: { manager: 'direttore', lead: 'responsabile', tech: 'tecnico' }, every: 'tutte le squadre', noTeam: 'nessuna squadra',
    teams: 'Squadre:', teamPick: 'Squadra (il suo numero, o il nome di una nuova; Invio = nessuna squadra): ', teamNew: 'Nome della squadra (Invio = nessuna squadra): ',
    person: 'Nome della persona: ', another: 'Aggiungerne un altro? (s/n): ', device: 'Dispositivo (il suo numero o il suo nome; Invio = indietro): ', newName: 'Nuovo nome: ', none: 'Non ci sono ancora dispositivi.',
    sure: (n) => `Togliere ${n}? Il suo codice non funzionerà più e non si può recuperare. (s/n): `,
    code: (n, c) => `Codice di ${n}: ${c}\nSi vede solo questa volta. Scrivilo sul dispositivo quando apri Rotempo per la prima volta, o in Impostazioni > Modalità di lavoro.`,
    exists: (n) => `${n} esiste già. Usa un altro nome, anche per il secondo dispositivo di una persona.`, unknown: (n) => `${n} non esiste`,
    renamed: (a, b) => `${a} ora si chiama ${b}. Il codice è lo stesso.`, removed: (n) => `${n} non può più entrare. Quello che aveva già inviato si conserva.`,
    moved: (n, t) => `${n} è ${t ? `nella squadra ${t}` : 'senza squadra'}. Il codice è lo stesso.`, isManager: (n) => `${n} è direttore e riceve già i lavori di tutte le squadre.`,
    managerTeam: 'Il direttore riceve i lavori di tutte le squadre: non ha squadra.', noLead: (t) => `Attenzione: ${t ? `la squadra ${t} non ha` : 'chi è senza squadra non ha'} un responsabile.`,
    usage: { agregar: 'Uso: agregar <nome> <tecnico|responsabile|direttore> [squadra]. Con "agregar" da solo, lo chiede passo per passo.', renombrar: 'Uso: renombrar <nome> <nome nuovo>', equipo: 'Uso: equipo <nome> <squadra>  ("-" lo lascia senza squadra)' },
    command: (c) => `Non conosco "${c}". Usa: menu, agregar (aggiungere), renombrar (rinominare), equipo (squadra), quitar (togliere) o lista (elenco).`,
  },
}
let say = TEXTS.en
let lines
const ask = async (text) => {
  lines ??= createInterface({ input: process.stdin })[Symbol.asyncIterator]()
  process.stdout.write(text)
  const { value, done } = await lines.next()
  if (done) { console.log(`\n${say.done}`); process.exit(0) } // Ctrl+D
  return value.trim()
}
const choose = async (title, options) => {
  console.log(`\n${title}\n${options.map((x, i) => `  ${i + 1}. ${x}`).join('\n')}`)
  for (;;) { const n = Number(await ask(say.pick(options.length))); if (options[n - 1]) return n }
}
/** First of all, every time (1.66, Joker). A script gets English, or what ROTEMPO_LANG says. */
async function askLanguage(always) {
  const set = process.env.ROTEMPO_LANG
  if (Object.hasOwn(TEXTS, set ?? '')) say = TEXTS[set]
  else if (always || (process.stdin.isTTY && process.stdout.isTTY)) {
    console.log('\nLanguage / Idioma / Lingua\n  1. English\n  2. Español\n  3. Italiano')
    let a
    while (!['', '1', '2', '3'].includes(a)) a = await ask('1, 2, 3 (Enter = English): ')
    say = [TEXTS.en, TEXTS.es, TEXTS.it][(a || 1) - 1]
  }
}

const active = async () => (await devices()).filter((d) => !d.gone)
/** As it was written the first time: Norte and norte are one team. */
const teamName = async (team) => (!team || team === '-' ? undefined : (await devices()).find((d) => same(d.team, team))?.team ?? team)
const find = async (name) => {
  const d = (await active()).find((x) => same(x.name, name))
  if (!d) throw new Error(say.unknown(name))
  return d
}
const free = async (name, except) => { if ((await active()).some((d) => d.id !== except && same(d.name, name))) throw new Error(say.exists(name)) }
const roleOf = (d) => say.role[d.all ? 'manager' : d.role]

async function add({ name, role, all, team }) {
  await free(name)
  const abc = 'ABCDEFGHJKMNPQRSTVWXYZ23456789' // without the ones that look alike
  let code = ''
  while (code.length < 20) for (const b of randomBytes(32)) if (b < 240 && code.length < 20) code += abc[b % abc.length]
  await saveDevices([...(await devices()), { id: randomUUID(), name, role, team: await teamName(team), ...(all ? { all } : {}), hash: hash(code) }])
  console.log(`\n${say.code(name, code.match(/.{5}/g).join('-'))}`)
}
async function renameDevice(name, to) {
  const d = await find(name)
  await free(to, d.id)
  await saveDevices((await devices()).map((x) => (x.id === d.id ? { ...x, name: to } : x)))
  console.log(say.renamed(d.name, to))
}
async function remove(name) {
  const d = await find(name)
  await saveDevices((await devices()).map((x) => (x.id === d.id ? formerly(x) : x)))
  console.log(say.removed(d.name))
}
async function move(name, to) {
  const d = await find(name)
  if (d.all) throw new Error(say.isManager(d.name))
  const team = await teamName(to)
  // A new folder: the lead of the new team doesn't get what was sent to the other one.
  if (!same(d.team, team)) await saveDevices([...(await devices()).map((x) => (x.id === d.id ? formerly(x) : x)), { ...d, id: randomUUID(), team }])
  console.log(say.moved(d.name, team))
}
async function show() {
  const list = await active()
  for (const d of list) console.log(`${d.name}\t${roleOf(d)}\t${d.all ? say.every : d.team ?? say.noTeam}`)
  // Most likely a team name with a typo: what its technicians send reaches nobody.
  const members = list.filter((d) => !d.all)
  for (const team of new Set(members.map((d) => d.team))) if (!members.some((d) => d.role === 'lead' && same(d.team, team))) console.log(say.noLead(team))
}

async function askTeam() {
  const teams = [...new Set((await active()).filter((d) => d.team).map((d) => d.team))]
  if (teams.length) console.log(`\n${say.teams}\n${teams.map((x, i) => `  ${i + 1}. ${x}`).join('\n')}`)
  for (;;) {
    const a = await ask(teams.length ? say.teamPick : `\n${say.teamNew}`)
    if (!teams.length || !/^\d+$/.test(a)) return a
    if (teams[a - 1]) return teams[a - 1]
  }
}
/** A name that nobody has yet. */
async function askName(text, except) {
  for (;;) {
    const name = await ask(text)
    if (name) try { await free(name, except); return name } catch (e) { console.log(e.message) }
  }
}
async function askDevices() {
  do {
    const kind = await choose(say.who, say.roles)
    const team = kind === 1 ? undefined : await askTeam()
    await add({ name: await askName(say.person), role: kind === 3 ? 'tech' : 'lead', all: kind === 1, team })
  } while (say.yes.test(await ask(`\n${say.another}`)))
}
async function menu() {
  for (;;) {
    const n = await choose(say.what, say.menu)
    if (n === 6) return
    if (n === 1) { await askDevices(); continue }
    const list = await active()
    console.log('')
    if (!list.length) { console.log(say.none); continue }
    if (n === 2) { await show(); continue }
    console.log(list.map((d, i) => `  ${i + 1}. ${d.name} (${roleOf(d)}, ${d.all ? say.every : d.team ?? say.noTeam})`).join('\n'))
    const a = await ask(say.device)
    if (!a) continue
    try {
      const d = list[a - 1] ?? await find(a)
      if (n === 3) await renameDevice(d.name, await askName(say.newName, d.id))
      else if (n === 5) { if (say.yes.test(await ask(say.sure(d.name)))) await remove(d.name) }
      else if (d.all) console.log(say.isManager(d.name))
      else await move(d.name, await askTeam())
    } catch (e) { console.log(e.message) }
  }
}

const [cmd, name, role, group] = process.argv.slice(2)
async function command() {
  await askLanguage(cmd === 'menu' || (cmd === 'agregar' && !name))
  if (cmd === 'menu') await menu()
  else if (cmd === 'agregar' && !name) await askDevices()
  else if (cmd === 'agregar') {
    const word = role?.toLowerCase() ?? ''
    if (!Object.hasOwn(ROLES, word)) throw new Error(say.usage.agregar)
    const all = MANAGER.includes(word)
    if (all && group) throw new Error(say.managerTeam)
    await add({ name, role: ROLES[word], all, team: group })
  } else if (cmd === 'renombrar' || cmd === 'equipo') {
    if (!name || !role) throw new Error(say.usage[cmd])
    await (cmd === 'equipo' ? move : renameDevice)(name, role)
  } else if (cmd === 'quitar') await remove(name)
  else if (cmd === 'lista') await show()
  else throw new Error(say.command(cmd))
}
if (cmd) {
  try { await command(); process.exit(0) } catch (e) { console.error(e.code ? e : e.message); process.exit(1) }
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
  server.listen(Number(PORT), HOST, () => console.log(`Rotempo: ${TLS_CERT ? 'https' : 'http'}://${HOST}:${server.address().port}`))
}
