// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { decryptWithPassword, encryptWithPassword, hashPin, isValidPin, lockoutMs, verifyPin, WrongPasswordError, InvalidBackupError } from '../../src/security/crypto'

describe('PIN hashing', () => {
  it('never stores the PIN and verifies correctly', async () => {
    const h = await hashPin('4821', 1000)
    expect(h.hash).not.toContain('4821')
    expect(await verifyPin('4821', h)).toBe(true)
    expect(await verifyPin('4822', h)).toBe(false)
  })
  it('uses a random salt each time', async () => {
    const a = await hashPin('1234', 1000)
    const b = await hashPin('1234', 1000)
    expect(a.salt).not.toBe(b.salt)
    expect(a.hash).not.toBe(b.hash)
  })
  it('accepts only 4 to 8 digits', () => {
    expect(isValidPin('123')).toBe(false)
    expect(isValidPin('1234')).toBe(true)
    expect(isValidPin('12345678')).toBe(true)
    expect(isValidPin('123456789')).toBe(false)
    expect(isValidPin('12a4')).toBe(false)
  })
  it('applies a progressive wait after failed attempts', () => {
    expect(lockoutMs(2)).toBe(0)
    expect(lockoutMs(3)).toBe(30_000)
    expect(lockoutMs(4)).toBe(60_000)
    expect(lockoutMs(20)).toBe(15 * 60_000)
  })
})

describe('AES-GCM backup encryption', () => {
  it('round-trips with the right password', async () => {
    const data = new TextEncoder().encode('hola rotempo')
    const enc = await encryptWithPassword(data, 'correcta-123', 1000)
    expect(new TextDecoder().decode(await decryptWithPassword(enc, 'correcta-123'))).toBe('hola rotempo')
  })
  it('rejects a wrong password and a foreign file', async () => {
    const enc = await encryptWithPassword(new Uint8Array([1, 2, 3]), 'correcta-123', 1000)
    await expect(decryptWithPassword(enc, 'otra-clave')).rejects.toBeInstanceOf(WrongPasswordError)
    await expect(decryptWithPassword(new Uint8Array(64), 'x')).rejects.toBeInstanceOf(InvalidBackupError)
  })
  it('detects tampering', async () => {
    const enc = await encryptWithPassword(new Uint8Array([1, 2, 3, 4]), 'correcta-123', 1000)
    enc[enc.length - 1]! ^= 0xff
    await expect(decryptWithPassword(enc, 'correcta-123')).rejects.toBeInstanceOf(WrongPasswordError)
  })
})
