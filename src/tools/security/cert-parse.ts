/**
 * A minimal ASN.1/DER reader for X.509 certificates.
 *
 * It walks just far enough to reach the `Validity` structure and pull out the
 * `notBefore` and `notAfter` times, plus a couple of convenient identifiers.
 * Everything runs locally — no certificate authority or revocation service is
 * contacted.
 */

import { fromBase64, requireSubtle, toHex } from './crypto-lib'

/** A parsed DER tag-length-value node. */
interface DerNode {
  tag: number
  constructed: boolean
  contentStart: number
  contentEnd: number
  children?: DerNode[]
}

/** Read one tag-length-value triple starting at `offset`. */
function parseTlv(bytes: Uint8Array, offset: number): { node: DerNode; next: number } {
  const tag = bytes[offset]
  let cursor = offset + 1
  if (cursor >= bytes.length) throw new Error('The certificate data ends unexpectedly.')

  let length = bytes[cursor]
  cursor++
  if (length & 0x80) {
    const count = length & 0x7f
    if (count === 0 || count > 4) {
      throw new Error('The certificate uses a length encoding this reader does not support.')
    }
    length = 0
    for (let i = 0; i < count; i++) {
      length = (length << 8) | bytes[cursor]
      cursor++
    }
  }

  const contentStart = cursor
  const contentEnd = contentStart + length
  if (contentEnd > bytes.length) throw new Error('The certificate data is truncated.')

  const node: DerNode = {
    tag,
    constructed: (tag & 0x20) !== 0,
    contentStart,
    contentEnd,
  }

  if (node.constructed) {
    const children: DerNode[] = []
    let inner = contentStart
    while (inner < contentEnd) {
      const { node: child, next } = parseTlv(bytes, inner)
      children.push(child)
      inner = next
    }
    node.children = children
  }

  return { node, next: contentEnd }
}

/** Read the ASCII text inside a node. */
function nodeText(bytes: Uint8Array, node: DerNode): string {
  return new TextDecoder('ascii').decode(bytes.subarray(node.contentStart, node.contentEnd))
}

/** Parse an ASN.1 `Time` (UTCTime or GeneralizedTime) into a Date. */
function parseTime(bytes: Uint8Array, node: DerNode): Date {
  const text = nodeText(bytes, node).trim()

  if (node.tag === 0x17) {
    // UTCTime: YYMMDDHHMM[SS]Z — the century is implied by the two-digit year.
    const match = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?/.exec(text)
    if (!match) throw new Error(`Could not read the time value "${text}".`)
    const twoDigitYear = Number(match[1])
    const year = twoDigitYear >= 50 ? 1900 + twoDigitYear : 2000 + twoDigitYear
    return new Date(
      Date.UTC(
        year,
        Number(match[2]) - 1,
        Number(match[3]),
        Number(match[4]),
        Number(match[5]),
        Number(match[6] ?? 0),
      ),
    )
  }

  if (node.tag === 0x18) {
    // GeneralizedTime: YYYYMMDDHHMM[SS]Z
    const match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?/.exec(text)
    if (!match) throw new Error(`Could not read the time value "${text}".`)
    return new Date(
      Date.UTC(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        Number(match[4]),
        Number(match[5]),
        Number(match[6] ?? 0),
      ),
    )
  }

  throw new Error(`Unexpected ASN.1 tag 0x${node.tag.toString(16)} where a time was expected.`)
}

/** Find the common name (OID 2.5.4.3) inside an X.501 `Name`. */
function findCommonName(bytes: Uint8Array, nameNode: DerNode | undefined): string | null {
  if (!nameNode?.children) return null
  for (const rdn of nameNode.children) {
    for (const attribute of rdn.children ?? []) {
      const parts = attribute.children ?? []
      if (parts.length < 2) continue
      const oid = parts[0]
      const isCommonName =
        oid.contentEnd - oid.contentStart === 3 &&
        bytes[oid.contentStart] === 0x55 &&
        bytes[oid.contentStart + 1] === 0x04 &&
        bytes[oid.contentStart + 2] === 0x03
      if (!isCommonName) continue
      try {
        return nodeText(bytes, parts[1])
      } catch {
        return null
      }
    }
  }
  return null
}

/** Everything the checker reads out of a certificate. */
export interface CertificateInfo {
  notBefore: Date
  notAfter: Date
  subject: string | null
  issuer: string | null
  serial: string | null
  fingerprintSha256: string
  byteLength: number
}

/** Pull the base64 body out of a PEM block, or accept a bare base64 body. */
export function extractPemBody(pem: string): string {
  const match = /-----BEGIN [^-]+-----([\s\S]*?)-----END [^-]+-----/.exec(pem)
  if (match) return match[1].replace(/\s+/g, '')

  const stripped = pem.replace(/\s+/g, '')
  if (!/^[A-Za-z0-9+/=]+$/.test(stripped) || stripped.length < 32) {
    throw new Error('That does not look like a PEM certificate or a base64 DER body.')
  }
  return stripped
}

/** Parse an X.509 certificate from PEM text. */
export async function parseCertificate(pem: string): Promise<CertificateInfo> {
  const body = extractPemBody(pem)
  let bytes: Uint8Array
  try {
    bytes = fromBase64(body)
  } catch {
    throw new Error('The certificate body is not valid base64.')
  }
  if (bytes.length < 64) {
    throw new Error('That is too short to be a certificate.')
  }

  const { node: certificate } = parseTlv(bytes, 0)
  if (certificate.tag !== 0x30) {
    throw new Error(
      'The outermost ASN.1 element is not a SEQUENCE, so this is not an X.509 certificate.',
    )
  }

  const certificateChildren = certificate.children ?? []
  const tbs = certificateChildren[0]
  if (!tbs || tbs.tag !== 0x30) {
    throw new Error('The certificate does not contain a TBSCertificate structure.')
  }

  const tbsChildren = tbs.children ?? []
  let index = 0
  if (tbsChildren[0]?.tag === 0xa0) index = 1 // the explicit [0] version tag

  const serialNode = tbsChildren[index]
  const issuerNode = tbsChildren[index + 2]
  const validityNode = tbsChildren[index + 3]
  const subjectNode = tbsChildren[index + 4]

  if (!validityNode || validityNode.tag !== 0x30) {
    throw new Error('The validity structure could not be located in this certificate.')
  }

  const validityChildren = validityNode.children ?? []
  if (validityChildren.length < 2) {
    throw new Error(
      'The validity structure does not contain both a notBefore and a notAfter date.',
    )
  }

  const notBefore = parseTime(bytes, validityChildren[0])
  const notAfter = parseTime(bytes, validityChildren[1])

  let serial: string | null = null
  if (serialNode) {
    try {
      serial = toHex(bytes.subarray(serialNode.contentStart, serialNode.contentEnd))
    } catch {
      serial = null
    }
  }

  const subtle = requireSubtle()
  const digest = new Uint8Array(await subtle.digest('SHA-256', bytes as BufferSource))

  return {
    notBefore,
    notAfter,
    subject: findCommonName(bytes, subjectNode),
    issuer: findCommonName(bytes, issuerNode),
    serial,
    fingerprintSha256: toHex(digest).replace(/(..)(?=.)/g, '$1:'),
    byteLength: bytes.length,
  }
}
