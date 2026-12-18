/**
 * Known-answer tests for the AES-256-GCM envelope used by the encryptor and
 * the decryptor.
 *
 * The interesting properties are not "does it round trip" but the three
 * failure modes that matter for a tool people paste secrets into: a wrong
 * password must fail loudly, a tampered ciphertext must fail loudly, and two
 * encryptions of the same text must not look alike.
 */
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ITERATIONS,
  decryptAes,
  encryptAes,
  generateHexKey,
  parsePayload,
} from './aes-crypto'

const SECRET = 'correct horse battery staple'
const PASSWORD = 'password'
const TEXT = 'Attack at dawn — ünïcode 🔐 payload'

/** Decode a base64 payload into bytes so it can be corrupted. */
function toBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

/** Encode bytes back into the base64 form the payload uses. */
function fromBytes(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

describe('encryptAes', () => {
  it('describes the envelope it produced', async () => {
    const payload = await encryptAes(TEXT, SECRET, 'password', 1000)

    expect(payload.version).toBe(1)
    expect(payload.algorithm).toBe('AES-256-GCM')
    expect(payload.kdf).toBe('PBKDF2-SHA-256')
    expect(payload.iterations).toBe(1000)
    expect(toBytes(payload.salt).length).toBe(16)
    expect(toBytes(payload.iv).length).toBe(12)
    expect(payload.ciphertext.length).toBeGreaterThan(0)
  })

  it('uses a fresh salt and IV for every message', async () => {
    const first = await encryptAes(TEXT, SECRET, 'password', 1000)
    const second = await encryptAes(TEXT, SECRET, 'password', 1000)

    expect(first.salt).not.toBe(second.salt)
    expect(first.iv).not.toBe(second.iv)
    expect(first.ciphertext).not.toBe(second.ciphertext)
  })

  it('refuses a hex key of the wrong length', async () => {
    await expect(encryptAes('x', 'abcd', 'hex', DEFAULT_ITERATIONS)).rejects.toThrow()
  })
})

describe('decryptAes', () => {
  it('reads back what encryptAes wrote', async () => {
    const payload = await encryptAes(TEXT, SECRET, 'password', 1000)
    await expect(decryptAes(payload, SECRET, PASSWORD)).resolves.toBe(TEXT)
  })

  it('fails on the wrong password instead of returning garbage', async () => {
    const payload = await encryptAes(TEXT, SECRET, 'password', 1000)
    await expect(decryptAes(payload, 'wrong password', PASSWORD)).rejects.toThrow()
  })

  it('fails on tampered ciphertext — the GCM tag has to catch it', async () => {
    const payload = await encryptAes(TEXT, SECRET, 'password', 1000)
    const bytes = toBytes(payload.ciphertext)
    bytes[0] = bytes[0] === 0x41 ? 0x42 : 0x41

    await expect(
      decryptAes({ ...payload, ciphertext: fromBytes(bytes) }, SECRET, PASSWORD),
    ).rejects.toThrow()
  })

  it('round trips a raw hex key', async () => {
    const hexKey = generateHexKey()
    const payload = await encryptAes('raw key message', hexKey, 'hex', DEFAULT_ITERATIONS)

    expect(payload.kdf).toBe('raw-hex-key')
    await expect(decryptAes(payload, hexKey, 'hex')).resolves.toBe('raw key message')
  })
})

describe('generateHexKey', () => {
  it('returns 32 bytes of lowercase hex', () => {
    const key = generateHexKey()
    expect(key.length).toBe(64)
    expect(key).toMatch(/^[0-9a-f]{64}$/)
  })

  it('returns a different key every time', () => {
    expect(generateHexKey()).not.toBe(generateHexKey())
  })
})

describe('parsePayload', () => {
  it('reads a JSON payload', async () => {
    const payload = await encryptAes(TEXT, SECRET, 'password', 1000)
    const parsed = parsePayload(JSON.stringify(payload))

    expect(parsed.version).toBe(1)
    expect(parsed.kdf).toBe('PBKDF2-SHA-256')
    expect(parsed.iterations).toBe(1000)
    expect(parsed.salt).toBe(payload.salt)
    expect(parsed.ciphertext).toBe(payload.ciphertext)
  })

  it('preserves the raw-hex-key mode', async () => {
    const hexKey = generateHexKey()
    const payload = await encryptAes('raw key message', hexKey, 'hex', DEFAULT_ITERATIONS)
    expect(parsePayload(JSON.stringify(payload)).kdf).toBe('raw-hex-key')
  })

  it('reads the compact form and fills in the default iteration count', async () => {
    const payload = await encryptAes(TEXT, SECRET, 'password', 1000)
    const compact = parsePayload(`v1.${payload.salt}.${payload.iv}.${payload.ciphertext}`)

    expect(compact.salt).toBe(payload.salt)
    expect(compact.ciphertext).toBe(payload.ciphertext)
    expect(compact.iterations).toBe(DEFAULT_ITERATIONS)
  })

  it('rejects anything that is not a payload', () => {
    for (const bad of ['not json at all', '{', '{"salt":"a"}', 'v2.a.b.c', 'v1.a.b']) {
      expect(() => parsePayload(bad), bad).toThrow()
    }
  })

  it('feeds the decryptor directly', async () => {
    const payload = await encryptAes(TEXT, SECRET, 'password', 1000)
    const parsed = parsePayload(JSON.stringify(payload))
    await expect(decryptAes(parsed, SECRET, PASSWORD)).resolves.toBe(TEXT)
  })
})
