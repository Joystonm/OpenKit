/**
 * The encrypted vault format.
 *
 * The whole vault is one encrypted blob in local storage. Nothing inside it
 * is readable until the passphrase is accepted: the titles are encrypted
 * along with the passwords.
 */

import { fromBase64, toBase64 } from '../crypto-lib'

/** One saved entry. */
export interface VaultEntry {
  id: string
  title: string
  username: string
  password: string
  url: string
  note: string
  updatedAt: string
}

/** The decrypted contents of a vault. */
export interface VaultContents {
  entries: VaultEntry[]
}

/** The encrypted envelope stored in local storage. */
export interface VaultEnvelope {
  /** 'OKV1' — the format marker. */
  magic: string
  /** PBKDF2 iteration count. */
  iterations: number
  /** The salt, base64. */
  salt: string
  /** The IV, base64. */
  iv: string
  /** The ciphertext, base64. */
  ciphertext: string
}

/** The local storage key the vault lives under. */
export const VAULT_STORAGE_KEY = 'openkit.password-vault.v1'

/** The format marker. */
export const VAULT_MAGIC = 'OKV1'

/** How many times the passphrase is stretched. */
export const VAULT_ITERATIONS = 210_000

/** Build the envelope that holds an encrypted vault. */
export function makeEnvelope(
  iterations: number,
  salt: Uint8Array,
  iv: Uint8Array,
  ciphertext: Uint8Array,
): VaultEnvelope {
  return {
    magic: VAULT_MAGIC,
    iterations,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertext),
  }
}

/** Read an envelope back, checking the format marker. */
export function readEnvelope(text: string): VaultEnvelope | null {
  try {
    const parsed = JSON.parse(text) as Partial<VaultEnvelope>
    if (
      parsed.magic !== VAULT_MAGIC ||
      typeof parsed.salt !== 'string' ||
      typeof parsed.iv !== 'string' ||
      typeof parsed.ciphertext !== 'string' ||
      typeof parsed.iterations !== 'number'
    ) {
      return null
    }
    return parsed as VaultEnvelope
  } catch {
    return null
  }
}

/** Decode the parts of an envelope into bytes. */
export function decodeEnvelope(envelope: VaultEnvelope): {
  salt: Uint8Array
  iv: Uint8Array
  ciphertext: Uint8Array
} {
  return {
    salt: fromBase64(envelope.salt),
    iv: fromBase64(envelope.iv),
    ciphertext: fromBase64(envelope.ciphertext),
  }
}

/**
 * Estimate the strength of a password.
 *
 * This is a rough entropy estimate based on the size of the character set and
 * the length. It says nothing about whether the password has been published
 * or reused — only the user can know that.
 */
export function estimateStrength(password: string): {
  bits: number
  label: 'Very weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong'
} {
  if (password.length === 0) return { bits: 0, label: 'Very weak' }

  let pool = 0
  if (/[a-z]/.test(password)) pool += 26
  if (/[A-Z]/.test(password)) pool += 26
  if (/[0-9]/.test(password)) pool += 10
  if (/[^a-zA-Z0-9]/.test(password)) pool += 33

  // A rough penalty for repeating characters and simple runs.
  const unique = new Set(password).size
  const variety = unique / password.length
  const bits = Math.round(password.length * Math.log2(pool) * (0.5 + 0.5 * variety))

  const label =
    bits < 36 ? 'Very weak' : bits < 60 ? 'Weak' : bits < 90 ? 'Fair' : bits < 128 ? 'Strong' : 'Very strong'

  return { bits, label }
}
