/**
 * AES-256-GCM encryption and decryption built on the Web Crypto API.
 *
 * Everything runs in the browser: the key is derived locally with PBKDF2 and
 * the plaintext never leaves the tab. No service is contacted and nothing is
 * stored.
 */

import {
  fromBase64,
  fromHex,
  randomBytes,
  requireSubtle,
  toBase64,
  toHex,
  utf8ToBytes,
  bytesToUtf8,
} from './crypto-lib'

/** The envelope written by the encryptor and read by the decryptor. */
export interface AesPayload {
  version: 1
  algorithm: 'AES-256-GCM'
  kdf: 'PBKDF2-SHA-256' | 'raw-hex-key'
  iterations: number
  salt: string
  iv: string
  ciphertext: string
}

/** Default PBKDF2 iteration count. */
export const DEFAULT_ITERATIONS = 210000

/** How the AES key is obtained. */
export type KeyMode = 'password' | 'hex'

/** Derive a 256-bit AES key from a passphrase with PBKDF2-HMAC-SHA-256. */
async function deriveKeyFromPassword(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const subtle = requireSubtle()
  const material = await subtle.importKey(
    'raw',
    utf8ToBytes(password) as BufferSource,
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/** Import a 32-byte key straight from hex, with no derivation. */
async function importKeyFromHex(hex: string): Promise<CryptoKey> {
  const bytes = fromHex(hex)
  if (bytes.length !== 32) {
    throw new Error(
      `An AES-256 key must be exactly 32 bytes (64 hex characters). This one is ${bytes.length} bytes.`,
    )
  }
  const subtle = requireSubtle()
  return subtle.importKey('raw', bytes as BufferSource, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ])
}

/**
 * Encrypt UTF-8 text with AES-256-GCM.
 *
 * A fresh 16-byte salt and 12-byte IV are generated for every message and
 * stored alongside the ciphertext.
 */
export async function encryptAes(
  plaintext: string,
  secret: string,
  mode: KeyMode,
  iterations: number,
): Promise<AesPayload> {
  const salt = randomBytes(16)
  const iv = randomBytes(12)

  const key =
    mode === 'hex'
      ? await importKeyFromHex(secret)
      : await deriveKeyFromPassword(secret, salt, iterations)

  const subtle = requireSubtle()
  const encrypted = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    utf8ToBytes(plaintext) as BufferSource,
  )

  return {
    version: 1,
    algorithm: 'AES-256-GCM',
    kdf: mode === 'hex' ? 'raw-hex-key' : 'PBKDF2-SHA-256',
    iterations: mode === 'hex' ? 0 : iterations,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
  }
}

/** Parse an envelope produced by the encryptor. */
export function parsePayload(text: string): AesPayload {
  const trimmed = text.trim()
  if (!trimmed) throw new Error('Paste the encrypted payload to decrypt.')

  // Compact form: v1.<salt>.<iv>.<ciphertext>
  if (!trimmed.startsWith('{')) {
    const parts = trimmed.split('.')
    if (parts.length !== 4 || parts[0] !== 'v1') {
      throw new Error(
        'That is not a payload from this tool. Expected the JSON envelope, or a compact string of the form v1.salt.iv.ciphertext.',
      )
    }
    return {
      version: 1,
      algorithm: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA-256',
      iterations: DEFAULT_ITERATIONS,
      salt: parts[1],
      iv: parts[2],
      ciphertext: parts[3],
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    throw new Error('The payload is not valid JSON.')
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('The payload is not a JSON object.')
  }

  const record = parsed as Record<string, unknown>
  const salt = record.salt
  const iv = record.iv
  const ciphertext = record.ciphertext

  if (typeof salt !== 'string' || typeof iv !== 'string' || typeof ciphertext !== 'string') {
    throw new Error('The payload is missing the salt, iv or ciphertext field.')
  }

  const iterations = typeof record.iterations === 'number' ? record.iterations : DEFAULT_ITERATIONS
  // A payload made from a raw hex key says so, and the decryptor needs to know.
  const kdf: AesPayload['kdf'] = record.kdf === 'raw-hex-key' ? 'raw-hex-key' : 'PBKDF2-SHA-256'

  return {
    version: 1,
    algorithm: 'AES-256-GCM',
    kdf,
    iterations: kdf === 'raw-hex-key' ? 0 : iterations,
    salt,
    iv,
    ciphertext,
  }
}

/** Decrypt an envelope produced by the encryptor. */
export async function decryptAes(
  payload: AesPayload,
  secret: string,
  mode: KeyMode,
): Promise<string> {
  const salt = fromBase64(payload.salt)
  const iv = fromBase64(payload.iv)
  const ciphertext = fromBase64(payload.ciphertext)

  if (iv.length !== 12) {
    throw new Error(`The IV must be 12 bytes; this payload carries ${iv.length}.`)
  }

  const key =
    mode === 'hex'
      ? await importKeyFromHex(secret)
      : await deriveKeyFromPassword(secret, salt, payload.iterations || DEFAULT_ITERATIONS)

  const subtle = requireSubtle()
  try {
    const decrypted = await subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource,
    )
    return bytesToUtf8(new Uint8Array(decrypted))
  } catch {
    throw new Error(
      'Decryption failed. The wrong passphrase or key was most likely used, or the payload has been altered — AES-GCM detects any change to the ciphertext.',
    )
  }
}

/** A hex-encoded random 256-bit key, offered as an alternative to a passphrase. */
export function generateHexKey(): string {
  return toHex(randomBytes(32))
}
