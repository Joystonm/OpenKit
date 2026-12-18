/**
 * Shared cryptographic helpers for the OpenKit security tools.
 *
 * Every random value produced here comes from `crypto.getRandomValues`, the
 * browser's cryptographically secure random source. Nothing in this module
 * performs a network request — the security tools are entirely local.
 */

/** Cryptographically secure random bytes. */
export function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length < 0) {
    throw new Error('Byte length must be a non-negative whole number.')
  }
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return bytes
}

/**
 * A uniform random integer in `[0, max)`.
 *
 * Uses rejection sampling so every value is equally likely — a plain
 * `randomInt % max` would bias the low end of the range.
 */
export function randomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error('Range must be a positive whole number.')
  }
  const limit = Math.floor(0x100000000 / max) * max
  const buffer = new Uint32Array(1)
  let value = 0
  do {
    crypto.getRandomValues(buffer)
    value = buffer[0]
  } while (value >= limit)
  return value % max
}

/** Pick one element of a non-empty array at random. */
export function pick<T>(items: readonly T[]): T {
  if (items.length === 0) throw new Error('Cannot pick from an empty list.')
  return items[randomInt(items.length)]
}

/** A random string of `length` characters drawn from `alphabet`. */
export function randomString(alphabet: string, length: number): string {
  if (alphabet.length === 0) throw new Error('The alphabet cannot be empty.')
  let out = ''
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)]
  return out
}

/** Fisher–Yates shuffle over a copy of the input. */
export function shuffle<T>(items: readonly T[]): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

/** Hex-encode bytes. */
export function toHex(bytes: Uint8Array): string {
  let out = ''
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0')
  return out
}

/** Decode a hex string into bytes. Throws on odd length or non-hex input. */
export function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, '')
  if (!/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error('Hex input contains characters that are not 0-9 or a-f.')
  }
  if (clean.length % 2 !== 0) {
    throw new Error('Hex input must have an even number of characters.')
  }
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

/** Base64-encode bytes (standard alphabet, with padding). */
export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

/** Decode standard or URL-safe base64 into bytes. */
export function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = clean.padEnd(Math.ceil(clean.length / 4) * 4, '=')
  let binary: string
  try {
    binary = atob(padded)
  } catch {
    throw new Error('That is not valid base64 text.')
  }
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

/** UTF-8 encode a string. */
export function utf8ToBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

/** UTF-8 decode bytes. */
export function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes)
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/** RFC 4648 base32-encode bytes (uppercase, no padding). */
export function base32Encode(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  return out
}

/**
 * Decode an RFC 4648 base32 string into bytes.
 *
 * Padding, whitespace, dashes and lowercase are all tolerated because real
 * authenticator apps format shared secrets in several different ways.
 */
export function base32Decode(text: string): Uint8Array {
  const clean = text
    .replace(/=+$/g, '')
    .replace(/[\s-]/g, '')
    .toUpperCase()
  if (clean.length === 0) throw new Error('Enter a base32 secret.')
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char)
    if (index < 0) {
      throw new Error(
        `"${char}" is not a base32 character. Base32 uses A-Z and 2-7 only.`,
      )
    }
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return new Uint8Array(out)
}

/**
 * `crypto.subtle` is only present in a secure context (https, or localhost).
 * Failing loudly beats a confusing `undefined is not a function`.
 */
export function requireSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) {
    throw new Error(
      'The Web Crypto API is unavailable here. It needs a secure context — use https:// or http://localhost.',
    )
  }
  return subtle
}

/**
 * Bits of entropy for a string drawn uniformly from a pool of `poolSize`
 * characters: `length × log2(poolSize)`.
 */
export function entropyBits(length: number, poolSize: number): number {
  if (length <= 0 || poolSize <= 1) return 0
  return length * Math.log2(poolSize)
}
