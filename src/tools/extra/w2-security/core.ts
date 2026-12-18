/**
 * Shared, dependency-free helpers for the wave-two security tools.
 *
 * Everything here runs locally: randomness comes from the platform CSPRNG
 * (`crypto.getRandomValues`), hashing from `crypto.subtle`. No helper opens a
 * socket, reads the network, or stores anything.
 *
 * The module is deliberately free of React so the maths can be unit tested on
 * its own.
 */

/** A byte buffer backed by a real `ArrayBuffer` (not a `SharedArrayBuffer`). */
export type Bytes = Uint8Array<ArrayBuffer>

/* ------------------------------------------------------------------ random */

/**
 * Cryptographically secure random bytes.
 *
 * `crypto.getRandomValues` is the browser's CSPRNG — the same source the
 * platform uses for TLS nonces. It is not a "verified" value in any external
 * sense; it is simply the strongest randomness the browser exposes.
 */
export function randomBytes(length: number): Bytes {
  if (!Number.isInteger(length) || length < 0) {
    throw new Error('Byte length must be a non-negative whole number.')
  }
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return bytes
}

/* -------------------------------------------------------------------- hex */

/** Hex-encode bytes, lower case, two characters per byte. */
export function toHex(bytes: Uint8Array): string {
  let out = ''
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0')
  return out
}

/** Decode a hex string into bytes. Throws on odd length or non-hex input. */
export function fromHex(hex: string): Bytes {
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

/* ----------------------------------------------------------------- base64 */

/** Standard base64 (with padding). */
export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

/** Decode standard or URL-safe base64 into bytes. */
export function fromBase64(text: string): Bytes {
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

/** URL-safe base64: `+` → `-`, `/` → `_`, padding removed. */
export function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/* ----------------------------------------------------------------- base32 */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/** RFC 4648 base32-encode bytes (upper case, no padding). */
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
 * Padding, whitespace, dashes and lower case are tolerated because
 * authenticator apps format shared secrets in several different ways.
 */
export function base32Decode(text: string): Bytes {
  const clean = text.replace(/=+$/g, '').replace(/[\s-]/g, '').toUpperCase()
  if (clean.length === 0) throw new Error('Enter a base32 secret.')
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char)
    if (index < 0) {
      throw new Error(`"${char}" is not a base32 character. Base32 uses A-Z and 2-7 only.`)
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

/* ------------------------------------------------------------------- utf8 */

/**
 * UTF-8 encode a string.
 *
 * The bytes are copied into a fresh buffer so the result is always a plain
 * `Uint8Array<ArrayBuffer>` — WebCrypto rejects views over a
 * `SharedArrayBuffer`, and some environments hand back a buffer from another
 * realm.
 */
export function utf8ToBytes(text: string): Bytes {
  return new Uint8Array(new TextEncoder().encode(text))
}

/** UTF-8 decode bytes. */
export function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes)
}

/* -------------------------------------------------------- constant time */

/** The outcome of a constant-time byte comparison. */
export interface CompareResult {
  /** True only when both strings are byte-identical. */
  equal: boolean
  /** Whether the two strings are the same length in bytes. */
  sameLength: boolean
  /** Byte length of the first string. */
  byteLengthA: number
  /** Byte length of the second string. */
  byteLengthB: number
  /** Byte index of the first difference, or `null` when the strings match. */
  firstDifference: number | null
}

/**
 * Compare two strings without an early exit.
 *
 * Every byte position is visited and the differences are accumulated into a
 * single running value, so the amount of work does not depend on *where* the
 * strings diverge. (It still depends on the length, which is why the length
 * difference is reported separately.)
 */
export function constantTimeCompare(a: string, b: string): CompareResult {
  const bytesA = utf8ToBytes(a)
  const bytesB = utf8ToBytes(b)
  const length = Math.max(bytesA.length, bytesB.length)

  let diff = bytesA.length ^ bytesB.length
  for (let i = 0; i < length; i++) {
    const left = i < bytesA.length ? bytesA[i] : 0
    const right = i < bytesB.length ? bytesB[i] : 0
    diff |= left ^ right
  }

  const equal = diff === 0
  let firstDifference: number | null = null
  if (!equal) {
    for (let i = 0; i < length; i++) {
      const left = i < bytesA.length ? bytesA[i] : 0
      const right = i < bytesB.length ? bytesB[i] : 0
      if (left !== right) {
        firstDifference = i
        break
      }
    }
  }

  return {
    equal,
    sameLength: bytesA.length === bytesB.length,
    byteLengthA: bytesA.length,
    byteLengthB: bytesB.length,
    firstDifference,
  }
}

/** Constant-time comparison of two byte buffers. */
export function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  const length = Math.max(a.length, b.length)
  let diff = a.length ^ b.length
  for (let i = 0; i < length; i++) {
    const left = i < a.length ? a[i] : 0
    const right = i < b.length ? b[i] : 0
    diff |= left ^ right
  }
  return diff === 0
}

/* ------------------------------------------------------------ obfuscation */

/** Marker prefixed to an obfuscated payload so it can be recognised. */
export const OBFUSCATION_PREFIX = 'OBF1:'

/** XOR every byte of `data` with the repeating `key`. */
export function xorBytes(data: Uint8Array, key: Uint8Array): Bytes {
  if (key.length === 0) {
    throw new Error('The obfuscation key cannot be empty.')
  }
  const out = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i++) {
    out[i] = data[i] ^ key[i % key.length]
  }
  return out
}

/**
 * Obfuscate text with a repeating XOR key and wrap the result in base64.
 *
 * This is deliberately *not* encryption — see the tool UI.
 */
export function obfuscateString(text: string, key: string): string {
  if (key.length === 0) {
    throw new Error('Enter a key to obfuscate with.')
  }
  const payload = xorBytes(utf8ToBytes(text), utf8ToBytes(key))
  return OBFUSCATION_PREFIX + toBase64(payload)
}

/** Reverse `obfuscateString`. */
export function deobfuscateString(payload: string, key: string): string {
  if (key.length === 0) {
    throw new Error('Enter the key used to obfuscate the text.')
  }
  const trimmed = payload.trim()
  const body = trimmed.startsWith(OBFUSCATION_PREFIX)
    ? trimmed.slice(OBFUSCATION_PREFIX.length)
    : trimmed
  if (body.length === 0) {
    throw new Error('Paste an obfuscated payload to decode.')
  }
  const bytes = fromBase64(body)
  return bytesToUtf8(xorBytes(bytes, utf8ToBytes(key)))
}

/* --------------------------------------------------------------- entropy */

/**
 * Bits of entropy for a string of `length` characters drawn uniformly from a
 * pool of `poolSize` characters: `length × log2(poolSize)`.
 */
export function entropyBits(length: number, poolSize: number): number {
  if (length <= 0 || poolSize <= 1) return 0
  return length * Math.log2(poolSize)
}

/** How a passphrase is assumed to have been built. */
export type EntropyModel = 'wordlist' | 'characters'

/** Inputs for `estimatePassphraseEntropy`. */
export interface PassphraseEntropyInput {
  /** The passphrase itself. */
  text: string
  /** Size of the alphabet each character could have come from. */
  charsetSize: number
  /** Number of words in the dictionary the words were drawn from. */
  dictionarySize: number
  /** The strength the user wants to reach. */
  targetBits: number
  /** Which model describes how the passphrase was built. */
  model: EntropyModel
}

/** The numbers behind a passphrase strength estimate. */
export interface PassphraseEntropyResult {
  wordCount: number
  characterCount: number
  bitsPerWord: number
  bitsPerCharacter: number
  /** `wordCount × log2(dictionarySize)`. */
  wordListBits: number
  /** `characterCount × log2(charsetSize)`. */
  characterBits: number
  /** The figure that matches the selected model. */
  estimateBits: number
  /** Words needed to reach `targetBits` from the same dictionary. */
  wordsNeededForTarget: number
  /** Random characters needed to reach `targetBits` from the same alphabet. */
  charactersNeededForTarget: number
}

/**
 * Estimate the entropy of a passphrase two ways and pick one.
 *
 * The word model assumes every word was drawn independently from a dictionary
 * of `dictionarySize` entries. The character model assumes every character
 * was drawn uniformly from an alphabet of `charsetSize` symbols. Which one
 * applies depends on how the passphrase was actually made, so the caller
 * chooses — the tool exposes that as a switch rather than guessing.
 */
export function estimatePassphraseEntropy(input: PassphraseEntropyInput): PassphraseEntropyResult {
  const words = input.text.trim().split(/\s+/).filter(Boolean)
  const characters = input.text.replace(/\s/g, '').length
  const charsetSize = Math.max(2, input.charsetSize)
  const dictionarySize = Math.max(2, input.dictionarySize)

  const bitsPerWord = Math.log2(dictionarySize)
  const bitsPerCharacter = Math.log2(charsetSize)
  const wordListBits = words.length * bitsPerWord
  const characterBits = characters * bitsPerCharacter

  return {
    wordCount: words.length,
    characterCount: characters,
    bitsPerWord,
    bitsPerCharacter,
    wordListBits,
    characterBits,
    estimateBits: input.model === 'wordlist' ? wordListBits : characterBits,
    wordsNeededForTarget: Math.ceil(input.targetBits / bitsPerWord),
    charactersNeededForTarget: Math.ceil(input.targetBits / bitsPerCharacter),
  }
}

/* ------------------------------------------------------- password patterns */

/** How serious a detected pattern is. */
export type FindingSeverity = 'low' | 'medium' | 'high'

/** A single structural weakness found in a password. */
export interface PatternFinding {
  /** Stable identifier for the pattern that matched. */
  id: string
  /** Short human label. */
  label: string
  /** One line explaining what was found. */
  detail: string
  /** How serious the finding is. */
  severity: FindingSeverity
  /** The fragment that triggered the finding. */
  matched: string
}

/** Keyboard runs that show up in almost every cracked password. */
const KEYBOARD_RUNS = [
  'qwerty',
  'asdf',
  'zxcv',
  'qazwsx',
  'wsxedc',
  '1qaz2wsx',
  'zaq12wsx',
  '123456',
  '098765',
  '!@#$%',
  'qweasd',
  'asdzxc',
]

/** Words that top every password-cracking list. */
const COMMON_WORDS = [
  'password',
  'admin',
  'welcome',
  'qwerty',
  'letmein',
  'monkey',
  'dragon',
  'football',
  'baseball',
  'sunshine',
  'princess',
  'login',
  'master',
  'hello',
  'freedom',
  'whatever',
  'trustno1',
  'starwars',
  'shadow',
  'superman',
  'michael',
  'jennifer',
  'jordan',
  'harley',
  'ranger',
  'daniel',
  'andrew',
  'joshua',
  'thomas',
  'charlie',
  'robert',
  'buster',
  'soccer',
  'hockey',
  'killer',
  'george',
  'summer',
  'winter',
  'spring',
  'autumn',
  'orange',
  'chocolate',
  'ginger',
  'pepper',
  'angel',
  'cheese',
  'coffee',
  'cookie',
  'banana',
  'apple',
  'changeme',
  'secret',
  'iloveyou',
  'flower',
  'purple',
  'silver',
  'diamond',
  'guitar',
  'matrix',
  'london',
  'paris',
  'tokyo',
  'amanda',
  'ashley',
  'chelsea',
  'destiny',
  'jasmine',
  'madison',
  'olivia',
  'samantha',
  'taylor',
  'victoria',
  'william',
  'carlos',
  'junior',
  'trustme',
  'letmein1',
]

/** Character swaps that stand in for a letter inside a "leet" password. */
const LEET_TO_I: Record<string, string> = {
  '@': 'a',
  '4': 'a',
  '8': 'b',
  '(': 'c',
  '{': 'c',
  '[': 'c',
  '3': 'e',
  '6': 'g',
  '9': 'g',
  '1': 'i',
  '!': 'i',
  '|': 'i',
  '0': 'o',
  '2': 'z',
  '7': 't',
  '+': 't',
  '5': 's',
  '$': 's',
}

/** Same swaps, but reading `1` as a lowercase L. */
const LEET_TO_L: Record<string, string> = { ...LEET_TO_I, '1': 'l' }

/** Replace leet characters with the letter they stand in for. */
export function deleet(text: string, table: Record<string, string> = LEET_TO_I): string {
  let out = ''
  for (const char of text.toLowerCase()) {
    out += table[char] ?? char
  }
  return out
}

/** Keyboard runs (in either direction) present in the text. */
export function findKeyboardRuns(text: string): string[] {
  const lower = text.toLowerCase()
  const found: string[] = []
  for (const run of KEYBOARD_RUNS) {
    const reversed = [...run].reverse().join('')
    if (lower.includes(run) && !found.includes(run)) found.push(run)
    if (reversed !== run && lower.includes(reversed) && !found.includes(reversed)) {
      found.push(reversed)
    }
  }
  return found
}

/** Runs of three or more identical characters, or repeated short blocks. */
export function findRepeats(text: string): string[] {
  const lower = text.toLowerCase()
  const found = new Set<string>()
  for (const match of lower.match(/(.)\1{2,}/g) ?? []) found.add(match)
  for (const match of lower.match(/(.{2,4})\1+/g) ?? []) found.add(match)
  return [...found]
}

/** Ascending or descending character sequences such as `abc` or `987`. */
export function findSequences(text: string): string[] {
  const lower = text.toLowerCase()
  const found: string[] = []
  for (let i = 0; i < lower.length; i++) {
    for (const step of [1, -1]) {
      let length = 1
      while (
        i + length < lower.length &&
        lower.charCodeAt(i + length) - lower.charCodeAt(i + length - 1) === step
      ) {
        length++
      }
      if (length >= 3) {
        const run = lower.slice(i, i + length)
        if (!found.includes(run)) found.push(run)
      }
    }
  }
  return found
}

/** Words from the common-password list that appear as whole words. */
export function findCommonWords(text: string): string[] {
  const tokens = text.toLowerCase().split(/[^a-z]+/).filter(Boolean)
  return COMMON_WORDS.filter((word) => tokens.includes(word))
}

/** Common words that only appear once leet substitutions are undone. */
export function findLeetSubstitutions(text: string): string[] {
  const direct = new Set(findCommonWords(text))
  const found = new Set<string>()
  for (const table of [LEET_TO_I, LEET_TO_L]) {
    for (const word of findCommonWords(deleet(text, table))) {
      if (!direct.has(word)) found.add(word)
    }
  }
  return [...found]
}

/** Year-like numbers such as `1998` or `2024`. */
export function findYears(text: string): string[] {
  return [...new Set(text.match(/(?:19|20)\d{2}/g) ?? [])]
}

/**
 * Find every structural weakness in a password.
 *
 * Only the findings are returned — the password itself is never echoed back
 * and is not stored anywhere.
 */
export function detectWeakPatterns(password: string): PatternFinding[] {
  const findings: PatternFinding[] = []
  if (password.length === 0) return findings

  for (const run of findKeyboardRuns(password)) {
    findings.push({
      id: 'keyboard-run',
      label: 'Keyboard run',
      detail: `"${run}" follows the physical key order of a keyboard, so cracking tools try it early.`,
      severity: 'high',
      matched: run,
    })
  }

  for (const repeat of findRepeats(password)) {
    findings.push({
      id: 'repeat',
      label: 'Repeated characters',
      detail: `"${repeat}" repeats the same character or block over and over.`,
      severity: 'medium',
      matched: repeat,
    })
  }

  for (const sequence of findSequences(password)) {
    findings.push({
      id: 'sequence',
      label: 'Character sequence',
      detail: `"${sequence}" runs in order (abc, 123, cba and so on).`,
      severity: 'medium',
      matched: sequence,
    })
  }

  for (const word of findCommonWords(password)) {
    findings.push({
      id: 'common-word',
      label: 'Common word',
      detail: `"${word}" is one of the most common words in password lists.`,
      severity: 'high',
      matched: word,
    })
  }

  for (const word of findLeetSubstitutions(password)) {
    findings.push({
      id: 'leet-substitution',
      label: 'Leetspeak substitution',
      detail: `Swapping symbols for letters turns this into the common word "${word}".`,
      severity: 'high',
      matched: word,
    })
  }

  for (const year of findYears(password)) {
    findings.push({
      id: 'year',
      label: 'Year-like number',
      detail: `"${year}" looks like a year, which is a common guess.`,
      severity: 'low',
      matched: year,
    })
  }

  const trailing = password.match(/([a-z]+)(\d{1,4})$/i)
  if (trailing) {
    findings.push({
      id: 'trailing-digits',
      label: 'Word plus digits',
      detail: `"${trailing[1]}" followed by ${trailing[2].length} digit${
        trailing[2].length === 1 ? '' : 's'
      } — a word with digits tacked on is one of the first patterns cracking tools try.`,
      severity: 'medium',
      matched: trailing[1],
    })
  }

  const order: Record<FindingSeverity, number> = { high: 0, medium: 1, low: 2 }
  return findings.sort((a, b) => order[a.severity] - order[b.severity])
}

/* ------------------------------------------------------------- redaction */

/** The kinds of sensitive value the redactor can look for. */
export type RedactionType = 'email' | 'phone' | 'card' | 'ip' | 'apikey'

/** Every redaction type, in the order they are searched. */
export const REDACTION_TYPES: RedactionType[] = ['email', 'phone', 'card', 'ip', 'apikey']

/** The placeholder written in place of a matched value. */
export const REDACTION_PLACEHOLDERS: Record<RedactionType, string> = {
  email: '[EMAIL]',
  phone: '[PHONE]',
  card: '[CARD]',
  ip: '[IP]',
  apikey: '[APIKEY]',
}

/** A label for each redaction type, used in the UI. */
export const REDACTION_LABELS: Record<RedactionType, string> = {
  email: 'Email addresses',
  phone: 'Phone numbers',
  card: 'Card numbers',
  ip: 'IP addresses',
  apikey: 'API keys and tokens',
}

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g

const PHONE_PATTERN =
  /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d{3,4}(?:[\s.-]\d{2,4}){1,3}/g

const CARD_PATTERN = /\b(?:\d[ -]?){12,18}\d\b/g

const IPV4_PATTERN = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g

const IPV6_PATTERN = /\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}\b/g

const API_KEY_PATTERNS: RegExp[] = [
  /\bsk-(?:live|test|proj)?[-_]?[A-Za-z0-9]{16,}/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bAIza[0-9A-Za-z_-]{35}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
  /(?<![A-Za-z0-9])[A-Fa-f0-9]{32,}(?![A-Za-z0-9])/g,
  /(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{40,}={0,2}(?![A-Za-z0-9+/=])/g,
]

/**
 * Which type wins when two candidates cover the same text.
 *
 * A card number and a phone number can match the very same span of digits, so
 * the more specific label is given the lower number and wins the tie.
 */
const TYPE_PRIORITY: Record<RedactionType, number> = {
  email: 0,
  apikey: 1,
  ip: 2,
  card: 3,
  phone: 4,
}

/**
 * Does this run of digits read like a phone number?
 *
 * A phone number carries at least seven digits and at most fifteen (the E.164
 * limit), and it is not a date such as `2024-01-15`.
 */
function looksLikePhone(value: string): boolean {
  const digits = value.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) return false
  if (/^\d{4}[-./]\d{1,2}[-./]\d{1,2}$/.test(value.trim())) return false
  return true
}

/** The regular expressions used for each redaction type. */
export function redactionPatterns(type: RedactionType): RegExp[] {
  switch (type) {
    case 'email':
      return [EMAIL_PATTERN]
    case 'phone':
      return [PHONE_PATTERN]
    case 'card':
      return [CARD_PATTERN]
    case 'ip':
      return [IPV4_PATTERN, IPV6_PATTERN]
    case 'apikey':
      return API_KEY_PATTERNS
  }
}

/** One sensitive value found in a block of text. */
export interface SensitiveMatch {
  type: RedactionType
  start: number
  end: number
  value: string
}

/**
 * Find every sensitive value of the given types.
 *
 * Overlapping candidates are resolved in favour of the longer match, so a
 * 16-digit card number is not also reported as a phone number.
 */
export function findSensitiveData(text: string, types: RedactionType[]): SensitiveMatch[] {
  const matches: SensitiveMatch[] = []

  for (const type of types) {
    for (const pattern of redactionPatterns(type)) {
      pattern.lastIndex = 0
      let match: RegExpExecArray | null
      while ((match = pattern.exec(text)) !== null) {
        if (match[0].length === 0) {
          pattern.lastIndex++
          continue
        }
        if (type === 'phone' && !looksLikePhone(match[0])) continue
        matches.push({
          type,
          start: match.index,
          end: match.index + match[0].length,
          value: match[0],
        })
      }
    }
  }

  matches.sort(
    (a, b) => a.start - b.start || b.end - a.end || TYPE_PRIORITY[a.type] - TYPE_PRIORITY[b.type],
  )

  const accepted: SensitiveMatch[] = []
  for (const match of matches) {
    const overlaps = accepted.some(
      (taken) => match.start < taken.end && taken.start < match.end,
    )
    if (!overlaps) accepted.push(match)
  }

  return accepted.sort((a, b) => a.start - b.start)
}

/** The redacted text plus what was found. */
export interface RedactionResult {
  /** The text with every match replaced by a placeholder. */
  redacted: string
  /** The matches that were replaced, in the order they appear. */
  matches: SensitiveMatch[]
  /** How many values of each type were found. */
  counts: Record<RedactionType, number>
}

/** Replace every sensitive value with a placeholder. */
export function redactText(text: string, types: RedactionType[]): RedactionResult {
  const matches = findSensitiveData(text, types)
  const counts: Record<RedactionType, number> = {
    email: 0,
    phone: 0,
    card: 0,
    ip: 0,
    apikey: 0,
  }

  let redacted = ''
  let cursor = 0
  for (const match of matches) {
    redacted += text.slice(cursor, match.start)
    redacted += REDACTION_PLACEHOLDERS[match.type]
    cursor = match.end
    counts[match.type]++
  }
  redacted += text.slice(cursor)

  return { redacted, matches, counts }
}

/**
 * Luhn checksum — the mod-10 test most card numbers satisfy.
 *
 * Used only to label a candidate, never to decide whether it is real.
 */
export function luhnValid(digits: string): boolean {
  const clean = digits.replace(/\D/g, '')
  if (clean.length < 12) return false
  let sum = 0
  let double = false
  for (let i = clean.length - 1; i >= 0; i--) {
    let value = clean.charCodeAt(i) - 48
    if (double) {
      value *= 2
      if (value > 9) value -= 9
    }
    sum += value
    double = !double
  }
  return sum % 10 === 0
}

/* ------------------------------------------------------------------ pbkdf2 */

/** The default PBKDF2 work factor offered by the UI. */
export const DEFAULT_PBKDF2_ITERATIONS = 210000

/** The algorithm label used in the PHC-style output string. */
export const PBKDF2_ALGORITHM = 'pbkdf2-sha256'

/**
 * `crypto.subtle` only exists in a secure context (https, or localhost).
 * Failing loudly beats a confusing "undefined is not a function".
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

/** Derive `keyBytes` from `password` with PBKDF2-HMAC-SHA-256. */
export async function pbkdf2Sha256(
  password: string,
  salt: Bytes,
  iterations: number,
  keyBytes: number,
): Promise<Bytes> {
  if (!Number.isInteger(iterations) || iterations < 1) {
    throw new Error('The iteration count must be a positive whole number.')
  }
  const subtle = requireSubtle()
  const material = await subtle.importKey(
    'raw',
    utf8ToBytes(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    keyBytes * 8,
  )
  return new Uint8Array(bits)
}

/** A parsed PHC-style PBKDF2 string. */
export interface PhcString {
  algorithm: string
  iterations: number
  salt: string
  hash: string
}

/**
 * Format a PBKDF2 result as a PHC-style string:
 * `$pbkdf2-sha256$i=210000$<salt>$<hash>` (base64, no padding).
 */
export function formatPhcString(
  algorithm: string,
  iterations: number,
  salt: Uint8Array,
  hash: Uint8Array,
): string {
  const saltPart = toBase64(salt).replace(/=+$/, '')
  const hashPart = toBase64(hash).replace(/=+$/, '')
  return `$${algorithm}$i=${iterations}$${saltPart}$${hashPart}`
}

/** Parse a PHC-style PBKDF2 string. Throws a readable message when it cannot. */
export function parsePhcString(text: string): PhcString {
  const trimmed = text.trim()
  const match = /^\$([a-z0-9-]+)\$i=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(trimmed)
  if (!match) {
    throw new Error(
      'That is not a PHC string. Expected $pbkdf2-sha256$i=<iterations>$<salt>$<hash>.',
    )
  }
  return {
    algorithm: match[1],
    iterations: Number.parseInt(match[2], 10),
    salt: match[3],
    hash: match[4],
  }
}

/**
 * Re-derive a key from a PHC string and compare it in constant time.
 *
 * Returns false for any string that does not parse, so a malformed value is
 * never reported as a match.
 */
export async function verifyPhcString(password: string, phc: string): Promise<boolean> {
  const parsed = parsePhcString(phc)
  if (parsed.algorithm !== PBKDF2_ALGORITHM) {
    throw new Error(
      `Only ${PBKDF2_ALGORITHM} is supported here, not "${parsed.algorithm}".`,
    )
  }
  const salt = fromBase64(parsed.salt)
  const expected = fromBase64(parsed.hash)
  const derived = await pbkdf2Sha256(password, salt, parsed.iterations, expected.length)
  return constantTimeEqualBytes(derived, expected)
}

/* ------------------------------------------------------------ totp secret */

/** The fields that make up a TOTP enrolment URI. */
export interface OtpAuthOptions {
  /** The base32 shared secret. */
  secret: string
  /** The service name, shown first in the label. */
  issuer: string
  /** The account the code belongs to. */
  account: string
  /** How many digits the code has. */
  digits: number
  /** The time step in seconds. */
  period: number
  /** The HMAC hash the authenticator should use. */
  algorithm: 'SHA1' | 'SHA256' | 'SHA512'
}

/** Build the `otpauth://` enrolment URI an authenticator app expects. */
export function buildOtpAuthUri(options: OtpAuthOptions): string {
  const issuer = options.issuer.trim()
  const account = options.account.trim()
  const label = issuer ? `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}` : encodeURIComponent(account)
  const params = [
    `secret=${options.secret.trim()}`,
    `issuer=${encodeURIComponent(issuer)}`,
    `algorithm=${options.algorithm}`,
    `digits=${options.digits}`,
    `period=${options.period}`,
  ]
  return `otpauth://totp/${label}?${params.join('&')}`
}
