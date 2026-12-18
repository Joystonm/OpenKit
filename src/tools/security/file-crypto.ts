/**
 * AES-256-GCM encryption for arbitrary files.
 *
 * This is a self-describing container so a decryptor only needs the encrypted
 * file and the secret — the salt, the IV, the iteration count and the original
 * filename all travel inside it:
 *
 * ```
 * offset  size  field
 * 0       4     magic "OKF1"
 * 4       1     format version
 * 5       1     flags (bit 0: the key is a raw 256-bit hex key)
 * 6       4     PBKDF2 iterations (big endian, 0 when a raw key is used)
 * 10      2     original filename length in bytes (big endian)
 * 12      2     salt length (big endian)
 * 14      2     IV length (big endian)
 * 16      4     ciphertext length (big endian)
 * 20      n     original filename (UTF-8)
 * 20+n    s     salt
 * 20+n+s  i     IV
 * ...     p     ciphertext (includes the 16-byte GCM tag)
 * ```
 *
 * AES-GCM authenticates the ciphertext, so a wrong password or a tampered
 * file fails loudly instead of returning garbage.
 */

import { fromHex, randomBytes, requireSubtle, toHex, utf8ToBytes } from './crypto-lib'

/** Magic bytes that identify an OpenKit encrypted file. */
export const FILE_MAGIC = 'OKF1'

/** Current container format version. */
export const FILE_VERSION = 1

/** Default PBKDF2 iteration count. */
export const DEFAULT_FILE_ITERATIONS = 210000

/** How the AES key is obtained. */
export type FileKeyMode = 'password' | 'hex'

/** The header of an encrypted file. */
export interface FileContainerHeader {
  version: number
  iterations: number
  kdf: 'PBKDF2-SHA-256' | 'raw-hex-key'
  originalName: string
  salt: Uint8Array
  iv: Uint8Array
  ciphertextLength: number
}

/** A parsed encrypted file. */
export interface ParsedContainer {
  header: FileContainerHeader
  ciphertext: Uint8Array
}

/** Bytes of the fixed-size part of the header. */
const HEADER_SIZE = 20

/** Flag bit: the key is a raw hex key rather than a derived passphrase. */
const FLAG_RAW_KEY = 0x01

/** Join byte arrays into one. */
function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

/** Derive a 256-bit AES key from a passphrase with PBKDF2-HMAC-SHA-256. */
async function deriveKey(
  secret: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const subtle = requireSubtle()
  const material = await subtle.importKey(
    'raw',
    utf8ToBytes(secret) as BufferSource,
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

/** Build the key for a given mode. */
async function buildKey(
  secret: string,
  mode: FileKeyMode,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  return mode === 'hex'
    ? importKeyFromHex(secret)
    : deriveKey(secret, salt, iterations)
}

/**
 * Encrypt raw bytes into an OpenKit container.
 *
 * The original filename is stored in the header so the decryptor can restore
 * it; it is not secret, but it is also not needed to decrypt.
 */
export async function encryptFileBytes(
  data: Uint8Array,
  originalName: string,
  secret: string,
  mode: FileKeyMode = 'password',
  iterations: number = DEFAULT_FILE_ITERATIONS,
): Promise<Uint8Array> {
  if (!secret) {
    throw new Error(mode === 'hex' ? 'Enter a 64-character hex key.' : 'Enter a passphrase.')
  }

  const salt = mode === 'hex' ? new Uint8Array(0) : randomBytes(16)
  const iv = randomBytes(12)
  const key = await buildKey(secret, mode, salt, iterations)

  const subtle = requireSubtle()
  const encrypted = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    data as BufferSource,
  )
  const ciphertext = new Uint8Array(encrypted)

  const nameBytes = utf8ToBytes(originalName.slice(0, 255))

  const header = new Uint8Array(HEADER_SIZE)
  const view = new DataView(header.buffer)
  for (let i = 0; i < 4; i += 1) header[i] = FILE_MAGIC.charCodeAt(i)
  header[4] = FILE_VERSION
  header[5] = mode === 'hex' ? FLAG_RAW_KEY : 0
  view.setUint32(6, mode === 'hex' ? 0 : iterations, false)
  view.setUint16(10, nameBytes.length, false)
  view.setUint16(12, salt.length, false)
  view.setUint16(14, iv.length, false)
  view.setUint32(16, ciphertext.length, false)

  return concatBytes([header, nameBytes, salt, iv, ciphertext])
}

/** Parse the header of an encrypted file, throwing a clear error when it is not one. */
export function parseContainer(bytes: Uint8Array): ParsedContainer {
  if (bytes.length < HEADER_SIZE) {
    throw new Error('That file is too small to be an encrypted OpenKit file.')
  }

  let magic = ''
  for (let i = 0; i < 4; i += 1) magic += String.fromCharCode(bytes[i])
  if (magic !== FILE_MAGIC) {
    throw new Error(
      'That is not an OpenKit encrypted file. The header does not start with the expected "OKF1" signature.',
    )
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const version = bytes[4]
  if (version !== FILE_VERSION) {
    throw new Error(`Unsupported container version ${version}. This tool reads version ${FILE_VERSION}.`)
  }

  const flags = bytes[5]
  const iterations = view.getUint32(6, false)
  const nameLength = view.getUint16(10, false)
  const saltLength = view.getUint16(12, false)
  const ivLength = view.getUint16(14, false)
  const ciphertextLength = view.getUint32(16, false)

  const expected = HEADER_SIZE + nameLength + saltLength + ivLength + ciphertextLength
  if (bytes.length !== expected) {
    throw new Error(
      `The encrypted file is truncated or has been altered: it should hold ${expected} bytes but holds ${bytes.length}.`,
    )
  }

  let offset = HEADER_SIZE
  const nameBytes = bytes.slice(offset, offset + nameLength)
  offset += nameLength
  const salt = bytes.slice(offset, offset + saltLength)
  offset += saltLength
  const iv = bytes.slice(offset, offset + ivLength)
  offset += ivLength
  const ciphertext = bytes.slice(offset, offset + ciphertextLength)

  return {
    header: {
      version,
      iterations,
      kdf: (flags & FLAG_RAW_KEY) !== 0 ? 'raw-hex-key' : 'PBKDF2-SHA-256',
      originalName: new TextDecoder().decode(nameBytes),
      salt,
      iv,
      ciphertextLength,
    },
    ciphertext,
  }
}

/** Decrypt an OpenKit container, returning the plaintext and the original filename. */
export async function decryptFileBytes(
  bytes: Uint8Array,
  secret: string,
): Promise<{ data: Uint8Array; originalName: string; kdf: 'PBKDF2-SHA-256' | 'raw-hex-key' }> {
  const { header, ciphertext } = parseContainer(bytes)

  if (!secret) {
    throw new Error(header.kdf === 'raw-hex-key' ? 'Enter the 64-character hex key.' : 'Enter the passphrase.')
  }

  if (header.iv.length !== 12) {
    throw new Error(`The IV must be 12 bytes; this file carries ${header.iv.length}.`)
  }

  const mode: FileKeyMode = header.kdf === 'raw-hex-key' ? 'hex' : 'password'
  const key = await buildKey(secret, mode, header.salt, header.iterations || DEFAULT_FILE_ITERATIONS)

  const subtle = requireSubtle()
  try {
    const decrypted = await subtle.decrypt(
      { name: 'AES-GCM', iv: header.iv as BufferSource },
      key,
      ciphertext as BufferSource,
    )
    return { data: new Uint8Array(decrypted), originalName: header.originalName, kdf: header.kdf }
  } catch {
    throw new Error(
      'Decryption failed. The passphrase is most likely wrong, or the file has been altered — AES-GCM detects any change to the encrypted data.',
    )
  }
}

/** A hex-encoded random 256-bit key, offered as an alternative to a passphrase. */
export function generateFileKey(): string {
  return toHex(randomBytes(32))
}
