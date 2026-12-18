/**
 * JSON Web Key inspection.
 *
 * A JWK is a JSON object describing a public or private key. A JWKS is a set
 * of them, usually served from a well-known URL. This module reads either and
 * reports what each key is, without ever revealing secret key material.
 */

import { sha256Base64Url, utf8Bytes } from './sha256'

export interface JwkDescription {
  kid: string | null
  kty: string
  alg: string | null
  use: string | null
  keyOps: string[]
  crv: string | null
  /** The public key material, decoded for display. */
  details: { label: string; value: string }[]
  /** The RFC 7638 thumbprint, when the required members are present. */
  thumbprint: string | null
  /** Set when the key carries secret material. */
  isSecret: boolean
  notes: string[]
}

export interface JwksResult {
  keys: JwkDescription[]
  error: string | null
}

/** Decode base64url text into bytes. */
function decodeBase64Url(text: string): Uint8Array {
  const normalised = text.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalised + '='.repeat((4 - (normalised.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** The size of a key field in bits, taken from its encoded length. */
function fieldBits(bytes: Uint8Array): number {
  return bytes.length * 8
}

/** Decode a big-endian byte string into a decimal string. */
function toDecimal(bytes: Uint8Array): string {
  let value = 0n
  for (const byte of bytes) value = value * 256n + BigInt(byte)
  return value.toString(10)
}

/** The RFC 7638 canonical JSON for a key's required members. */
function canonicalThumbprintInput(key: Record<string, unknown>): string | null {
  const kty = key.kty
  if (kty === 'EC') {
    if (typeof key.crv !== 'string' || typeof key.x !== 'string' || typeof key.y !== 'string') {
      return null
    }
    return `{"crv":"${key.crv}","kty":"EC","x":"${key.x}","y":"${key.y}"}`
  }
  if (kty === 'RSA') {
    if (typeof key.e !== 'string' || typeof key.n !== 'string') return null
    return `{"e":"${key.e}","kty":"RSA","n":"${key.n}"}`
  }
  if (kty === 'oct') {
    if (typeof key.k !== 'string') return null
    return `{"k":"${key.k}","kty":"oct"}`
  }
  if (kty === 'OKP') {
    if (typeof key.crv !== 'string' || typeof key.x !== 'string') return null
    return `{"crv":"${key.crv}","kty":"OKP","x":"${key.x}"}`
  }
  return null
}

/** Describe one JWK. */
export function describeJwk(key: Record<string, unknown>): JwkDescription {
  const kty = typeof key.kty === 'string' ? key.kty : 'unknown'
  const details: { label: string; value: string }[] = []
  const notes: string[] = []
  const isSecret = Boolean(key.d) || kty === 'oct'

  if (kty === 'RSA') {
    if (typeof key.n === 'string') {
      const modulus = decodeBase64Url(key.n)
      details.push({ label: 'Modulus (n)', value: `${fieldBits(modulus)} bits` })
    }
    if (typeof key.e === 'string') {
      details.push({ label: 'Exponent (e)', value: toDecimal(decodeBase64Url(key.e)) })
    }
    if (key.d !== undefined) {
      notes.push('This key carries the private exponent, so it is a private key.')
    }
  } else if (kty === 'EC') {
    if (typeof key.crv === 'string') details.push({ label: 'Curve', value: key.crv })
    if (typeof key.x === 'string') {
      details.push({ label: 'X coordinate', value: `${fieldBits(decodeBase64Url(key.x))} bits` })
    }
    if (typeof key.y === 'string') {
      details.push({ label: 'Y coordinate', value: `${fieldBits(decodeBase64Url(key.y))} bits` })
    }
    if (key.d !== undefined) {
      notes.push('This key carries the private scalar, so it is a private key.')
    }
  } else if (kty === 'OKP') {
    if (typeof key.crv === 'string') details.push({ label: 'Curve', value: key.crv })
    if (typeof key.x === 'string') {
      details.push({ label: 'Public key (x)', value: `${fieldBits(decodeBase64Url(key.x))} bits` })
    }
    if (key.d !== undefined) {
      notes.push('This key carries the private scalar, so it is a private key.')
    }
  } else if (kty === 'oct') {
    if (typeof key.k === 'string') {
      const bytes = decodeBase64Url(key.k)
      details.push({ label: 'Secret length', value: `${bytes.length} bytes` })
      notes.push('This is a symmetric secret. Its value is not shown here.')
    }
  } else {
    notes.push(`The key type "${kty}" is not one this tool knows how to describe.`)
  }

  if (Array.isArray(key.x5c) && key.x5c.length > 0) {
    details.push({ label: 'Certificate chain', value: `${key.x5c.length} certificate(s)` })
  }

  const canonical = canonicalThumbprintInput(key)
  const thumbprint = canonical ? sha256Base64Url(canonical) : null

  const keyOps = Array.isArray(key.key_ops)
    ? key.key_ops.filter((entry): entry is string => typeof entry === 'string')
    : []

  return {
    kid: typeof key.kid === 'string' ? key.kid : null,
    kty,
    alg: typeof key.alg === 'string' ? key.alg : null,
    use: typeof key.use === 'string' ? key.use : null,
    keyOps,
    crv: typeof key.crv === 'string' ? key.crv : null,
    details,
    thumbprint,
    isSecret,
    notes,
  }
}

/**
 * Read a JWKS document.
 *
 * Both a key set and a single bare key are accepted, because both turn up in
 * the wild.
 */
export function describeJwks(source: string): JwksResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch (error) {
    return {
      keys: [],
      error: error instanceof Error ? error.message : 'The document is not valid JSON.',
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { keys: [], error: 'A key set must be a JSON object.' }
  }

  const record = parsed as Record<string, unknown>
  const list = Array.isArray(record.keys) ? record.keys : [record]

  if (list.length === 0) {
    return { keys: [], error: 'The key set contains no keys.' }
  }

  const keys: JwkDescription[] = []
  for (const entry of list) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return { keys: [], error: 'A key in the set is not an object.' }
    }
    keys.push(describeJwk(entry as Record<string, unknown>))
  }

  return { keys, error: null }
}

/**
 * Count the bytes of the key material, used for the header's size figure.
 */
export function keyMaterialSize(key: Record<string, unknown>): number {
  const parts = ['n', 'e', 'x', 'y', 'k', 'd'].filter(
    (name) => typeof key[name] === 'string',
  ) as string[]
  return parts.reduce((total, name) => total + utf8Bytes(key[name] as string).length, 0)
}
