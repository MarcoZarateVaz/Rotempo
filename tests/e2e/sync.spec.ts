import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { PIN, completeSetup, finishJob, jobMenu, openControl, typePin } from './helpers.ts'

// The real server (server/rotempo-server.mjs), with the build the other tests use.
let server: ChildProcess, base = '', env: NodeJS.ProcessEnv
const cli = (...args: string[]) => execFileSync(process.execPath, ['server/rotempo-server.mjs', ...args], { env }).toString()
const addPhone = (name: string, role: string) => /: ([A-Z0-9-]{23})/.exec(cli('agregar', name, role))![1]!

test.beforeEach(async () => {
  env = { ...process.env, ROTEMPO_DATA: test.info().outputPath('data'), ROTEMPO_APP: join(process.cwd(), 'dist'), PORT: '0', ROTEMPO_LANG: 'es' }
  server = spawn(process.execPath, ['server/rotempo-server.mjs'], { env })
  base = await new Promise((resolve) => server.stdout!.on('data', (d: Buffer) => { const m = /http:\/\/\S+/.exec(d.toString()); if (m) resolve(`${m[0]}/`) }))
})
test.afterEach(() => { server.kill() })

async function phone(browser: Browser, tech?: string): Promise<Page> {
  const page = await (await browser.newContext({ baseURL: base, serviceWorkers: 'block' })).newPage()
  await completeSetup(page, { tech })
  return page
}
const panel = (page: Page) => page.locator('section', { has: page.getByRole('heading', { name: 'Cómo se pasan los trabajos' }) })
async function turnOn(page: Page, code: string) {
  await page.goto('./#/admin/settings/mode')
  await panel(page).getByRole('button', { name: /^Sincronizado/ }).click()
  await panel(page).getByLabel('Parte 1 de 4').fill(code)
  await panel(page).getByRole('button', { name: 'Conectar' }).click()
}
async function work(page: Page, name: string, order: string) {
  await page.goto('./#/work')
  await page.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await page.getByLabel('Número de orden').fill(order)
  await page.getByLabel('Modelo', { exact: true }).fill('VP-730')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await openControl(page, order)
  await page.getByRole('button', { name: `Entrada: ${name}` }).click()
  await expect(page.getByRole('button', { name: `Salida: ${name}` })).toBeVisible()
  await finishJob(page, order, 'Solo terminé mi parte')
}

/** Now, without waiting for the minute. */
async function look(lead: Page) {
  await lead.goto('./#/admin/settings/mode')
  await panel(lead).getByRole('button', { name: 'Sincronizar ahora' }).click()
  await lead.goto('./#/admin/jobs')
}

test('finished jobs reach the lead by themselves; a repeated name is asked, and a removed phone is told', async ({ browser }) => {
  test.setTimeout(240_000)
  const ana = await phone(browser, 'Ana'), juan = await phone(browser, 'Juan'), juan2 = await phone(browser, 'Juan'), lead = await phone(browser)
  // A technician's code doesn't open the lead's phone.
  const anaCode = addPhone('Ana', 'tecnico')
  await turnOn(lead, anaCode)
  await expect(panel(lead).getByText(/es de un técnico \(Ana\)/)).toBeVisible()
  await panel(lead).getByLabel('Parte 1 de 4').fill(addPhone('Kevin', 'lider'))
  await panel(lead).getByRole('button', { name: 'Conectar' }).click()
  await expect(panel(lead).getByRole('button', { name: /^Sincronizado/, pressed: true })).toBeVisible()
  await turnOn(ana, anaCode)
  await expect(panel(ana).getByText(/Última sincronización: \d/)).toBeVisible()

  // Locked: the mode, the name and starting over need the code of the phone (1.66).
  await expect(panel(ana).getByRole('button', { name: /^Sin internet/ })).toBeDisabled()
  await ana.goto('./#/admin/settings/phone')
  await expect(ana.getByText('se asignan en el servidor')).toBeVisible()
  await expect(ana.getByRole('button', { name: /^Cambiar/ })).toHaveCount(0)
  await ana.goto('./#/admin/settings/backup')
  await expect(ana.getByText('primero sal del modo Sincronizado')).toBeVisible()
  await expect(ana.getByRole('button', { name: 'Borrar todo' })).toHaveCount(0)
  await lead.goto('./#/admin/people')
  await expect(lead.getByText('llegan del servidor')).toBeVisible()
  await expect(lead.getByRole('button', { name: 'Agregar persona' })).toHaveCount(0)
  await ana.goto('./#/admin/settings/mode')
  await panel(ana).getByRole('button', { name: 'Cambiar modo o código' }).click()
  await panel(ana).getByLabel('Parte 1 de 4').fill('AAAAA-AAAAA-AAAAA-AAAAA')
  await panel(ana).getByRole('button', { name: 'Continuar' }).click()
  await expect(panel(ana).getByText('Ese no es el código')).toBeVisible()
  await panel(ana).getByLabel('Parte 1 de 4').fill(anaCode.toLowerCase())
  await panel(ana).getByRole('button', { name: 'Continuar' }).click()
  // Off and on again, without the code.
  await panel(ana).getByRole('button', { name: /^Sin internet/ }).click()
  await panel(ana).getByRole('button', { name: /^Sincronizado/ }).click()
  await expect(panel(ana).getByRole('button', { name: /^Sincronizado/, pressed: true })).toBeVisible()

  await work(ana, 'Ana', '300101')
  await expect(ana.getByRole('dialog', { name: 'Trabajo terminado' })).toBeHidden()
  await ana.goto('./#/work')
  await expect(ana.getByTestId('to-send')).toBeVisible()
  await expect(ana.getByTestId('to-send')).toBeHidden({ timeout: 45_000 })

  await look(lead)
  await expect(lead.getByTestId('sync-arrived')).toContainText('Llegó 1 trabajo')
  await expect(lead.getByTestId('job-card').filter({ hasText: 'WO-300101' })).toHaveCount(1)
  // Not looked at yet: still there after closing the app.
  await lead.reload()
  await lead.getByTestId('sync-arrived').getByRole('button', { name: 'Ver' }).click()
  const done = lead.getByRole('dialog', { name: 'Archivos importados' })
  await expect(done).toContainText('Ana')
  await expect(done).toContainText('WO-300101')
  await done.getByRole('button', { name: 'Cerrar' }).click()
  await expect(lead.getByTestId('sync-arrived')).toBeHidden()

  // Two called Juan but for the accent: the second waits for the lead's answer.
  await turnOn(juan, addPhone('Juan', 'tecnico'))
  await work(juan, 'Juan', '300102')
  await juan.goto('./#/work')
  await turnOn(juan2, addPhone('Juán', 'tecnico'))
  await work(juan2, 'Juán', '300103')
  await juan2.goto('./#/work')
  await expect(juan.getByTestId('to-send')).toBeHidden({ timeout: 45_000 })
  await look(lead)
  await expect(lead.getByTestId('job-card').filter({ hasText: 'WO-300102' })).toHaveCount(1)
  await expect(juan2.getByTestId('to-send')).toBeHidden({ timeout: 45_000 })
  await look(lead)
  await expect(lead.getByTestId('sync-held')).toBeVisible()
  await expect(lead.getByTestId('job-card').filter({ hasText: 'WO-300103' })).toHaveCount(0)
  await lead.getByTestId('sync-held').getByRole('button', { name: 'Responder' }).click()
  const dlg = lead.getByRole('dialog', { name: /Importar 1/ })
  await dlg.getByRole('radio', { name: 'No, es otra persona' }).check()
  await dlg.getByRole('button', { name: 'Importar todos' }).click()
  await done.getByRole('button', { name: 'Cerrar' }).click()
  await expect(lead.getByTestId('sync-held')).toBeHidden()
  await expect(lead.getByTestId('job-card')).toHaveCount(3)

  // Nothing comes twice.
  await lead.reload()
  await lead.goto('./#/admin/settings/mode')
  await panel(lead).getByRole('button', { name: 'Sincronizar ahora' }).click()
  await expect(panel(lead).getByText(/Última sincronización: \d/)).toBeVisible()
  await lead.goto('./#/admin/jobs')
  await expect(lead.getByTestId('job-card')).toHaveCount(3)

  cli('quitar', 'Ana')
  await ana.goto('./#/admin/settings/mode')
  await panel(ana).getByRole('button', { name: 'Sincronizar ahora' }).click()
  await expect(panel(ana).getByTestId('sync-problem')).toContainText('ya no acepta este teléfono')
})

test('an open job reaches the lead with every change; the floating button refreshes on both phones', async ({ browser }) => {
  test.setTimeout(120_000)
  const ana = await phone(browser, 'Ana'), lead = await phone(browser)
  const refresh = (p: Page) => p.getByTestId('sync-button')
  await expect(refresh(ana)).toBeHidden()
  await turnOn(ana, addPhone('Ana', 'tecnico'))
  await turnOn(lead, addPhone('Kevin', 'lider'))
  await expect(refresh(lead)).toContainText(/Última: \d/)
  await ana.goto('./#/work')
  await ana.getByRole('link', { name: 'Nuevo trabajo' }).click()
  await expect(refresh(ana)).toBeHidden()
  await ana.getByLabel('Número de orden').fill('300105')
  await ana.getByLabel('Modelo', { exact: true }).fill('VP-730')
  await ana.getByRole('button', { name: 'Guardar' }).click()
  await openControl(ana, '300105')
  await ana.getByRole('button', { name: 'Entrada: Ana' }).click()
  await expect(ana.getByRole('button', { name: 'Salida: Ana' })).toBeVisible()
  await refresh(ana).click()
  await lead.goto('./#/admin/jobs')
  const card = lead.getByTestId('job-card').filter({ hasText: 'WO-300105' })
  // The technician's upload may still be on its way.
  await expect(async () => { await refresh(lead).click(); await expect(card.getByTestId('working-now')).toContainText('Ana trabaja en esto desde', { timeout: 1000 }) }).toPass({ timeout: 15_000 })
  await expect(card.getByTestId('job-card-stage')).toContainText(/Etapa: \S/)
  // A new name on their phone is still the same person for the lead.
  cli('renombrar', 'Ana', 'Anita')
  await ana.goto('./#/admin/settings/phone')
  await refresh(ana).click()
  await expect(ana.getByText('Técnico: Anita')).toBeVisible()
  await openControl(ana, '300105')
  // Nothing to look at: no notice for a job that goes on.
  await expect(lead.getByTestId('sync-arrived')).toBeHidden()
  // Out again, and nobody touches a button: it gets there too.
  await ana.getByRole('button', { name: 'Salida: Anita' }).click()
  await expect(card.getByTestId('working-now')).toBeHidden({ timeout: 70_000 })
  await expect(card.getByTestId('job-card-crew')).toHaveText(/Anita$/)
  await expect(card).toHaveCount(1)
  await expect(lead.getByText('Abiertos 1')).toBeVisible()
})

test('a job deleted by a technician: the lead is told, and keeps it or deletes it', async ({ browser }) => {
  test.setTimeout(150_000)
  const ana = await phone(browser, 'Ana'), lead = await phone(browser)
  await turnOn(ana, addPhone('Ana', 'tecnico'))
  await turnOn(lead, addPhone('Kevin', 'lider'))
  await work(ana, 'Ana', '300106')
  await work(ana, 'Ana', '300107')
  await lead.goto('./#/admin/jobs')
  const notice = lead.getByTestId('deleted-notice'), question = lead.getByTestId('deleted-question')
  const sync = async (check: () => Promise<void>) => expect(async () => {
    await ana.getByTestId('sync-button').click()
    await lead.getByTestId('sync-button').click()
    await check()
  }).toPass({ timeout: 30_000 })
  const card = (order: string) => lead.getByTestId('job-card').filter({ hasText: `WO-${order}` })
  await ana.goto('./#/admin/jobs')
  await sync(async () => { for (const o of ['300106', '300107']) await expect(card(o)).toHaveCount(1, { timeout: 1000 }) })

  const remove = async (order: string) => {
    await ana.goto('./#/admin/jobs')
    await ana.getByRole('button', { name: 'Todos', exact: true }).click()
    await ana.getByTestId('job-card').filter({ hasText: `WO-${order}` }).click()
    await jobMenu(ana, 'Borrar')
    await typePin(ana, PIN)
    await expect(ana).toHaveURL(/#\/admin\/jobs$/)
  }
  await remove('300106')
  await sync(async () => { await expect(notice).toContainText('Un técnico borró un trabajo', { timeout: 1000 }) })
  await notice.getByRole('link', { name: /WO-300106.*Lo borró Ana/ }).click()
  await expect(question).toContainText('Ana borró este trabajo')
  await question.getByRole('button', { name: 'Conservar' }).click()
  await expect(question).toBeHidden()
  // Erased for good there: it was already answered, so nobody asks again.
  await ana.getByRole('link', { name: 'Papelera (1)' }).click()
  await ana.getByRole('button', { name: /^Borrar para siempre: / }).click()
  await typePin(ana, PIN)
  await expect(ana.getByText('La papelera está vacía.')).toBeVisible()

  await remove('300107')
  await lead.goto('./#/admin/jobs')
  await sync(async () => { await expect(notice).toContainText('WO-300107', { timeout: 1000 }) })
  await expect(notice).not.toContainText('WO-300106')
  // Three taps: open, delete, confirm.
  await notice.getByRole('link', { name: /WO-300107/ }).click()
  await question.getByRole('button', { name: 'Borrar' }).click()
  await lead.getByRole('dialog', { name: 'Borrar trabajo' }).getByRole('button', { name: 'Borrar' }).click()
  await expect(lead.getByRole('link', { name: 'Papelera (1)' })).toBeVisible()
  await expect(notice).toBeHidden()
  await expect(card('300106')).toHaveCount(1)
  await expect(card('300107')).toHaveCount(0)

  // Taken out of the trash by the technician: the lead has it again.
  await ana.getByRole('link', { name: 'Papelera (1)' }).click()
  await ana.getByRole('button', { name: /^Restaurar: / }).click()
  await sync(async () => { await expect(card('300107')).toHaveCount(1, { timeout: 1000 }) })
  await expect(notice).toBeHidden()
})

test('a new phone is set up with its code: role, name and team come from the server', async ({ browser }) => {
  // Asked step by step: technician of Norte, a lead of that team by its number, and a manager without one.
  const out = execFileSync(process.execPath, ['server/rotempo-server.mjs', 'agregar'], { env, input: '3\nNorte\nAna López\ns\n2\n1\nana lópez\nKevin\ns\n9\n1\nSara\nn\n' }).toString()
  const codes = [...out.matchAll(/: ([A-Z0-9-]{23})/g)].map((m) => m[1]!)
  expect(cli('lista')).toContain('Ana López\ttécnico\tNorte\nKevin\tlíder\tNorte\nSara\tgerente\ttodos los equipos')
  const start = async () => {
    const page = await (await browser.newContext({ baseURL: base, serviceWorkers: 'block' })).newPage()
    await page.goto('./')
    await page.getByRole('button', { name: 'Español' }).click()
    await page.getByRole('button', { name: 'Siguiente' }).click()
    await page.getByRole('button', { name: /^Sincronizado/ }).click()
    return page
  }
  const ana = await start()
  const box = (n: number) => ana.getByLabel(`Parte ${n} de 4`)
  await box(1).click()
  // Each full box goes on to the next; deleting in an empty one goes back.
  await ana.keyboard.type(codes[0]!.replaceAll('-', '').slice(0, 10).toLowerCase())
  await expect(box(3)).toBeFocused()
  await ana.keyboard.press('Backspace')
  await expect(box(2)).toBeFocused()
  await box(3).click()
  await ana.keyboard.type(codes[0]!.replaceAll('-', '').slice(10))
  // One more in a full box changes nothing.
  await box(1).click()
  await ana.keyboard.press('End')
  await ana.keyboard.type('Z')
  for (const n of [1, 2, 3, 4]) await expect(box(n)).toHaveValue(codes[0]!.split('-')[n - 1]!)
  await ana.keyboard.press('Enter')
  await expect(ana.getByRole('status')).toContainText(/Ana López.*Técnico.*Equipo: Norte/s)
  await ana.getByRole('button', { name: 'Siguiente' }).click()
  await typePin(ana, PIN)
  await expect(ana.getByRole('heading', { name: 'Confirma tu PIN' })).toBeVisible()
  await typePin(ana, PIN)
  await ana.getByRole('button', { name: 'Empezar' }).click()
  await expect(ana.getByTestId('sync-team')).toHaveText('Norte')
  await ana.goto('./#/admin/settings/phone')
  await expect(ana.getByText('Técnico: Ana López')).toBeVisible()
  const boss = await start()
  await boss.getByLabel('Parte 1 de 4').fill(codes[2]!)
  await boss.getByRole('button', { name: 'Conectar' }).click()
  await expect(boss.getByRole('status')).toContainText(/Sara.*(Gerente|Manager).*Todos los equipos/s)
})

test('teams: each lead gets only what their technicians send', async () => {
  const code: Record<string, string> = {}
  for (const [name, role, team] of [['Ana', 'tecnico', 'Norte'], ['Kevin', 'lider', 'norte'], ['Juan', 'tecnico', 'Sur'], ['Luis', 'lider', 'Sur'], ['Eva', 'tecnico', ''], ['Rosa', 'lider', ''], ['Sara', 'gerente', '']] as const) {
    code[name] = /: ([A-Z0-9-]{23})/.exec(cli('agregar', name, role, ...(team ? [team] : [])))![1]!
  }
  const api = (who: string, path: string, init: RequestInit = {}) => fetch(`${base}api/${path}`, { ...init, headers: { authorization: `Bearer ${code[who]}` } })
  const send = async (who: string, job: string) => expect((await api(who, `jobs/${job}`, { method: 'PUT', body: who })).status).toBe(200)
  const keys = async (who: string) => ((await (await api(who, 'jobs')).json()) as Array<{ key: string }>).map((j) => j.key)
  const jobs = async (who: string) => (await keys(who)).map((k) => k.split('/')[1]).sort()
  await send('Ana', 'a1')
  await send('Juan', 'j1')
  await send('Eva', 'e1')
  expect([await jobs('Kevin'), await jobs('Luis'), await jobs('Rosa')]).toEqual([['a1'], ['j1'], ['e1']])
  // The manager gets them all, and whose they are.
  expect(((await (await api('Sara', 'jobs')).json()) as Array<{ key: string; team?: string }>).map((j) => [j.key.split('/')[1], j.team]).sort()).toEqual([['a1', 'Norte'], ['e1', undefined], ['j1', 'Sur']])
  // Not by asking for it by name either.
  const key = (await keys('Kevin'))[0]!
  expect((await api('Kevin', `jobs/${key}`)).status).toBe(200)
  expect((await api('Luis', `jobs/${key}`)).status).toBe(403)
  expect(await (await api('Ana', 'me')).json()).toMatchObject({ team: 'Norte' })

  // Another name, same code and same folder.
  expect(cli('renombrar', 'ana', 'Anita')).toContain('Su código es el mismo')
  expect(() => cli('renombrar', 'Anita', 'juan')).toThrow(/Ya existe juan/)
  expect(await (await api('Ana', 'me')).json()).toMatchObject({ name: 'Anita', team: 'Norte' })
  expect(await jobs('Kevin')).toEqual(['a1'])
  cli('renombrar', 'Anita', 'Ana')

  // Help to another team: its lead gets that one too, also when it is deleted later, until it is no longer help.
  await api('Ana', 'jobs/h1?help=SUR', { method: 'PUT', body: 'x' })
  await api('Ana', 'jobs/h1_deleted', { method: 'PUT', body: 'x' })
  expect([await jobs('Kevin'), await jobs('Luis'), await jobs('Rosa')]).toEqual([['a1', 'h1', 'h1_deleted'], ['h1', 'h1_deleted', 'j1'], ['e1']])
  expect((await api('Luis', `jobs/${key.split('/')[0]}/h1`)).status).toBe(200)
  for (const help of ['', '?help=Nadie']) {
    await api('Ana', `jobs/h1${help}`, { method: 'PUT', body: 'x' })
    expect(await jobs('Luis')).toEqual(['j1'])
  }
  const files = join(env.ROTEMPO_DATA!, 'jobs', key.split('/')[0]!)
  for (const f of ['h1.rtjob', 'h1_deleted.rtjob']) rmSync(join(files, f))

  // To another team with the same code: what was sent before stays where it was.
  expect(cli('equipo', 'ana', 'SUR')).toContain('en el equipo Sur')
  await send('Ana', 'a2')
  expect([await jobs('Kevin'), await jobs('Luis')]).toEqual([['a1'], ['a2', 'j1']])
  cli('quitar', 'Ana')
  expect((await api('Ana', 'me')).status).toBe(401)
  expect([await jobs('Kevin'), await jobs('Luis'), await jobs('Rosa')]).toEqual([['a1'], ['a2', 'j1'], ['e1']])
  cli('quitar', 'Kevin')
  cli('agregar', 'Ana', 'tecnico', 'Norte')
  expect(cli('lista')).toContain('el equipo Norte no tiene líder')
})

test('a technician helps another team: both leads and the manager get it, marked as help', async ({ browser }) => {
  test.setTimeout(150_000)
  const code = (...args: string[]) => /: ([A-Z0-9-]{23})/.exec(cli('agregar', ...args))![1]!
  const ana = await phone(browser, 'Ana'), kevin = await phone(browser), luis = await phone(browser), boss = await phone(browser)
  const codes = { ana: code('Ana', 'tecnico', 'Cotorrisa'), kevin: code('Kevin', 'lider', 'Cotorrisa'), luis: code('Luis', 'lider', 'Norte'), boss: code('Sara', 'gerente') }
  await turnOn(ana, codes.ana)
  await turnOn(kevin, codes.kevin)
  await turnOn(luis, codes.luis)
  await turnOn(boss, codes.boss)
  for (const p of [kevin, luis, boss]) await p.goto('./#/admin/jobs')
  // Who is who, on every device.
  await ana.goto('./#/work')
  await expect(ana.getByTestId('who-am-i')).toHaveText(/Ana.*Técnico.*Equipo: Cotorrisa · Líder: Kevin/)
  await expect(kevin.getByTestId('who-am-i')).toHaveText(/Kevin.*Líder.*Equipo: Cotorrisa.*Técnicos: Ana$/)
  // Everywhere else, in one line under the menu, and not twice where the card is.
  await expect(ana.getByTestId('who-line')).toBeHidden()
  for (const [p, path, who] of [[ana, '/work/control', /^Ana · TécnicoEquipo: Cotorrisa · Líder: Kevin$/], [ana, '/admin/jobs', /^Ana · Técnico/], [kevin, '/admin', /^Kevin · LíderEquipo: Cotorrisa$/], [boss, '/admin/settings', /^Sara · GerenteTodos los equipos$/]] as const) {
    await p.goto('./#' + path)
    await expect(p.getByTestId('who-line')).toHaveText(who)
  }
  for (const p of [kevin, boss]) await p.goto('./#/admin/jobs')
  await ana.goto('./#/work')
  const shop = boss.getByTestId('who-am-i')
  await expect(shop).toContainText(/Sara.*Gerente.*Kevin.*Equipo: Cotorrisa.*Luis.*Equipo: Norte/)
  await expect(shop.getByText('Técnicos: Ana')).toBeHidden()
  await shop.getByText('Kevin').click()
  await expect(shop.getByText('Técnicos: Ana')).toBeVisible()
  await shop.getByText('Luis').click()
  await expect(shop.getByText('Todavía no tiene técnicos.')).toBeVisible()
  // The usual: one's own team, nothing asked.
  await work(ana, 'Ana', '300110')
  // The exception, with a step of its own.
  await ana.goto('./#/work')
  await ana.getByRole('button', { name: 'Ayudar a otro equipo' }).click()
  const dialog = ana.getByRole('dialog', { name: 'Ayudar a otro equipo' })
  await expect(dialog.getByRole('button', { name: /Cotorrisa/ })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Empezar trabajo' })).toBeDisabled()
  await dialog.getByRole('button', { name: /Norte.*Líder: Luis/ }).click()
  await dialog.getByRole('button', { name: 'Empezar trabajo' }).click()
  await expect(ana.getByTestId('help-notice')).toContainText('Ayuda a Norte')
  await ana.getByLabel('Número de orden').fill('300111')
  await ana.getByRole('button', { name: 'Guardar' }).click()
  await openControl(ana, '300111')
  await ana.getByRole('button', { name: 'Entrada: Ana' }).click()
  await expect(ana.getByRole('button', { name: 'Salida: Ana' })).toBeVisible()
  await ana.goto('./#/work')
  await expect(ana.getByTestId('open-jobs').getByTestId('help-chip')).toHaveText('Ayuda a Norte')
  const card = (p: Page, order: string) => p.getByTestId('job-card').filter({ hasText: `WO-${order}` })
  await expect(async () => {
    for (const p of [ana, kevin, luis, boss]) await p.getByTestId('sync-button').click()
    for (const p of [kevin, luis, boss]) await expect(card(p, '300111').getByTestId('help-chip')).toHaveText('Ayuda de Cotorrisa a Norte', { timeout: 1000 })
  }).toPass({ timeout: 40_000 })
  await kevin.getByRole('button', { name: 'Todos' }).click()
  await luis.getByRole('button', { name: 'Todos' }).click()
  await expect(card(kevin, '300110')).toHaveCount(1)
  // The manager's are divided by team: the help is with the team that got it.
  await expect(boss.getByRole('region', { name: 'Norte', exact: true }).getByTestId('job-card')).toHaveText(/WO-300111/)
  await expect(boss.getByRole('region', { name: 'Cotorrisa', exact: true }).getByTestId('job-card')).toHaveText(/WO-300110/)
  await expect(boss.getByRole('region', { name: 'Norte', exact: true }).getByTestId('team-heading')).toHaveText('NorteLíder: Luis1 trabajo')
  await expect(card(luis, '300110')).toHaveCount(0)
  // In the times too.
  await card(luis, '300111').click()
  await luis.locator('summary', { hasText: /^Horas/ }).first().click()
  await expect(luis.getByRole('listitem').filter({ hasText: 'Ana' }).getByTestId('help-chip')).toHaveText('Ayuda de Cotorrisa a Norte')
  // Back to one's own team, from the job.
  await ana.goto('./#/admin/jobs')
  await card(ana, '300111').click()
  await ana.getByRole('button', { name: 'Más opciones' }).click()
  await ana.getByRole('button', { name: 'Cambiar a quién ayuda' }).click()
  await dialog.getByRole('button', { name: /Es de mi equipo/ }).click()
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(ana.getByTestId('help-chip')).toHaveCount(0)
})

test('the manager sees the jobs of every team, and filters by team', async ({ browser }) => {
  test.setTimeout(120_000)
  const ana = await phone(browser, 'Ana'), juan = await phone(browser, 'Juan'), boss = await phone(browser)
  const code = (...args: string[]) => /: ([A-Z0-9-]{23})/.exec(cli('agregar', ...args))![1]!
  await turnOn(ana, code('Ana', 'tecnico', 'Norte'))
  await expect(panel(ana)).toContainText('Equipo: Norte')
  await expect(ana.getByTestId('sync-team')).toHaveText('Norte')
  await turnOn(juan, code('Juan', 'tecnico', 'Sur'))
  await turnOn(boss, code('Sara', 'gerente'))
  await expect(panel(boss)).toContainText('todos los equipos')
  await expect(boss.getByTestId('sync-team')).toHaveText('Todos los equipos')
  await work(ana, 'Ana', '300108')
  await work(juan, 'Juan', '300109')
  await boss.goto('./#/admin/jobs')
  const card = (order: string) => boss.getByTestId('job-card').filter({ hasText: `WO-${order}` })
  await expect(async () => {
    for (const p of [ana, juan, boss]) await p.getByTestId('sync-button').click()
    await expect(card('300109')).toHaveCount(1, { timeout: 1000 })
    await expect(card('300108')).toHaveCount(1, { timeout: 1000 })
  }).toPass({ timeout: 30_000 })
  await expect(card('300108').getByTestId('job-card-team')).toHaveText('Norte')
  await expect(boss.getByTestId('team-heading')).toHaveText([/^Norte.*1 trabajo$/, /^Sur.*1 trabajo$/])
  await boss.getByRole('group', { name: 'Equipo' }).getByRole('button', { name: 'Sur' }).click()
  await expect(card('300109').getByTestId('job-card-team')).toHaveText('Sur')
  await expect(card('300108')).toHaveCount(0)
  await boss.getByRole('group', { name: 'Equipo' }).getByRole('button', { name: 'Todos los equipos' }).click()
  await expect(card('300108')).toHaveCount(1)
})

test('a job also sent by hand with sync on still goes through the server', async ({ browser }) => {
  test.setTimeout(120_000)
  const ana = await phone(browser, 'Ana')
  await turnOn(ana, addPhone('Ana', 'tecnico'))
  await expect(panel(ana).getByRole('button', { name: /^Sincronizado/, pressed: true })).toBeVisible()
  await work(ana, 'Ana', '300104')
  await ana.goto('./#/work')
  const card = ana.getByTestId('to-send')
  const file = ana.waitForEvent('download')
  await card.getByRole('button', { name: 'Enviar al líder' }).click()
  await file
  // It was sent by the server, not only marked as sent: the lead gets it.
  await expect(card).toBeHidden({ timeout: 45_000 })
  const lead = await phone(browser)
  await turnOn(lead, addPhone('Kevin', 'lider'))
  await look(lead)
  await expect(lead.getByTestId('sync-arrived')).toContainText('Llegó 1 trabajo')
})

test('without a sync server the button says so and nothing changes', async ({ page }) => {
  await completeSetup(page)
  await page.goto('./#/admin/settings/mode')
  await panel(page).getByRole('button', { name: /^Sincronizado/ }).click()
  await expect(panel(page).getByText(/no hay servidor de sincronización/)).toBeVisible()
  await expect(panel(page).getByRole('button', { name: /^Sin internet/, pressed: true })).toBeVisible()
  // The mode in use can be read in the list of Settings, and there is nothing to refresh.
  await page.goto('./#/admin/settings')
  await expect(page.getByRole('link', { name: /Modo de trabajo.*Sin internet/ })).toBeVisible()
  await expect(page.getByTestId('sync-button')).toBeHidden()
  // Offline mode talks to no server, not even when it would be time to sync.
  const calls: string[] = []
  page.on('request', (r) => { if (r.url().includes('/api/')) calls.push(r.url()) })
  await page.waitForTimeout(21_000)
  expect(calls).toEqual([])
  await expect(panel(page).getByLabel('Parte 1 de 4')).toBeHidden()
})
