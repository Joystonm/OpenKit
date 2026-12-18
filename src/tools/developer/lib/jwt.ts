/**
 * JWT decoding and HS256 verification.
 *
 * The tool never claims that an asymmetric signature is valid: RS256 and ES256
 * signatures need a public key and a full ASN.1/DER verifier, which cannot be
 * done honestly in the browser for this tool.
 */

export interface JwtHeader {
  alg?: string
  typ?: string
  kid?: string
  [key: string]: unknown
}

export interface JwtPayload {
  iss?: string
  sub?: string
  aud?: string | string[]
  exp?: number
  nbf?: number
  iat?: number
  jti?: string
  [key: string]: unknown
}

export interface DecodedJwt {
  header: JwtHeader
  payload: JwtPayload
  /** The raw signature segment, decoded to bytes. Empty when it is unreadable. */
  signature: Uint8Array
  /** The signature segment exactly as it appeared in the token. */
  signatureText: string
  /** True when the signature segment could be read as Base64URL. */
  signatureReadable: boolean
  /** The header and payload as they appeared in the token. */
  signingInput: string
  /** Claims that are turned into readable dates. */
  claims: Array<{ name: string; value: string; note?: string }>
}

/** Decode a Base64URL segment into bytes. */
export function base64UrlToBytes(segment: string): Uint8Array {
  const cleaned = segment.replace(/-/g, '+').replace(/_/g, '/')
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    throw new Error('The segment is not valid Base64URL text.')
  }
  const padded = cleaned + '='.repeat((4 - (cleaned.length % 4)) % 4)
  let binary: string
  try {
    binary = atob(padded)
  } catch {
    throw new Error('The segment is not valid Base64URL text.')
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** Decode a Base64URL segment into a UTF-8 string. */
export function base64UrlToText(segment: string): string {
  return new TextDecoder().decode(base64UrlToBytes(segment))
}

/** Split a JWT into its three segments. */
export function splitToken(token: string): [string, string, string] {
  const parts = token.trim().split('.')
  if (parts.length !== 3) {
    throw new Error(
      'A JWT has three parts separated by dots (header, payload, signature). This token has ' +
        `${parts.length}.`,
    )
  }
  return [parts[0], parts[1], parts[2]]
}

/** Decode a JWT without verifying its signature. */
export function decodeJwt(token: string): DecodedJwt {
  const [headerPart, payloadPart, signaturePart] = splitToken(token)

  let header: JwtHeader
  let payload: JwtPayload
  try {
    header = JSON.parse(base64UrlToText(headerPart)) as JwtHeader
  } catch {
    throw new Error('The header segment is not valid Base64URL-encoded JSON.')
  }
  try {
    payload = JSON.parse(base64UrlToText(payloadPart)) as JwtPayload
  } catch {
    throw new Error('The payload segment is not valid Base64URL-encoded JSON.')
  }

  const claims: DecodedJwt['claims'] = []
  const describeTime = (name: string, value: unknown): void => {
    if (typeof value !== 'number') return
    const date = new Date(value * 1000)
    if (Number.isNaN(date.getTime())) return
    claims.push({
      name,
      value: date.toISOString(),
      note: date.toLocaleString(),
    })
  }

  describeTime('exp', payload.exp)
  describeTime('nbf', payload.nbf)
  describeTime('iat', payload.iat)

  const now = Math.floor(Date.now() / 1000)
  if (typeof payload.exp === 'number') {
    claims.push({
      name: 'exp status',
      value: payload.exp > now ? 'Not expired' : 'Expired',
      note:
        payload.exp > now
          ? `Expires in ${formatDuration(payload.exp - now)}.`
          : `Expired ${formatDuration(now - payload.exp)} ago.`,
    })
  }

  let signature: Uint8Array = new Uint8Array(0)
  let signatureReadable = true
  try {
    signature = base64UrlToBytes(signaturePart)
  } catch {
    // A signature that is not valid Base64URL cannot be compared against
    // anything, so it is reported as unreadable rather than as invalid.
    signatureReadable = false
  }

  return {
    header,
    payload,
    signature,
    signatureText: signaturePart,
    signatureReadable,
    signingInput: `${headerPart}.${payloadPart}`,
    claims,
  }
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minute(s)`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hour(s)`
  return `${Math.floor(seconds / 86400)} day(s)`
}

export type VerificationResult =
  | { status: 'valid'; message: string }
  | { status: 'invalid'; message: string }
  | { status: 'unsupported'; message: string }
  | { status: 'error'; message: string }

/**
 * Verify the signature of an HS256/HS384/HS512 token with the given secret.
 * Anything else is reported as unsupported rather than as valid or invalid.
 */
export async function verifyHsJwt(
  token: string,
  secret: string,
  algorithm: string,
): Promise<VerificationResult> {
  const hash: AlgorithmIdentifier =
    algorithm === 'HS384'
      ? 'SHA-384'
      : algorithm === 'HS512'
        ? 'SHA-512'
        : 'SHA-256'

  if (algorithm !== 'HS256' && algorithm !== 'HS384' && algorithm !== 'HS512') {
    return {
      status: 'unsupported',
      message: `${algorithm} signatures are not HMAC based, so they cannot be verified with a shared secret.`,
    }
  }

  const subtle = globalThis.crypto?.subtle
  if (!subtle) {
    return {
      status: 'error',
      message: 'The Web Crypto API is not available in this browser context.',
    }
  }

  try {
    const [headerPart, payloadPart, signaturePart] = splitToken(token)
    const key = await subtle.importKey(
      'raw',
      new TextEncoder().encode(secret) as unknown as BufferSource,
      { name: 'HMAC', hash },
      false,
      ['sign'],
    )
    const signature = await subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(`${headerPart}.${payloadPart}`) as unknown as BufferSource,
    )
    const expected = new Uint8Array(signature)
    let actual: Uint8Array
    try {
      actual = base64UrlToBytes(signaturePart)
    } catch {
      return { status: 'invalid', message: 'The signature segment is not valid Base64URL.' }
    }

    if (expected.length !== actual.length) {
      return { status: 'invalid', message: 'The signature does not match the secret.' }
    }
    let difference = 0
    for (let i = 0; i < expected.length; i++) difference |= expected[i] ^ actual[i]
    if (difference !== 0) {
      return { status: 'invalid', message: 'The signature does not match the secret.' }
    }
    return { status: 'valid', message: `The signature is a valid ${algorithm} HMAC for this secret.` }
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'The signature could not be verified.',
    }
  }
}

/** A note explaining what can and cannot be verified for a given algorithm. */
export function algorithmNote(alg: string): string {
  switch (alg.toUpperCase()) {
    case 'HS256':
    case 'HS384':
    case 'HS512':
      return 'HMAC signature: can be verified with the shared secret below.'
    case 'RS256':
    case 'RS384':
    case 'RS512':
    case 'PS256':
    case 'PS384':
    case 'PS512':
      return 'RSA signature: needs the public key. Its validity cannot be confirmed here, so it is reported as unverified.'
    case 'ES256':
    case 'ES384':
    case 'ES512':
      return 'ECDSA signature: needs the public key. Its validity cannot be confirmed here, so it is reported as unverified.'
    case 'none':
      return 'The "none" algorithm means no signature at all, so there is nothing to verify.'
    default:
      return 'Unknown algorithm: its signature cannot be verified here.'
  }
}
