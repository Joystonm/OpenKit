/**
 * Behaviour tests for the encrypted-file container.
 *
 * The properties that matter for a tool people trust with their documents:
 * the bytes survive a round trip untouched, a wrong secret fails loudly, a
 * modified file fails loudly, and a file that is not one of ours is rejected
 * with a message that says why.
 */
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FILE_ITERATIONS,
  decryptFileBytes,
  encryptFileBytes,
  generateFileKey,
  parseContainer,
} from './file-crypto'

const SECRET = 'correct horse battery staple'
const ITERATIONS = 1000

/** Every byte value, so nothing about the payload can be lost in transit. */
const BINARY = new Uint8Array(256)
for (let i = 0; i < 256; i += 1) BINARY[i] = i

describe('encryptFileBytes', () => {
  it('writes a container that starts with the OpenKit signature', async () => {
    const container = await encryptFileBytes(BINARY, 'notes.txt', SECRET, 'password', ITERATIONS)

    expect(String.fromCharCode(...container.slice(0, 4))).toBe('OKF1')
    expect(container[4]).toBe(1)
  })

  it('keeps the original filename in the header', async () => {
    const container = await encryptFileBytes(BINARY, 'report 2026.pdf', SECRET, 'password', ITERATIONS)
    const parsed = parseContainer(container)

    expect(parsed.header.originalName).toBe('report 2026.pdf')
  })

  it('records how the key was derived', async () => {
    const container = await encryptFileBytes(BINARY, 'a.bin', SECRET, 'password', ITERATIONS)
    expect(parseContainer(container).header.kdf).toBe('PBKDF2-SHA-256')
    expect(parseContainer(container).header.iterations).toBe(ITERATIONS)
  })

  it('uses a fresh salt and IV every time', async () => {
    const first = await encryptFileBytes(BINARY, 'a.bin', SECRET, 'password', ITERATIONS)
    const second = await encryptFileBytes(BINARY, 'a.bin', SECRET, 'password', ITERATIONS)

    expect(first).not.toEqual(second)
    expect(parseContainer(first).header.iv).not.toEqual(parseContainer(second).header.iv)
  })

  it('refuses to encrypt without a secret', async () => {
    await expect(encryptFileBytes(BINARY, 'a.bin', '', 'password', ITERATIONS)).rejects.toThrow()
  })

  it('refuses a hex key of the wrong length', async () => {
    await expect(encryptFileBytes(BINARY, 'a.bin', 'abcd', 'hex', ITERATIONS)).rejects.toThrow()
  })
})

describe('decryptFileBytes', () => {
  it('reads back exactly what went in', async () => {
    const container = await encryptFileBytes(BINARY, 'data.bin', SECRET, 'password', ITERATIONS)
    const decrypted = await decryptFileBytes(container, SECRET)

    expect(decrypted.data).toEqual(BINARY)
    expect(decrypted.originalName).toBe('data.bin')
  })

  it('round trips an empty file', async () => {
    const container = await encryptFileBytes(new Uint8Array(0), 'empty.txt', SECRET, 'password', ITERATIONS)
    const decrypted = await decryptFileBytes(container, SECRET)

    expect(decrypted.data.length).toBe(0)
    expect(decrypted.originalName).toBe('empty.txt')
  })

  it('fails on the wrong passphrase instead of returning garbage', async () => {
    const container = await encryptFileBytes(BINARY, 'data.bin', SECRET, 'password', ITERATIONS)
    await expect(decryptFileBytes(container, 'wrong passphrase')).rejects.toThrow(/passphrase/i)
  })

  it('fails on a tampered file — the GCM tag has to catch it', async () => {
    const container = await encryptFileBytes(BINARY, 'data.bin', SECRET, 'password', ITERATIONS)
    container[container.length - 1] = container[container.length - 1] === 0x41 ? 0x42 : 0x41

    await expect(decryptFileBytes(container, SECRET)).rejects.toThrow(/altered|passphrase/i)
  })

  it('round trips a raw hex key', async () => {
    const hexKey = generateFileKey()
    const container = await encryptFileBytes(BINARY, 'data.bin', hexKey, 'hex', DEFAULT_FILE_ITERATIONS)
    const parsed = parseContainer(container)

    expect(parsed.header.kdf).toBe('raw-hex-key')
    const decrypted = await decryptFileBytes(container, hexKey)
    expect(decrypted.data).toEqual(BINARY)
  })
})

describe('parseContainer', () => {
  it('rejects a file that is not an OpenKit container', async () => {
    const notOurs = new TextEncoder().encode('this is just a text file, nothing more')
    expect(() => parseContainer(notOurs)).toThrow(/not an OpenKit encrypted file/i)
  })

  it('rejects a file that is too short to hold a header', () => {
    expect(() => parseContainer(new Uint8Array(4))).toThrow(/too small/i)
  })

  it('rejects a truncated container', async () => {
    const container = await encryptFileBytes(BINARY, 'data.bin', SECRET, 'password', ITERATIONS)
    expect(() => parseContainer(container.slice(0, container.length - 10))).toThrow(
      /truncated|altered/i,
    )
  })

  it('reports the ciphertext length it read', async () => {
    const container = await encryptFileBytes(BINARY, 'data.bin', SECRET, 'password', ITERATIONS)
    const parsed = parseContainer(container)

    // GCM appends a 16-byte authentication tag to the ciphertext.
    expect(parsed.header.ciphertextLength).toBe(BINARY.length + 16)
    expect(parsed.ciphertext.length).toBe(BINARY.length + 16)
  })
})

describe('generateFileKey', () => {
  it('returns 32 bytes of lowercase hex', () => {
    const key = generateFileKey()
    expect(key.length).toBe(64)
    expect(key).toMatch(/^[0-9a-f]{64}$/)
  })

  it('returns a different key every time', () => {
    expect(generateFileKey()).not.toBe(generateFileKey())
  })
})
