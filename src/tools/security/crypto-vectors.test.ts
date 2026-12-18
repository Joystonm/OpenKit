/**
 * Known-answer tests for the encoding and TOTP primitives.
 *
 * The vectors come from RFC 4648 (base32, base64) and RFC 6238 (TOTP), so a
 * pass here means the tool agrees with every other implementation of these
 * standards rather than only with itself.
 */
import { describe, expect, it } from 'vitest'
import {
  base32Decode,
  base32Encode,
  bytesToUtf8,
  fromBase64,
  fromHex,
  toBase64,
  toHex,
  utf8ToBytes,
} from './crypto-lib'
import { totpFromBase32 } from './totp-core'

describe('base32 (RFC 4648)', () => {
  const vectors: [string, string][] = [
    ['', ''],
    ['f', 'MY'],
    ['fo', 'MZXQ'],
    ['foo', 'MZXW6'],
    ['foob', 'MZXW6YQ'],
    ['fooba', 'MZXW6YTB'],
    ['foobar', 'MZXW6YTBOI'],
  ]

  it.each(vectors)('encodes %j', (plain, expected) => {
    expect(base32Encode(utf8ToBytes(plain))).toBe(expected)
  })

  it.each(vectors.slice(1))('decodes %j', (plain, expected) => {
    expect(bytesToUtf8(base32Decode(expected))).toBe(plain)
  })

  it('refuses an empty secret', () => {
    expect(() => base32Decode('')).toThrow()
  })

  it('accepts the ways authenticator apps format a secret', () => {
    expect(bytesToUtf8(base32Decode('mzxw6ytboi'))).toBe('foobar')
    expect(bytesToUtf8(base32Decode('MZXW 6YTB-OI'))).toBe('foobar')
    expect(bytesToUtf8(base32Decode('MZXW6YTBOI======'))).toBe('foobar')
  })

  it('rejects characters outside the base32 alphabet', () => {
    expect(() => base32Decode('MZXW1')).toThrow()
  })

  it('round trips random bytes of every length up to 36', () => {
    for (let length = 1; length <= 36; length += 1) {
      const bytes = new Uint8Array(length)
      crypto.getRandomValues(bytes)
      const decoded = base32Decode(base32Encode(bytes))
      expect(decoded.length).toBe(bytes.length)
      expect(Array.from(decoded)).toEqual(Array.from(bytes))
    }
  })
})

describe('base64 (RFC 4648)', () => {
  const vectors: [string, string][] = [
    ['', ''],
    ['f', 'Zg=='],
    ['fo', 'Zm8='],
    ['foo', 'Zm9v'],
    ['foob', 'Zm9vYg=='],
    ['fooba', 'Zm9vYmE='],
    ['foobar', 'Zm9vYmFy'],
  ]

  it.each(vectors)('encodes %j', (plain, expected) => {
    expect(toBase64(utf8ToBytes(plain))).toBe(expected)
  })

  it.each(vectors)('decodes %j', (plain, expected) => {
    expect(bytesToUtf8(fromBase64(expected))).toBe(plain)
  })

  it('rejects input outside the base64 alphabet', () => {
    expect(() => fromBase64('!!!!')).toThrow()
  })
})

describe('hex', () => {
  it('encodes bytes as lowercase hex', () => {
    expect(toHex(new Uint8Array([0x00, 0x0f, 0xff]))).toBe('000fff')
  })

  it('decodes hex in either case', () => {
    expect(toHex(fromHex('000FFF'))).toBe('000fff')
  })

  it('rejects an odd number of characters', () => {
    expect(() => fromHex('abc')).toThrow()
  })

  it('rejects non-hex characters', () => {
    expect(() => fromHex('zz')).toThrow()
  })
})

describe('TOTP (RFC 6238)', () => {
  // Each hash has its own seed length in the RFC's appendix B.
  const seeds = {
    'SHA-1': '12345678901234567890',
    'SHA-256': '12345678901234567890123456789012',
    'SHA-512':
      '1234567890123456789012345678901234567890123456789012345678901234',
  } as const

  // The published values are 8 digits wide; the 6-digit code is the last six.
  const vectors: Record<keyof typeof seeds, [number, string][]> = {
    'SHA-1': [
      [59, '94287082'],
      [1111111109, '07081804'],
      [1111111111, '14050471'],
      [1234567890, '89005924'],
      [2000000000, '69279037'],
      [20000000000, '65353130'],
    ],
    'SHA-256': [
      [59, '46119246'],
      [1111111109, '68084774'],
      [1111111111, '67062674'],
      [1234567890, '91819424'],
      [2000000000, '90698825'],
      [20000000000, '77737706'],
    ],
    'SHA-512': [
      [59, '90693936'],
      [1111111109, '25091201'],
      [1111111111, '99943326'],
      [1234567890, '93441116'],
      [2000000000, '38618901'],
      [20000000000, '47863826'],
    ],
  }

  it.each(Object.keys(seeds) as (keyof typeof seeds)[])(
    'matches the %s vectors',
    async (hash) => {
      const secret = base32Encode(utf8ToBytes(seeds[hash]))

      for (const [time, expected8] of vectors[hash]) {
        const code8 = await totpFromBase32(secret, hash, 8, 30, time * 1000)
        expect(code8, `${hash} at ${time} (8 digits)`).toBe(expected8)

        const code6 = await totpFromBase32(secret, hash, 6, 30, time * 1000)
        expect(code6, `${hash} at ${time} (6 digits)`).toBe(expected8.slice(-6))
      }
    },
  )

  it('changes the code between two adjacent 30 second windows', async () => {
    const secret = base32Encode(utf8ToBytes(seeds['SHA-1']))
    const first = await totpFromBase32(secret, 'SHA-1', 6, 30, 59 * 1000)
    const later = await totpFromBase32(secret, 'SHA-1', 6, 30, 89 * 1000)
    expect(first).not.toBe(later)
  })
})
