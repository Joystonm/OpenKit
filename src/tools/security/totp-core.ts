/**
 * RFC 6238 TOTP, implemented on top of the Web Crypto API.
 *
 * The counter is `floor(unixTime / period)`, written as an 8-byte big-endian
 * value. The HMAC is then truncated with the RFC's dynamic truncation and
 * reduced modulo 10^digits.
 */

import { base32Decode, requireSubtle } from './crypto-lib'

/** The HMAC hashes TOTP can be built on. */
export type TotpHash = 'SHA-1' | 'SHA-256' | 'SHA-512'

/**
 * Compute a TOTP code from raw secret bytes.
 *
 * @param secretBytes The shared secret.
 * @param hash The HMAC hash to use.
 * @param digits How many digits the code should have (6, 7 or 8).
 * @param period The time step in seconds.
 * @param timestamp The current time in milliseconds since the Unix epoch.
 */
export async function computeTotp(
  secretBytes: Uint8Array,
  hash: TotpHash,
  digits: number,
  period: number,
  timestamp: number,
): Promise<string> {
  if (secretBytes.length === 0) {
    throw new Error('The shared secret is empty.')
  }
  if (period <= 0) {
    throw new Error('The time step must be a positive number of seconds.')
  }

  const counter = Math.floor(timestamp / 1000 / period)
  const counterBytes = new Uint8Array(8)
  const view = new DataView(counterBytes.buffer)
  view.setUint32(0, Math.floor(counter / 0x100000000), false)
  view.setUint32(4, counter >>> 0, false)

  const subtle = requireSubtle()
  const key = await subtle.importKey(
    'raw',
    secretBytes as BufferSource,
    { name: 'HMAC', hash: { name: hash } },
    false,
    ['sign'],
  )
  const signature = new Uint8Array(
    await subtle.sign('HMAC', key, counterBytes as BufferSource),
  )

  const offset = signature[signature.length - 1] & 0x0f
  const binary =
    ((signature[offset] & 0x7f) << 24) |
    ((signature[offset + 1] & 0xff) << 16) |
    ((signature[offset + 2] & 0xff) << 8) |
    (signature[offset + 3] & 0xff)

  return String(binary % 10 ** digits).padStart(digits, '0')
}

/**
 * Compute a TOTP code from a base32 shared secret.
 *
 * This is the form most authenticator apps use, so it is what the generator
 * expects.
 */
export async function totpFromBase32(
  secret: string,
  hash: TotpHash,
  digits: number,
  period: number,
  timestamp: number,
): Promise<string> {
  const bytes = base32Decode(secret)
  return computeTotp(bytes, hash, digits, period, timestamp)
}
