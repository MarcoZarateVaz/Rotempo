/**
 * Optional fingerprint / Face ID unlock using the device's platform authenticator
 * (WebAuthn). There is no server: the browser only lets us use the credential
 * after the OS verifies the user, which is all we need for a local shortcut.
 * The PIN always remains as the fallback and is never replaced.
 */
import { fromB64, randomBytes, toB64 } from './crypto'

export async function biometricAvailable(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
  } catch {
    return false
  }
}

export async function registerBiometric(appName: string): Promise<string> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: { name: appName, id: location.hostname },
      user: { id: randomBytes(16), name: 'rotempo-local', displayName: appName },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60_000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null
  if (!cred) throw new Error('cancelled')
  return toB64(cred.rawId)
}

export async function verifyBiometric(credentialId: string): Promise<boolean> {
  try {
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32),
        rpId: location.hostname,
        allowCredentials: [{ type: 'public-key', id: fromB64(credentialId) }],
        userVerification: 'required',
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null
    const flags = assertion ? new Uint8Array((assertion.response as AuthenticatorAssertionResponse).authenticatorData)[32] ?? 0 : 0
    return !!assertion && (flags & 0x04) !== 0 // UV flag: the OS verified the user
  } catch {
    return false
  }
}
