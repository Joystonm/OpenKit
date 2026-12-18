/**
 * Pure helpers for the wave-two text tools.
 *
 * Everything in this file is deterministic, framework-free and side-effect
 * free so it can be unit-tested directly and reused by the tool components.
 * No network access, no DOM — just strings and numbers.
 */

/* ------------------------------------------------------------------ ROT-N */

const UPPER_A = 65
const UPPER_Z = 90
const LOWER_A = 97
const LOWER_Z = 122

/**
 * Apply a Caesar-style rotation of `shift` places to every ASCII letter.
 *
 * Case is preserved and every other character (digits, punctuation, spaces,
 * non-Latin scripts) is left untouched. The shift is normalised into the
 * 0–25 range, so -1 and 25 are the same rotation.
 */
export function rotN(text: string, shift: number): string {
  const amount = ((Math.trunc(shift) % 26) + 26) % 26
  if (amount === 0) return text

  let out = ''
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (code >= UPPER_A && code <= UPPER_Z) {
      out += String.fromCharCode(UPPER_A + ((code - UPPER_A + amount) % 26))
    } else if (code >= LOWER_A && code <= LOWER_Z) {
      out += String.fromCharCode(LOWER_A + ((code - LOWER_A + amount) % 26))
    } else {
      out += char
    }
  }
  return out
}

/** The inverse rotation of `rotN` — decoding a ROT-N shift. */
export function rotNDecode(text: string, shift: number): string {
  return rotN(text, -shift)
}

/** Count the ASCII letters in a string (used for change summaries). */
export function countAsciiLetters(text: string): number {
  let count = 0
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (
      (code >= UPPER_A && code <= UPPER_Z) ||
      (code >= LOWER_A && code <= LOWER_Z)
    ) {
      count += 1
    }
  }
  return count
}

/* -------------------------------------------------------------- URL codec */

const URI_UNRESERVED = /[!'()*]/g

/** Percent-encode a single URL component (everything reserved is escaped). */
export function percentEncodeComponent(text: string): string {
  return encodeURIComponent(text).replace(
    URI_UNRESERVED,
    (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase(),
  )
}

/**
 * Percent-encode a whole URL, keeping the structural characters
 * (`/`, `?`, `&`, `#`, `:`, …) intact.
 */
export function percentEncodeUrl(text: string): string {
  return encodeURI(text)
}

const UTF8_DECODER = new TextDecoder('utf-8')

function decodeByteRun(bytes: number[]): string {
  return UTF8_DECODER.decode(new Uint8Array(bytes))
}

/**
 * Decode percent escapes back into text.
 *
 * Unlike `decodeURIComponent` this never throws: a malformed escape is left
 * exactly as it was typed. When `plusAsSpace` is set, `+` is treated as an
 * encoded space (the `application/x-www-form-urlencoded` convention).
 */
export function percentDecode(text: string, plusAsSpace = false): string {
  const input = plusAsSpace ? text.replace(/\+/g, ' ') : text
  const out: string[] = []
  let bytes: number[] = []

  const flush = () => {
    if (bytes.length > 0) {
      out.push(decodeByteRun(bytes))
      bytes = []
    }
  }

  for (let i = 0; i < input.length; ) {
    const char = input[i]
    if (char === '%' && /^[0-9a-fA-F]{2}$/.test(input.slice(i + 1, i + 3))) {
      bytes.push(parseInt(input.slice(i + 1, i + 3), 16))
      i += 3
      continue
    }
    flush()
    out.push(char)
    i += 1
  }
  flush()

  return out.join('')
}

/* ---------------------------------------------------------- HTML entities */

/** Named HTML entities the encoder understands (name → character). */
export const HTML_NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  copy: '©',
  reg: '®',
  trade: '™',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  bull: '•',
  dagger: '†',
  laquo: '«',
  raquo: '»',
  times: '×',
  divide: '÷',
  middot: '·',
  deg: '°',
  plusmn: '±',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  sup2: '²',
  sup3: '³',
  micro: 'µ',
  para: '¶',
  sect: '§',
  pound: '£',
  euro: '€',
  yen: '¥',
  cent: '¢',
  curren: '¤',
  iexcl: '¡',
  iquest: '¿',
  shy: '\u00ad',
  aacute: 'á',
  agrave: 'à',
  acirc: 'â',
  atilde: 'ã',
  auml: 'ä',
  aring: 'å',
  aelig: 'æ',
  ccedil: 'ç',
  eacute: 'é',
  egrave: 'è',
  ecirc: 'ê',
  euml: 'ë',
  iacute: 'í',
  igrave: 'ì',
  icirc: 'î',
  iuml: 'ï',
  ntilde: 'ñ',
  oacute: 'ó',
  ograve: 'ò',
  ocirc: 'ô',
  otilde: 'õ',
  ouml: 'ö',
  oslash: 'ø',
  uacute: 'ú',
  ugrave: 'ù',
  ucirc: 'û',
  uuml: 'ü',
  yacute: 'ý',
  yuml: 'ÿ',
  larr: '←',
  uarr: '↑',
  rarr: '→',
  darr: '↓',
  harr: '↔',
  infin: '∞',
  ne: '≠',
  le: '≤',
  ge: '≥',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  theta: 'θ',
  lambda: 'λ',
  mu: 'μ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  phi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  ensp: '\u2002',
  emsp: '\u2003',
  thinsp: '\u2009',
  zwnj: '\u200c',
  zwj: '\u200d',
  lrm: '\u200e',
  rlm: '\u200f',
}

/** Character → entity text used when encoding. `'` prefers the classic `&#39;`. */
const HTML_ENCODE_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = {}
  for (const [name, char] of Object.entries(HTML_NAMED_ENTITIES)) {
    if (char === "'") continue
    if (!Object.prototype.hasOwnProperty.call(map, char)) map[char] = `&${name};`
  }
  map["'"] = '&#39;'
  map['"'] = '&quot;'
  return map
})()

export type EntityStyle = 'named' | 'numeric' | 'hex'

/**
 * Encode text as HTML entities.
 *
 * - `named`   → `&amp;`, `&quot;`, `&eacute;` … (characters without a named
 *               entity are left as they are)
 * - `numeric` → `&#233;` for the five markup characters and every non-ASCII
 *               character
 * - `hex`     → `&#xE9;` for the same set
 */
export function encodeHtmlEntities(text: string, style: EntityStyle = 'named'): string {
  let out = ''
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (style === 'named') {
      out += HTML_ENCODE_MAP[char] ?? char
      continue
    }
    const isMarkup = char === '&' || char === '<' || char === '>' || char === '"' || char === "'"
    if (!isMarkup && code <= 126) {
      out += char
      continue
    }
    out +=
      style === 'numeric'
        ? `&#${code};`
        : `&#x${code.toString(16).toUpperCase()};`
  }
  return out
}

/** Decode named, decimal and hexadecimal HTML entities back into characters. */
export function decodeHtmlEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-fA-F]+|#X[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);/g,
    (match: string, entity: string) => {
      if (entity.startsWith('#')) {
        const isHex = entity[1] === 'x' || entity[1] === 'X'
        const parsed = parseInt(isHex ? entity.slice(2) : entity.slice(1), isHex ? 16 : 10)
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 0x10ffff) return match
        if (parsed >= 0xd800 && parsed <= 0xdfff) return match
        return String.fromCodePoint(parsed)
      }
      const named = lookupEntity(entity)
      return named ?? match
    },
  )
}

/**
 * Look an entity name up in the table.
 *
 * `hasOwnProperty` is checked explicitly so that a name such as
 * `&constructor;` cannot pick up a property from `Object.prototype`.
 */
function lookupEntity(name: string): string | undefined {
  if (Object.prototype.hasOwnProperty.call(HTML_NAMED_ENTITIES, name)) {
    return HTML_NAMED_ENTITIES[name]
  }
  const lower = name.toLowerCase()
  if (Object.prototype.hasOwnProperty.call(HTML_NAMED_ENTITIES, lower)) {
    return HTML_NAMED_ENTITIES[lower]
  }
  return undefined
}

/* ------------------------------------------------------------ JSON string */

/** Escape the contents of a string so it is safe inside a JSON string literal. */
export function escapeJsonString(text: string): string {
  let out = ''
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    switch (char) {
      case '"':
        out += '\\"'
        break
      case '\\':
        out += '\\\\'
        break
      case '\b':
        out += '\\b'
        break
      case '\f':
        out += '\\f'
        break
      case '\n':
        out += '\\n'
        break
      case '\r':
        out += '\\r'
        break
      case '\t':
        out += '\\t'
        break
      default:
        out += code < 0x20 ? `\\u${code.toString(16).padStart(4, '0')}` : char
    }
  }
  return out
}

/** Wrap escaped text in the quotes of a JSON string literal. */
export function toJsonStringLiteral(text: string): string {
  return `"${escapeJsonString(text)}"`
}

/**
 * Undo `escapeJsonString`.
 *
 * Surrounding double quotes are optional, and unknown escapes are passed
 * through untouched rather than throwing.
 */
export function unescapeJsonString(input: string): string {
  let text = input.trim()
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    text = text.slice(1, -1)
  }

  let out = ''
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (char !== '\\') {
      out += char
      continue
    }
    const next = text[i + 1]
    if (next === undefined) {
      out += char
      continue
    }
    i += 1
    switch (next) {
      case 'n':
        out += '\n'
        break
      case 't':
        out += '\t'
        break
      case 'r':
        out += '\r'
        break
      case 'b':
        out += '\b'
        break
      case 'f':
        out += '\f'
        break
      case 'v':
        out += '\v'
        break
      case '0':
        out += '\0'
        break
      case '"':
        out += '"'
        break
      case "'":
        out += "'"
        break
      case '\\':
        out += '\\'
        break
      case '/':
        out += '/'
        break
      case 'u': {
        const hex = text.slice(i + 1, i + 5)
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += '\\u'
          break
        }
        let code = parseInt(hex, 16)
        i += 4
        if (
          code >= 0xd800 &&
          code <= 0xdbff &&
          text[i + 1] === '\\' &&
          text[i + 2] === 'u'
        ) {
          const lowHex = text.slice(i + 3, i + 7)
          if (/^[0-9a-fA-F]{4}$/.test(lowHex)) {
            const low = parseInt(lowHex, 16)
            if (low >= 0xdc00 && low <= 0xdfff) {
              code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00)
              i += 6
            }
          }
        }
        out += String.fromCodePoint(code)
        break
      }
      default:
        out += next
    }
  }
  return out
}

/* ----------------------------------------------------------------- Base64 */

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** Encode raw bytes as Base64. */
export function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]
    const hasB1 = i + 1 < bytes.length
    const hasB2 = i + 2 < bytes.length
    const b1 = hasB1 ? bytes[i + 1] : 0
    const b2 = hasB2 ? bytes[i + 2] : 0

    out += BASE64_ALPHABET[b0 >> 2]
    out += BASE64_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)]
    out += hasB1 ? BASE64_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)] : '='
    out += hasB2 ? BASE64_ALPHABET[b2 & 0x3f] : '='
  }
  if (urlSafe) {
    out = out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  }
  return out
}

/** Decode a Base64 string into bytes. Accepts the URL-safe alphabet too. */
export function base64ToBytes(input: string): Uint8Array {
  const cleaned = input.replace(/[\s\r\n\t]+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const body = cleaned.replace(/=+$/, '')
  if (body.length % 4 === 1) {
    throw new Error('That is not valid Base64 — the length does not line up.')
  }
  const padded = body + '='.repeat((4 - (body.length % 4)) % 4)
  const bytes = new Uint8Array(Math.floor((body.length * 3) / 4))

  let p = 0
  for (let i = 0; i < body.length; i += 4) {
    const c0 = BASE64_ALPHABET.indexOf(padded[i])
    const c1 = BASE64_ALPHABET.indexOf(padded[i + 1])
    const c2 = padded[i + 2] === '=' ? 0 : BASE64_ALPHABET.indexOf(padded[i + 2])
    const c3 = padded[i + 3] === '=' ? 0 : BASE64_ALPHABET.indexOf(padded[i + 3])
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) {
      throw new Error(
        'That is not valid Base64 — it contains characters outside the Base64 alphabet.',
      )
    }
    bytes[p++] = (c0 << 2) | (c1 >> 4)
    if (padded[i + 2] !== '=') bytes[p++] = ((c1 & 0x0f) << 4) | (c2 >> 2)
    if (padded[i + 3] !== '=') bytes[p++] = ((c2 & 0x03) << 6) | c3
  }
  return bytes
}

/** Encode text as Base64 using UTF-8, so every emoji and accent survives. */
export function encodeBase64(text: string, urlSafe = false): string {
  return bytesToBase64(new TextEncoder().encode(text), urlSafe)
}

/** Decode Base64 back into UTF-8 text. Throws on malformed input. */
export function decodeBase64(text: string): string {
  return new TextDecoder('utf-8').decode(base64ToBytes(text))
}

/* ------------------------------------------------------------ Random pick */

/**
 * Pick `count` random lines.
 *
 * With `withoutReplacement` the same line is never returned twice (the
 * result is capped at the number of available lines). Without it, lines may
 * repeat. `random` is injectable so the behaviour can be tested deterministically.
 */
export function pickRandomLines(
  lines: string[],
  count: number,
  withoutReplacement: boolean,
  random: () => number = Math.random,
): string[] {
  const pool = lines.filter((line) => line.trim() !== '')
  if (pool.length === 0) return []

  const wanted = Math.max(0, Math.trunc(count))

  if (withoutReplacement) {
    const copy = [...pool]
    const take = Math.min(wanted, copy.length)
    for (let i = 0; i < take; i += 1) {
      const j = i + Math.floor(random() * (copy.length - i))
      const swap = copy[i]
      copy[i] = copy[j]
      copy[j] = swap
    }
    return copy.slice(0, take)
  }

  const picked: string[] = []
  for (let i = 0; i < wanted; i += 1) {
    picked.push(pool[Math.floor(random() * pool.length)])
  }
  return picked
}

/* --------------------------------------------------------- Character codes */

export interface CharacterInfo {
  /** The character itself. */
  char: string
  /** Unicode code point. */
  codePoint: number
  /** `U+0041` */
  unicode: string
  /** `0x41` */
  hex: string
  /** `65` */
  decimal: number
  /** Binary form, padded to whole bytes. */
  binary: string
  /** The UTF-8 bytes of the character, as hex pairs. */
  utf8: string
  /** Unicode general category in plain English. */
  category: string
  /** A best-effort Unicode name. */
  name: string
}

const ASCII_PUNCTUATION_NAMES: Record<string, string> = {
  ' ': 'SPACE',
  '!': 'EXCLAMATION MARK',
  '"': 'QUOTATION MARK',
  '#': 'NUMBER SIGN',
  $: 'DOLLAR SIGN',
  '%': 'PERCENT SIGN',
  '&': 'AMPERSAND',
  "'": 'APOSTROPHE',
  '(': 'LEFT PARENTHESIS',
  ')': 'RIGHT PARENTHESIS',
  '*': 'ASTERISK',
  '+': 'PLUS SIGN',
  ',': 'COMMA',
  '-': 'HYPHEN-MINUS',
  '.': 'FULL STOP',
  '/': 'SOLIDUS',
  ':': 'COLON',
  ';': 'SEMICOLON',
  '<': 'LESS-THAN SIGN',
  '=': 'EQUALS SIGN',
  '>': 'GREATER-THAN SIGN',
  '?': 'QUESTION MARK',
  '@': 'COMMERCIAL AT',
  '[': 'LEFT SQUARE BRACKET',
  '\\': 'REVERSE SOLIDUS',
  ']': 'RIGHT SQUARE BRACKET',
  '^': 'CIRCUMFLEX ACCENT',
  _: 'LOW LINE',
  '`': 'GRAVE ACCENT',
  '{': 'LEFT CURLY BRACKET',
  '|': 'VERTICAL LINE',
  '}': 'RIGHT CURLY BRACKET',
  '~': 'TILDE',
}

const DIGIT_NAMES = [
  'ZERO',
  'ONE',
  'TWO',
  'THREE',
  'FOUR',
  'FIVE',
  'SIX',
  'SEVEN',
  'EIGHT',
  'NINE',
]

const GREEK_NAMES = [
  'ALPHA',
  'BETA',
  'GAMMA',
  'DELTA',
  'EPSILON',
  'ZETA',
  'ETA',
  'THETA',
  'IOTA',
  'KAPPA',
  'LAMDA',
  'MU',
  'NU',
  'XI',
  'OMICRON',
  'PI',
  'RHO',
  'SIGMA',
  'TAU',
  'UPSILON',
  'PHI',
  'CHI',
  'PSI',
  'OMEGA',
]

const CYRILLIC_NAMES = [
  'A',
  'BE',
  'VE',
  'GHE',
  'DE',
  'IE',
  'ZHE',
  'ZE',
  'I',
  'SHORT I',
  'KA',
  'EL',
  'EM',
  'EN',
  'O',
  'PE',
  'ER',
  'ES',
  'TE',
  'U',
  'EF',
  'HA',
  'TSE',
  'CHE',
  'SHA',
  'SHCHA',
  'HARD SIGN',
  'YERU',
  'SOFT SIGN',
  'E',
  'YU',
  'YA',
]

/** Best-effort Unicode name for a character. */
export function unicodeName(char: string): string {
  const code = char.codePointAt(0) ?? 0

  if (code >= 65 && code <= 90) return `LATIN CAPITAL LETTER ${char}`
  if (code >= 97 && code <= 122) return `LATIN SMALL LETTER ${char}`
  if (code >= 48 && code <= 57) return `DIGIT ${DIGIT_NAMES[code - 48]}`

  const punctuation = ASCII_PUNCTUATION_NAMES[char]
  if (punctuation) return punctuation

  if (code >= 0x0391 && code <= 0x03a9 && code !== 0x03a2) {
    return `GREEK CAPITAL LETTER ${GREEK_NAMES[code - 0x0391]}`
  }
  if (code >= 0x03b1 && code <= 0x03c9 && code !== 0x03c2) {
    return `GREEK SMALL LETTER ${GREEK_NAMES[code - 0x03b1]}`
  }
  if (code >= 0x0410 && code <= 0x042f) {
    return `CYRILLIC CAPITAL LETTER ${CYRILLIC_NAMES[code - 0x0410]}`
  }
  if (code >= 0x0430 && code <= 0x044f) {
    return `CYRILLIC SMALL LETTER ${CYRILLIC_NAMES[code - 0x0430]}`
  }
  if (code >= 0x0400 && code <= 0x040f) {
    return `CYRILLIC CAPITAL LETTER ${CYRILLIC_NAMES[code - 0x0400]}`
  }
  if (code === 0x00a0) return 'NO-BREAK SPACE'
  if (code === 0x00a9) return 'COPYRIGHT SIGN'
  if (code === 0x00ae) return 'REGISTERED SIGN'
  if (code === 0x00b0) return 'DEGREE SIGN'
  if (code === 0x00b5) return 'MICRO SIGN'
  if (code === 0x00d7) return 'MULTIPLICATION SIGN'
  if (code === 0x00f7) return 'DIVISION SIGN'
  if (code === 0x20ac) return 'EURO SIGN'
  if (code === 0x2122) return 'TRADE MARK SIGN'
  if (code === 0x2190) return 'LEFTWARDS ARROW'
  if (code === 0x2192) return 'RIGHTWARDS ARROW'
  if (code === 0x221e) return 'INFINITY'

  return `U+${code.toString(16).toUpperCase().padStart(4, '0')}`
}

/** The Unicode general category of a character, in plain English. */
export function unicodeCategory(char: string): string {
  if (/\p{Lu}/u.test(char)) return 'Uppercase letter'
  if (/\p{Ll}/u.test(char)) return 'Lowercase letter'
  if (/\p{Lt}/u.test(char)) return 'Titlecase letter'
  if (/\p{L}/u.test(char)) return 'Letter'
  if (/\p{Nd}/u.test(char)) return 'Decimal number'
  if (/\p{N}/u.test(char)) return 'Number'
  if (/\p{P}/u.test(char)) return 'Punctuation'
  if (/\p{S}/u.test(char)) return 'Symbol'
  if (/\p{Z}/u.test(char)) return 'Separator'
  if (/\p{M}/u.test(char)) return 'Mark'
  if (/\p{C}/u.test(char)) return 'Control'
  return 'Other'
}

/** Describe a single character: code point, hex, decimal, binary and name. */
export function describeCharacter(char: string): CharacterInfo {
  const codePoint = char.codePointAt(0) ?? 0
  const bytes = new TextEncoder().encode(char)
  const bitLength = codePoint === 0 ? 1 : Math.floor(Math.log2(codePoint)) + 1
  const byteWidth = Math.max(1, Math.ceil(bitLength / 8))

  return {
    char,
    codePoint,
    unicode: `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`,
    hex: `0x${codePoint.toString(16).toUpperCase()}`,
    decimal: codePoint,
    binary: codePoint.toString(2).padStart(byteWidth * 8, '0'),
    utf8: Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' '),
    category: unicodeCategory(char),
    name: unicodeName(char),
  }
}

/**
 * Parse a code point written in any of the usual ways:
 * `65`, `0x41`, `U+0041`, `&#x41;` or `&#65;`.
 */
export function parseCodePoint(input: string): number | null {
  const text = input.trim()
  if (text === '') return null

  let body = text
  if (body.startsWith('&#')) body = body.slice(2)
  else if (body.startsWith('#')) body = body.slice(1)
  if (body.endsWith(';')) body = body.slice(0, -1)

  let radix = 10
  if (/^u\+/i.test(body)) {
    body = body.slice(2)
    radix = 16
  } else if (/^0x/i.test(body)) {
    body = body.slice(2)
    radix = 16
  } else if (/^x[0-9a-f]+$/i.test(body)) {
    body = body.slice(1)
    radix = 16
  }

  if (!/^[0-9a-f]+$/i.test(body)) return null
  const value = parseInt(body, radix)
  if (!Number.isFinite(value)) return null
  return value
}

/** Turn a code point back into its character, or null when it is not valid. */
export function characterFromCodePoint(code: number): string | null {
  if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return null
  if (code >= 0xd800 && code <= 0xdfff) return null
  return String.fromCodePoint(code)
}

/* ------------------------------------------------------------- Line wrap */

export interface WrapOptions {
  /** Hard-wrap exactly at this many characters. */
  width: number
  /** Keep the line breaks that are already in the text. */
  preserveNewlines?: boolean
  /** Break on word boundaries when possible (default) instead of mid-word. */
  breakOnWords?: boolean
}

/** Hard-wrap a single paragraph to `width` characters. */
export function wrapParagraph(paragraph: string, width: number, breakOnWords: boolean): string[] {
  const limit = Math.max(1, Math.trunc(width))

  if (!breakOnWords) {
    const lines: string[] = []
    for (let i = 0; i < paragraph.length; i += limit) {
      lines.push(paragraph.slice(i, i + limit))
    }
    return lines
  }

  const lines: string[] = []
  let line = ''
  for (const word of paragraph.split(/\s+/).filter(Boolean)) {
    if (line === '') {
      line = word
    } else if (line.length + 1 + word.length <= limit) {
      line += ' ' + word
    } else {
      lines.push(line)
      line = word
    }
    while (line.length > limit) {
      lines.push(line.slice(0, limit))
      line = line.slice(limit)
    }
  }
  if (line !== '') lines.push(line)
  return lines
}

/**
 * Wrap text to a fixed column width.
 *
 * With `preserveNewlines` the existing line breaks are kept and each
 * paragraph is wrapped on its own. Without it every line break is turned
 * into a space and the whole text is re-flowed.
 */
export function wrapText(text: string, options: WrapOptions): string {
  const { width, preserveNewlines = true, breakOnWords = true } = options
  const limit = Math.max(1, Math.trunc(width))

  const paragraphs = preserveNewlines
    ? text.split(/\r\n|\r|\n/)
    : [text.replace(/\r\n|\r|\n/g, ' ')]

  return paragraphs
    .map((paragraph) => wrapParagraph(paragraph, limit, breakOnWords).join('\n'))
    .join('\n')
}

/* --------------------------------------------------------------- Anagrams */

/** The letter "signature" of a word — sorted, lower-cased, no punctuation. */
export function anagramSignature(word: string): string {
  return word
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .split('')
    .sort()
    .join('')
}

/**
 * Group words that are anagrams of one another.
 *
 * Only groups with at least two members are returned, and words shorter than
 * `minLength` are ignored.
 */
export function findAnagramGroups(words: string[], minLength = 3): string[][] {
  const groups = new Map<string, string[]>()
  for (const word of words) {
    const signature = anagramSignature(word)
    if (signature.length < Math.max(1, minLength)) continue
    const bucket = groups.get(signature)
    if (bucket) bucket.push(word)
    else groups.set(signature, [word])
  }
  return [...groups.values()].filter((group) => group.length > 1)
}

/** Split a blob of text into candidate words. */
export function splitTextIntoWords(text: string): string[] {
  return text.split(/\s+/).filter(Boolean)
}

/** Whether two phrases use exactly the same letters. */
export function areAnagrams(first: string, second: string): boolean {
  const a = anagramSignature(first)
  const b = anagramSignature(second)
  if (a === '' || b === '') return false
  return a === b
}

export interface PhraseComparison {
  areAnagrams: boolean
  /** Letters only in the first phrase. */
  onlyInFirst: string[]
  /** Letters only in the second phrase. */
  onlyInSecond: string[]
  /** The shared letter signature. */
  signature: string
}

/** Compare two phrases letter by letter. */
export function comparePhrases(first: string, second: string): PhraseComparison {
  const clean = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').split('').sort()

  const a = clean(first)
  const b = clean(second)

  const countA = new Map<string, number>()
  for (const char of a) countA.set(char, (countA.get(char) ?? 0) + 1)
  const countB = new Map<string, number>()
  for (const char of b) countB.set(char, (countB.get(char) ?? 0) + 1)

  const onlyInFirst: string[] = []
  const onlyInSecond: string[] = []

  for (const [char, count] of countA) {
    const difference = count - (countB.get(char) ?? 0)
    for (let i = 0; i < difference; i += 1) onlyInFirst.push(char)
  }
  for (const [char, count] of countB) {
    const difference = count - (countA.get(char) ?? 0)
    for (let i = 0; i < difference; i += 1) onlyInSecond.push(char)
  }

  return {
    areAnagrams:
      a.length > 0 &&
      b.length > 0 &&
      onlyInFirst.length === 0 &&
      onlyInSecond.length === 0 &&
      a.length === b.length,
    onlyInFirst,
    onlyInSecond,
    signature: anagramSignature(first),
  }
}

/* ------------------------------------------------------- Letter frequency */

export interface LetterFrequency {
  letter: string
  count: number
  /** Percentage of the letters counted, 0–100. */
  percentage: number
}

/**
 * Count how often each letter A–Z appears in the text, ignoring case.
 *
 * All 26 letters are returned, sorted by count (most common first) and then
 * alphabetically.
 */
export function letterFrequency(text: string): LetterFrequency[] {
  const counts = new Array<number>(26).fill(0)
  let total = 0

  for (const char of text) {
    const upper = char.toUpperCase()
    if (upper.length !== 1) continue
    const code = upper.charCodeAt(0)
    if (code < 65 || code > 90) continue
    counts[code - 65] += 1
    total += 1
  }

  return counts
    .map((count, index) => ({
      letter: String.fromCharCode(65 + index),
      count,
      percentage: total === 0 ? 0 : (count / total) * 100,
    }))
    .sort((a, b) => b.count - a.count || a.letter.localeCompare(b.letter))
}
