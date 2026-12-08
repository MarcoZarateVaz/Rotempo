import type { RotempoDB } from '../db'
import type { SecurityRecord } from '../../domain/types'
import { hashPin, lockoutMs, verifyPin } from '../../security/crypto'

const empty = (): SecurityRecord => ({ id: 'pin', failedAttempts: 0 })

export type VerifyResult = { ok: true } | { ok: false; lockedUntil?: number; attempts: number }

export interface SecurityRepository {
  get(): Promise<SecurityRecord>
  hasPin(): Promise<boolean>
  setPin(pin: string): Promise<void>
  clearPin(): Promise<void>
  verify(pin: string, now?: number): Promise<VerifyResult>
  setWebauthn(credentialId: string | undefined): Promise<void>
}

export const createSecurityRepo = (db: RotempoDB): SecurityRepository => {
  const get = async () => (await db.security.get('pin')) ?? empty()
  return {
    get,
    hasPin: async () => !!(await get()).pinHash,
    async setPin(pin) {
      const h = await hashPin(pin)
      const cur = await get()
      await db.security.put({ ...cur, pinHash: h.hash, pinSalt: h.salt, pinIterations: h.iterations, failedAttempts: 0, lockedUntil: undefined })
    },
    async clearPin() {
      await db.security.put(empty())
    },
    async verify(pin, now = Date.now()) {
      const cur = await get()
      if (!cur.pinHash || !cur.pinSalt || !cur.pinIterations) return { ok: true }
      if (cur.lockedUntil && cur.lockedUntil > now) return { ok: false, lockedUntil: cur.lockedUntil, attempts: cur.failedAttempts }
      const ok = await verifyPin(pin, { hash: cur.pinHash, salt: cur.pinSalt, iterations: cur.pinIterations })
      if (ok) {
        await db.security.put({ ...cur, failedAttempts: 0, lockedUntil: undefined })
        return { ok: true }
      }
      const attempts = cur.failedAttempts + 1
      const wait = lockoutMs(attempts)
      const lockedUntil = wait ? now + wait : undefined
      await db.security.put({ ...cur, failedAttempts: attempts, lockedUntil })
      return { ok: false, lockedUntil, attempts }
    },
    async setWebauthn(credentialId) {
      await db.security.put({ ...(await get()), webauthnCredentialId: credentialId })
    },
  }
}
