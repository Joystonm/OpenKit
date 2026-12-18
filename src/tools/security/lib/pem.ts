/**
 * PEM encoding for keys exported from the Web Crypto API.
 *
 * The browser hands back DER bytes; PEM is the same bytes in base64 with a
 * header and footer, wrapped at 64 characters.
 */

import { fromBase64, toBase64 } from '../crypto-lib'

/** Wrap base64 text at the conventional 64-character line width. */
export function wrapBase64(text: string, width = 64): string {
  const lines: string[] = []
  for (let i = 0; i < text.length; i += width) {
    lines.push(text.slice(i, i + width))
  }
  return lines.join('\n')
}

/** Build a PEM block from DER bytes. */
export function toPem(label: string, der: Uint8Array): string {
  return `-----BEGIN ${label}-----\n${wrapBase64(toBase64(der))}\n-----END ${label}-----\n`
}

/** A parsed PEM block. */
export interface ParsedPem {
  /** The label between BEGIN and END, e.g. "PRIVATE KEY". */
  label: string
  /** The DER bytes the base64 body decoded to. */
  der: Uint8Array
}

/**
 * Read a PEM block back into its label and DER bytes.
 *
 * Returns null when the text does not contain a well-formed block.
 */
export function fromPem(text: string): ParsedPem | null {
  const match = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(text)
  if (!match) return null

  const body = match[2].replace(/\s+/g, '')
  if (!body) return null

  try {
    return { label: match[1].trim(), der: fromBase64(body) }
  } catch {
    return null
  }
}

/** The labels this tool understands, with the Web Crypto import format. */
export const KEY_LABELS: Record<string, 'spki' | 'pkcs8'> = {
  'PUBLIC KEY': 'spki',
  'PRIVATE KEY': 'pkcs8',
}
