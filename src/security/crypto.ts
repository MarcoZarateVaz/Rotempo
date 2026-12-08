/**
 * Web Crypto helpers. Everything runs locally in the browser; no keys leave the device.
 *  - PIN: stored only as a PBKDF2-SHA256 hash with a random salt.
 *  - Backups: AES-GCM 256 with a key derived from the backup password via PBKDF2.
 */
export const PIN_ITERATIONS = 310_000
export const BACKUP_ITERATIONS = 600_000

const enc = new TextEncoder()

export const toB64 = (buf: ArrayBuffer | Uint8Array): string => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
export const fromB64 = (b64: string): Uint8Array<ArrayBuffer> => {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}
export const randomBytes = (n: number): Uint8Array<ArrayBuffer> => crypto.getRandomValues(new Uint8Array(n))

async function pbkdf2Bits(secret: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits'])
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
}

/** Constant-time string comparison to avoid timing leaks. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

export interface PinHash {
  hash: string
  salt: string
  iterations: number
}

export async function hashPin(pin: string, iterations = PIN_ITERATIONS): Promise<PinHash> {
  const salt = randomBytes(16)
  const bits = await pbkdf2Bits(pin, salt, iterations)
  return { hash: toB64(bits), salt: toB64(salt), iterations }
}

export async function verifyPin(pin: string, stored: PinHash): Promise<boolean> {
  const bits = await pbkdf2Bits(pin, fromB64(stored.salt), stored.iterations)
  return safeEqual(toB64(bits), stored.hash)
}

export const isValidPin = (pin: string) => /^\d{4,8}$/.test(pin)

async function deriveAesKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/** File layout: MAGIC(8) | version(1) | iterations(4, BE) | salt(16) | iv(12) | ciphertext */
export const BACKUP_MAGIC = 'ROTEMPO1'
const HEADER = 8 + 1 + 4 + 16 + 12

export async function encryptWithPassword(data: Uint8Array<ArrayBuffer>, password: string, iterations = BACKUP_ITERATIONS): Promise<Uint8Array<ArrayBuffer>> {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const key = await deriveAesKey(password, salt, iterations)
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data))
  const out = new Uint8Array(HEADER + cipher.length)
  out.set(enc.encode(BACKUP_MAGIC), 0)
  out[8] = 1
  new DataView(out.buffer).setUint32(9, iterations)
  out.set(salt, 13)
  out.set(iv, 29)
  out.set(cipher, HEADER)
  return out
}

export class WrongPasswordError extends Error {
  constructor() {
    super('wrong-password')
  }
}
export class InvalidBackupError extends Error {
  constructor() {
    super('invalid-backup')
  }
}

export async function decryptWithPassword(file: Uint8Array<ArrayBuffer>, password: string): Promise<Uint8Array<ArrayBuffer>> {
  if (file.length < HEADER || new TextDecoder().decode(file.subarray(0, 8)) !== BACKUP_MAGIC) throw new InvalidBackupError()
  const iterations = new DataView(file.buffer, file.byteOffset).getUint32(9)
  const salt = file.slice(13, 29)
  const iv = file.slice(29, 41)
  const key = await deriveAesKey(password, salt, iterations)
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, file.slice(HEADER)))
  } catch {
    throw new WrongPasswordError()
  }
}

/** Progressive lockout: free attempts, then 30 s doubling up to 15 min. */
export const FREE_ATTEMPTS = 3
export function lockoutMs(failedAttempts: number): number {
  if (failedAttempts < FREE_ATTEMPTS) return 0
  return Math.min(30_000 * 2 ** (failedAttempts - FREE_ATTEMPTS), 15 * 60_000)
}
