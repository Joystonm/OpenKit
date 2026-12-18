/**
 * Local hash implementations.
 *
 * WebCrypto covers the SHA family but has no MD5, so MD5 is implemented here
 * from the RFC 1321 specification. CRC-32 (the zlib/ISO-HDLC flavour used by
 * zip, gzip and PNG) is implemented here as well.
 */

/** Hex-encode a byte array. */
export function toHex(bytes: Uint8Array): string {
  let out = ''
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0')
  return out
}

/* ------------------------------------------------------------------ MD5 --- */

const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
]

/** K[i] = floor(abs(sin(i + 1)) * 2^32) */
const MD5_K = (() => {
  const table = new Uint32Array(64)
  for (let i = 0; i < 64; i++) {
    table[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0
  }
  return table
})()

/** Compute the MD5 digest of the given bytes. */
export function md5(input: Uint8Array): Uint8Array {
  const messageLength = input.length
  const paddedLength = (((messageLength + 8) >>> 6) + 1) << 6

  const buffer = new Uint8Array(paddedLength)
  buffer.set(input)
  buffer[messageLength] = 0x80

  const view = new DataView(buffer.buffer)
  const bitLength = messageLength * 8
  view.setUint32(paddedLength - 8, bitLength >>> 0, true)
  view.setUint32(paddedLength - 4, Math.floor(bitLength / 4294967296), true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  const words = new Uint32Array(16)

  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i++) words[i] = view.getUint32(offset + i * 4, true)

    let a = a0
    let b = b0
    let c = c0
    let d = d0

    for (let i = 0; i < 64; i++) {
      let f: number
      let g: number

      if (i < 16) {
        f = (b & c) | (~b & d)
        g = i
      } else if (i < 32) {
        f = (d & b) | (~d & c)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        f = b ^ c ^ d
        g = (3 * i + 5) % 16
      } else {
        f = c ^ (b | ~d)
        g = (7 * i) % 16
      }

      f = (f + a + MD5_K[i] + words[g]) >>> 0
      a = d
      d = c
      c = b
      b = (b + ((f << MD5_S[i]) | (f >>> (32 - MD5_S[i])))) >>> 0
    }

    a0 = (a0 + a) >>> 0
    b0 = (b0 + b) >>> 0
    c0 = (c0 + c) >>> 0
    d0 = (d0 + d) >>> 0
  }

  const digest = new Uint8Array(16)
  const out = new DataView(digest.buffer)
  out.setUint32(0, a0, true)
  out.setUint32(4, b0, true)
  out.setUint32(8, c0, true)
  out.setUint32(12, d0, true)
  return digest
}

/* ---------------------------------------------------------------- CRC32 --- */

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

/** Compute the CRC-32 (IEEE) checksum of the given bytes. */
export function crc32(input: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < input.length; i++) {
    crc = CRC32_TABLE[(crc ^ input[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

/* ------------------------------------------------------------------ SHA --- */

export type ShaAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-512'

/** Digests supported by WebCrypto's `subtle.digest`. */
export const SHA_ALGORITHMS: ShaAlgorithm[] = ['SHA-1', 'SHA-256', 'SHA-512']

/**
 * Hash bytes with WebCrypto. Throws a friendly error when the SubtleCrypto
 * API is unavailable (it requires a secure context in most browsers).
 */
export async function shaDigest(algorithm: ShaAlgorithm, input: Uint8Array): Promise<Uint8Array> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) {
    throw new Error(
      'The Web Crypto API is not available in this browser context (it needs a secure connection).',
    )
  }
  const buffer = await subtle.digest(algorithm, input as unknown as BufferSource)
  return new Uint8Array(buffer)
}

/** Convenience wrapper: hash bytes with SHA and return lowercase hex. */
export async function shaHex(algorithm: ShaAlgorithm, input: Uint8Array): Promise<string> {
  return toHex(await shaDigest(algorithm, input))
}
