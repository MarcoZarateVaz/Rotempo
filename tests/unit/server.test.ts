// @vitest-environment node
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const dir = mkdtempSync(join(tmpdir(), 'rotempo-server-'))
const env = { ...process.env, ROTEMPO_DATA: join(dir, 'data'), ROTEMPO_APP: join(dir, 'app'), PORT: '0' }
const cli = (...args: string[]) => execFileSync(process.execPath, ['server/rotempo-server.mjs', ...args], { env, stdio: 'pipe' }).toString()
const addPhone = (name: string, role: string) => /: ([A-Z0-9-]{23})/.exec(cli('agregar', name, role))![1]!
let server: ChildProcess, base = ''
const call = (path: string, code?: string, init: RequestInit = {}) => fetch(base + path, { ...init, headers: code ? { authorization: `Bearer ${code}` } : {} })

beforeAll(async () => {
  mkdirSync(join(dir, 'app'))
  writeFileSync(join(dir, 'app/index.html'), 'la app')
  server = spawn(process.execPath, ['server/rotempo-server.mjs'], { env })
  base = await new Promise((resolve) => server.stdout!.on('data', (d: Buffer) => { const m = /http:\/\/\S+/.exec(d.toString()); if (m) resolve(m[0]) }))
})
afterAll(() => { server.kill(); rmSync(dir, { recursive: true, force: true }) })

describe('the sync server', () => {
  it('takes jobs from technicians and gives them only to the lead', async () => {
    const [ana, beto, lead] = [addPhone('Ana', 'tecnico'), addPhone('Beto', 'tecnico'), addPhone('Kevin', 'lider')]
    expect(await (await call('/api/me', ana.toLowerCase().replaceAll('-', ' '))).json()).toEqual({ app: 'rotempo', name: 'Ana', role: 'tech' })
    expect((await call('/api/jobs/j1', ana, { method: 'PUT', body: 'v1' })).status).toBe(200)
    expect((await call('/api/jobs/j1', beto, { method: 'PUT', body: 'de Beto' })).status).toBe(200)
    const list = (await (await call('/api/jobs', lead)).json()) as Array<{ key: string; at: number }>
    expect(list).toHaveLength(2) // the same job from two phones: neither writes over the other
    expect(await (await call(`/api/jobs/${list[0]!.key}`, lead)).text()).toBe('v1')
    // Sent again: the same entry, with another version.
    await call('/api/jobs/j1', ana, { method: 'PUT', body: 'v2' })
    const again = ((await (await call('/api/jobs', lead)).json()) as typeof list).find((x) => x.key === list[0]!.key)!
    expect(again.at).not.toBe(list[0]!.at)
    expect(await (await call(`/api/jobs/${again.key}`, lead)).text()).toBe('v2')

    expect((await call('/api/jobs', ana)).status).toBe(403)
    expect((await call(`/api/jobs/${again.key}`, ana)).status).toBe(403)
    expect((await call('/api/jobs/j1', lead, { method: 'PUT', body: 'x' })).status).toBe(403)
    // Removed: out at once, and what they sent stays.
    cli('quitar', 'Ana')
    expect((await call('/api/me', ana)).status).toBe(401)
    expect(await (await call('/api/jobs', lead)).json()).toHaveLength(2)
  })

  it('refuses without a code, and never leaves its folders', async () => {
    const zoe = addPhone('Zoe', 'tecnico'), lead = addPhone('Luz', 'lider')
    expect(readFileSync(join(dir, 'data/devices.json'), 'utf8')).not.toContain(zoe)
    expect(await (await call('/api/me')).json()).toEqual({ app: 'rotempo' })
    for (const p of ['/api/me', '/api/jobs', '/api/jobs/a/b']) expect((await call(p)).status).toBe(401)
    expect((await call('/api/jobs/..%2F..%2Fdevices', zoe, { method: 'PUT', body: 'x' })).status).not.toBe(200)
    expect((await call('/api/jobs/..%2F/devices', lead)).status).not.toBe(200)
    expect(await (await call('/')).text()).toBe('la app')
    // fetch tidies the address up, so this one goes as it is.
    const raw = await new Promise<number>((resolve) => request({ host: '127.0.0.1', port: new URL(base).port, path: '/..%2Fdata%2Fdevices.json' }, (r) => { r.resume(); resolve(r.statusCode!) }).end())
    expect(raw).toBe(404)
  })
})
