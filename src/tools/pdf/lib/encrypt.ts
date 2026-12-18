/**
 * PDF standard security handler (ISO 32000-1, section 7.6).
 *
 * This produces a genuinely password-protected PDF: every string and every
 * stream in the document is encrypted with a per-object key derived from the
 * user password, and the trailer carries an /Encrypt dictionary plus a file
 * identifier. Readers that implement the standard security handler (Acrobat,
 * Preview, Chrome, Firefox, pdf.js) will prompt for the password.
 *
 * Two algorithms are supported:
 *   - `aes-128` — AES-128 in CBC mode (revision 4, PDF 1.6). Default.
 *   - `rc4-128` — RC4 with a 128-bit key (revision 3, PDF 1.4). Offered as a
 *     fallback for environments without the Web Crypto API.
 *
 * MD5 and RC4 are implemented in `crypto.ts` because the Web Crypto API does
 * not expose them.
 */

import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFObject,
  PDFRawStream,
  PDFRef,
  PDFString,
  PDFStream,
} from 'pdf-lib'
import { bytesToHex, concatBytes, md5, randomBytes, rc4, xorBytes } from './crypto'

/** The 32-byte padding string from the PDF specification. */
const PASSWORD_PADDING = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01,
  0x08, 0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53,
  0x69, 0x7a,
])

/** Supported encryption algorithms. */
export type EncryptionAlgorithm = 'aes-128' | 'rc4-128'

export interface EncryptOptions {
  /** Password required to open the document. */
  userPassword: string
  /** Password that grants full access. Falls back to the user password. */
  ownerPassword: string
  algorithm: EncryptionAlgorithm
  /** Signed 32-bit permission flags (the /P entry). */
  permissions: number
}

/**
 * Permission presets offered in the UI.
 *
 * The /P entry is a 32 bit flag: bit 2 allows printing, bit 3 modifying, bit 4
 * copying, bit 5 annotating and bit 6 filling in forms. The top bits are
 * reserved and must be set, which is why every value here starts at
 * 0xffffffc (all permissions granted).
 */
export const PERMISSION_PRESETS = {
  /** Everything allowed. */
  full: -4,
  /** Everything except printing. */
  noPrint: -6,
  /** No printing, editing, copying, annotating or form filling. */
  readOnly: -62,
} as const

/** Latin-1 encode a string into bytes (PDF passwords are byte strings). */
function latin1Bytes(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) {
    bytes[i] = text.charCodeAt(i) & 0xff
  }
  return bytes
}

/** Pad or truncate a password to exactly 32 bytes (spec step (a)). */
function padPassword(password: string): Uint8Array {
  const raw = latin1Bytes(password)
  const padded = new Uint8Array(32)
  const kept = Math.min(raw.length, 32)
  padded.set(raw.subarray(0, kept), 0)
  padded.set(PASSWORD_PADDING.subarray(0, 32 - kept), kept)
  return padded
}

function int32le(value: number): Uint8Array {
  const bytes = new Uint8Array(4)
  new DataView(bytes.buffer).setInt32(0, value, true)
  return bytes
}

/** Algorithm 3: the RC4 key used to compute the /O entry. */
function computeOwnerKey(ownerPassword: string): Uint8Array {
  let digest = md5(padPassword(ownerPassword))
  for (let i = 0; i < 50; i++) {
    digest = md5(digest)
  }
  return digest.subarray(0, 16)
}

/** Algorithm 3 (steps e–h): the /O entry itself. */
function computeOwnerValue(rc4Key: Uint8Array, userPassword: string): Uint8Array {
  let value = rc4(rc4Key, padPassword(userPassword))
  for (let i = 1; i < 20; i++) {
    value = rc4(xorBytes(rc4Key, i), value)
  }
  return value
}

/** Algorithm 2: the document encryption key. */
function computeEncryptionKey(
  userPassword: string,
  ownerValue: Uint8Array,
  permissions: number,
  id1: Uint8Array,
): Uint8Array {
  let digest = md5(
    concatBytes(padPassword(userPassword), ownerValue, int32le(permissions), id1),
  )
  for (let i = 0; i < 50; i++) {
    digest = md5(digest.subarray(0, 16))
  }
  return digest.subarray(0, 16)
}

/** Algorithm 5: the /U entry. */
function computeUserValue(key: Uint8Array, id1: Uint8Array): Uint8Array {
  let value = md5(concatBytes(PASSWORD_PADDING, id1))
  value = rc4(key, value)
  for (let i = 1; i < 20; i++) {
    value = rc4(xorBytes(key, i), value)
  }
  // The remaining 16 bytes are arbitrary padding.
  return concatBytes(value, new Uint8Array(16))
}

/** Algorithm 1: the per-object key. */
function computeObjectKey(
  baseKey: Uint8Array,
  ref: PDFRef,
  useAes: boolean,
): Uint8Array {
  const objectNumber = new Uint8Array(3)
  new DataView(objectNumber.buffer).setUint16(0, ref.objectNumber, true)
  objectNumber[2] = (ref.objectNumber >> 16) & 0xff

  const generation = new Uint8Array(2)
  new DataView(generation.buffer).setUint16(0, ref.generationNumber, true)

  const parts: Uint8Array[] = [baseKey, objectNumber, generation]
  if (useAes) parts.push(latin1Bytes('sAlT'))

  const digest = md5(concatBytes(...parts))
  return digest.subarray(0, Math.min(baseKey.length + 5, 16))
}

async function aesEncrypt(key: Uint8Array, iv: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  // `slice()` gives a copy backed by a plain ArrayBuffer, which is what the
  // WebCrypto typings want.
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    key.slice(),
    { name: 'AES-CBC' },
    false,
    ['encrypt'],
  )
  const ciphertext = new Uint8Array(
    await globalThis.crypto.subtle.encrypt({ name: 'AES-CBC', iv: iv.slice() }, cryptoKey, data.slice()),
  )
  return concatBytes(iv, ciphertext)
}

/** True when AES-128 is both requested and available. */
export function isAesAvailable(): boolean {
  const webCrypto = globalThis.crypto
  return Boolean(webCrypto && webCrypto.subtle && typeof webCrypto.getRandomValues === 'function')
}

class Encryptor {
  private readonly processed = new WeakSet<object>()
  private readonly useAes: boolean

  constructor(useAes: boolean) {
    this.useAes = useAes
  }

  async encryptBytes(data: Uint8Array, objectKey: Uint8Array): Promise<Uint8Array> {
    if (!this.useAes) return rc4(objectKey, data)
    return aesEncrypt(objectKey, randomBytes(16), data)
  }

  private async encryptString(value: PDFObject, objectKey: Uint8Array): Promise<PDFObject> {
    if (this.processed.has(value)) return value
    this.processed.add(value)
    const bytes =
      value instanceof PDFString || value instanceof PDFHexString
        ? value.asBytes()
        : new Uint8Array(0)
    const encrypted = await this.encryptBytes(bytes, objectKey)
    return PDFHexString.of(bytesToHex(encrypted))
  }

  private async encryptDict(dict: PDFDict, objectKey: Uint8Array): Promise<void> {
    for (const [key, value] of dict.entries()) {
      if (value instanceof PDFString || value instanceof PDFHexString) {
        const encrypted = await this.encryptString(value, objectKey)
        if (encrypted !== value) dict.set(key, encrypted)
      } else if (value instanceof PDFDict) {
        await this.encryptDict(value, objectKey)
      } else if (value instanceof PDFArray) {
        await this.encryptArray(value, objectKey)
      }
    }
  }

  private async encryptArray(array: PDFArray, objectKey: Uint8Array): Promise<void> {
    for (let index = 0; index < array.size(); index++) {
      const value = array.get(index)
      if (value instanceof PDFString || value instanceof PDFHexString) {
        const encrypted = await this.encryptString(value, objectKey)
        if (encrypted !== value) array.set(index, encrypted)
      } else if (value instanceof PDFDict) {
        await this.encryptDict(value, objectKey)
      } else if (value instanceof PDFArray) {
        await this.encryptArray(value, objectKey)
      }
    }
  }

  /** Encrypt one indirect object, returning the replacement when there is one. */
  async encryptObject(object: PDFObject, objectKey: Uint8Array): Promise<PDFObject> {
    if (object instanceof PDFString || object instanceof PDFHexString) {
      return this.encryptString(object, objectKey)
    }
    if (object instanceof PDFRawStream) {
      if (this.processed.has(object)) return object
      this.processed.add(object)
      await this.encryptDict(object.dict, objectKey)
      const encrypted = await this.encryptBytes(object.getContents(), objectKey)
      return PDFRawStream.of(object.dict, encrypted)
    }
    if (object instanceof PDFStream) {
      if (this.processed.has(object)) return object
      this.processed.add(object)
      await this.encryptDict(object.dict, objectKey)
      const encrypted = await this.encryptBytes(object.getContents(), objectKey)
      return PDFRawStream.of(object.dict, encrypted)
    }
    if (object instanceof PDFDict) {
      if (this.processed.has(object)) return object
      this.processed.add(object)
      await this.encryptDict(object, objectKey)
      return object
    }
    if (object instanceof PDFArray) {
      if (this.processed.has(object)) return object
      this.processed.add(object)
      await this.encryptArray(object, objectKey)
      return object
    }
    return object
  }
}

/**
 * Encrypt a loaded document in place and return the serialised bytes.
 *
 * The document must not already be encrypted.
 */
export async function encryptPdfDocument(
  doc: PDFDocument,
  options: EncryptOptions,
): Promise<Uint8Array> {
  if (doc.isEncrypted) {
    throw new Error('This PDF is already encrypted — decrypt it first before adding protection.')
  }

  const useAes = options.algorithm === 'aes-128'
  if (useAes && !isAesAvailable()) {
    throw new Error('AES encryption is unavailable in this browser session.')
  }

  const id1 = randomBytes(16)
  const id2 = randomBytes(16)

  const ownerPassword = options.ownerPassword || options.userPassword
  const ownerKey = computeOwnerKey(ownerPassword)
  const ownerValue = computeOwnerValue(ownerKey, options.userPassword)
  const baseKey = computeEncryptionKey(
    options.userPassword,
    ownerValue,
    options.permissions,
    id1,
  )
  const userValue = computeUserValue(baseKey, id1)

  const context = doc.context

  // The file identifier lives in the trailer and is never itself encrypted.
  const idArray = PDFArray.withContext(context)
  idArray.push(PDFHexString.of(bytesToHex(id1)))
  idArray.push(PDFHexString.of(bytesToHex(id2)))
  context.trailerInfo.ID = idArray

  const encryptor = new Encryptor(useAes)
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    const objectKey = computeObjectKey(baseKey, ref, useAes)
    const replacement = await encryptor.encryptObject(object, objectKey)
    if (replacement !== object) {
      context.assign(ref, replacement)
    }
  }

  const encryptDict = PDFDict.withContext(context)
  encryptDict.set(PDFName.of('Filter'), PDFName.of('Standard'))
  encryptDict.set(PDFName.of('V'), PDFNumber.of(useAes ? 4 : 2))
  encryptDict.set(PDFName.of('R'), PDFNumber.of(useAes ? 4 : 3))
  encryptDict.set(PDFName.of('Length'), PDFNumber.of(128))
  encryptDict.set(PDFName.of('P'), PDFNumber.of(options.permissions))
  encryptDict.set(PDFName.of('O'), PDFHexString.of(bytesToHex(ownerValue)))
  encryptDict.set(PDFName.of('U'), PDFHexString.of(bytesToHex(userValue)))

  if (useAes) {
    const cryptFilter = PDFDict.withContext(context)
    cryptFilter.set(PDFName.of('CFM'), PDFName.of('AESV2'))
    cryptFilter.set(PDFName.of('Length'), PDFNumber.of(16))
    const filters = PDFDict.withContext(context)
    filters.set(PDFName.of('StdCF'), cryptFilter)
    encryptDict.set(PDFName.of('CF'), filters)
    encryptDict.set(PDFName.of('StmF'), PDFName.of('StdCF'))
    encryptDict.set(PDFName.of('StrF'), PDFName.of('StdCF'))
  }

  context.trailerInfo.Encrypt = context.register(encryptDict)

  // Object streams are disabled so that every encrypted object is written as
  // a top level indirect object — exactly what the security handler expects.
  return doc.save({ useObjectStreams: false, updateFieldAppearances: false })
}
