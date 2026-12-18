/**
 * Encoding helpers: HTML entities, string escaping, Base64, URL encoding and
 * a small cURL command parser.
 */

/* -------------------------------------------------------- HTML entities --- */

/** The named HTML entities that can be encoded and decoded. */
export const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  copy: '\u00a9',
  reg: '\u00ae',
  trade: '\u2122',
  hellip: '\u2026',
  mdash: '\u2014',
  ndash: '\u2013',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  laquo: '\u00ab',
  raquo: '\u00bb',
  times: '\u00d7',
  divide: '\u00f7',
  deg: '\u00b0',
  plusmn: '\u00b1',
  frac12: '\u00bd',
  frac14: '\u00bc',
  frac34: '\u00be',
  sup2: '\u00b2',
  sup3: '\u00b3',
  micro: '\u00b5',
  para: '\u00b6',
  sect: '\u00a7',
  middot: '\u00b7',
  bull: '\u2022',
  dagger: '\u2020',
  Dagger: '\u2021',
  permil: '\u2030',
  prime: '\u2032',
  Prime: '\u2033',
  euro: '\u20ac',
  pound: '\u00a3',
  yen: '\u00a5',
  cent: '\u00a2',
  curren: '\u00a4',
  larr: '\u2190',
  uarr: '\u2191',
  rarr: '\u2192',
  darr: '\u2193',
  harr: '\u2194',
  crarr: '\u21b5',
  spades: '\u2660',
  clubs: '\u2663',
  hearts: '\u2665',
  diams: '\u2666',
  alpha: '\u03b1',
  beta: '\u03b2',
  gamma: '\u03b3',
  delta: '\u03b4',
  pi: '\u03c0',
  sigma: '\u03c3',
  omega: '\u03c9',
  Omega: '\u03a9',
  infin: '\u221e',
  ne: '\u2260',
  le: '\u2264',
  ge: '\u2265',
  asymp: '\u2248',
  radic: '\u221a',
  sum: '\u2211',
  prod: '\u220f',
  int: '\u222b',
  part: '\u2202',
  empty: '\u2205',
  isin: '\u2208',
  notin: '\u2209',
  cap: '\u2229',
  cup: '\u222a',
  sube: '\u2286',
  supe: '\u2287',
  oplus: '\u2295',
  otimes: '\u2297',
  perp: '\u22a5',
  sdot: '\u22c5',
  lceil: '\u2308',
  rceil: '\u2309',
  lfloor: '\u230a',
  rfloor: '\u230b',
  lang: '\u2329',
  rang: '\u232a',
  loz: '\u25ca',
  spadesuit: '\u2660',
  nabla: '\u2207',
  weierp: '\u2118',
  image: '\u2111',
  real: '\u211c',
  alefsym: '\u2135',
  fnof: '\u0192',
  circ: '\u02c6',
  tilde: '\u02dc',
  eth: '\u00f0',
  THORN: '\u00de',
  thorn: '\u00fe',
  szlig: '\u00df',
  agrave: '\u00e0',
  aacute: '\u00e1',
  acirc: '\u00e2',
  atilde: '\u00e3',
  auml: '\u00e4',
  aring: '\u00e5',
  aelig: '\u00e6',
  ccedil: '\u00e7',
  egrave: '\u00e8',
  eacute: '\u00e9',
  ecirc: '\u00ea',
  euml: '\u00eb',
  igrave: '\u00ec',
  iacute: '\u00ed',
  icirc: '\u00ee',
  iuml: '\u00ef',
  ntilde: '\u00f1',
  ograve: '\u00f2',
  oacute: '\u00f3',
  ocirc: '\u04f4',
  ouml: '\u00f6',
  oslash: '\u00f8',
  ugrave: '\u00f9',
  uacute: '\u00fa',
  ucirc: '\u00fb',
  uuml: '\u00fc',
  yacute: '\u00fd',
  yuml: '\u00ff',
  eacute2: '\u00e9',
}

/** Characters that are encoded by name rather than by number. */
const NAMED_ENCODINGS: Array<[RegExp, string]> = [
  [/&/g, '&amp;'],
  [/</g, '&lt;'],
  [/>/g, '&gt;'],
  [/"/g, '&quot;'],
  [/'/g, '&#39;'],
]

/**
 * Encode text for HTML. Characters outside ASCII always become numeric
 * references so that the result is safe in any document.
 *
 * When `useNamed` is false every special character becomes a numeric reference
 * instead of a named one, which is useful when a downstream parser rejects
 * named entities.
 */
export function encodeHtmlEntities(text: string, useNamed = true): string {
  if (!useNamed) {
    return text
      .replace(/&/g, '&#38;')
      .replace(/</g, '&#60;')
      .replace(/>/g, '&#62;')
      .replace(/"/g, '&#34;')
      .replace(/'/g, '&#39;')
      .replace(/[^\x20-\x7e]/g, (ch) => {
        const code = ch.codePointAt(0) ?? 0
        return `&#${code};`
      })
  }

  let out = text
  for (const [pattern, replacement] of NAMED_ENCODINGS) {
    out = out.replace(pattern, replacement)
  }

  return out.replace(/[^\x20-\x7e]/g, (ch) => {
    const code = ch.codePointAt(0) ?? 0
    return `&#${code};`
  })
}

/** Decode named and numeric HTML entities. */
export function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, entity: string) => {
    if (entity.startsWith('#')) {
      const isHex = entity[1] === 'x' || entity[1] === 'X'
      const digits = isHex ? entity.slice(2) : entity.slice(1)
      const code = Number.parseInt(digits, isHex ? 16 : 10)
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return match
      try {
        return String.fromCodePoint(code)
      } catch {
        return match
      }
    }
    const named = NAMED_ENTITIES[entity]
    return named !== undefined ? named : match
  })
}

/* ------------------------------------------------------ string escaping --- */

export type EscapeFormat = 'json' | 'javascript' | 'shell-single' | 'shell-double' | 'sql' | 'xml'

export const ESCAPE_FORMATS: Array<{ id: EscapeFormat; label: string; description: string }> = [
  { id: 'json', label: 'JSON', description: 'Escapes a string for use inside a JSON document.' },
  { id: 'javascript', label: 'JavaScript', description: 'Escapes a string for a JavaScript literal.' },
  { id: 'shell-single', label: 'Shell (single quotes)', description: 'Wraps a value in single quotes for sh/bash.' },
  { id: 'shell-double', label: 'Shell (double quotes)', description: 'Escapes a value for use inside double quotes in sh/bash.' },
  { id: 'sql', label: 'SQL', description: 'Doubles single quotes for a SQL string literal.' },
  { id: 'xml', label: 'XML', description: 'Escapes a value for XML text or an attribute.' },
]

/** Escape text according to the chosen target format. */
export function escapeText(text: string, format: EscapeFormat): string {
  switch (format) {
    case 'json':
      return JSON.stringify(text).slice(1, -1)
    case 'javascript':
      return JSON.stringify(text).slice(1, -1)
    case 'shell-single':
      return `'${text.replace(/'/g, `'\\''`)}'`
    case 'shell-double':
      return text
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"')
        .replace(/\$/g, '\\$')
        .replace(/`/g, '\\`')
    case 'sql':
      return text.replace(/'/g, "''")
    case 'xml':
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;')
  }
}

/** Undo {@link escapeText}. */
export function unescapeText(text: string, format: EscapeFormat): string {
  switch (format) {
    case 'json':
    case 'javascript':
      try {
        return JSON.parse(`"${text}"`) as string
      } catch {
        return text
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '\r')
          .replace(/\\t/g, '\t')
          .replace(/\\"/g, '"')
          .replace(/\\'/g, "'")
          .replace(/\\\\/g, '\\')
      }
    case 'shell-single':
      return text.replace(/^'/, '').replace(/'$/, '').replace(/'\\''/g, "'")
    case 'shell-double':
      return text.replace(/\\(["$`\\])/g, '$1')
    case 'sql':
      return text.replace(/''/g, "'")
    case 'xml':
      return decodeHtmlEntities(text)
  }
}

/* ---------------------------------------------------------------- Base64 --- */

const encoder = new TextEncoder()
const decoder = new TextDecoder()

/** Encode a string as UTF-8 safe Base64. */
export function encodeBase64(text: string, urlSafe = false): string {
  const bytes = encoder.encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  const base64 = btoa(binary)
  return urlSafe ? base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : base64
}

/** Decode a Base64 string. Throws a helpful error for invalid input. */
export function decodeBase64(input: string): string {
  let cleaned = input.replace(/\s+/g, '')
  if (cleaned === '') return ''

  cleaned = cleaned.replace(/-/g, '+').replace(/_/g, '/')
  const padding = cleaned.length % 4
  if (padding === 1) {
    throw new Error('This is not valid Base64: the length is not a multiple of four.')
  }
  if (padding > 0) cleaned += '='.repeat(4 - padding)

  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    throw new Error('This is not valid Base64: it contains characters outside the Base64 alphabet.')
  }

  try {
    const binary = atob(cleaned)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return decoder.decode(bytes)
  } catch {
    throw new Error('This is not valid Base64 and could not be decoded.')
  }
}

/* ------------------------------------------------------------------- URL --- */

/**
 * Encode a URL component. `encodeURIComponent` escapes everything that is
 * not unreserved; `encodeURI` keeps path and query structure intact.
 */
export function encodeUrl(text: string, mode: 'component' | 'uri' = 'component'): string {
  return mode === 'uri' ? encodeURI(text) : encodeURIComponent(text)
}

/** Decode a URL component, optionally treating `+` as a space. */
export function decodeUrl(text: string, plusIsSpace = false): string {
  const input = plusIsSpace ? text.replace(/\+/g, ' ') : text
  try {
    return decodeURIComponent(input)
  } catch {
    throw new Error(
      'This is not a valid percent-encoded string. Check for a stray "%" or an incomplete escape such as "%2".',
    )
  }
}

/** The parsed parts of a URL. */
export interface ParsedUrl {
  href: string
  protocol: string
  host: string
  hostname: string
  port: string
  pathname: string
  search: string
  hash: string
  origin: string
  username: string
  password: string
  query: Array<{ key: string; value: string }>
}

/** Break a URL into its components. Throws when the URL cannot be parsed. */
export function parseUrl(input: string): ParsedUrl {
  const trimmed = input.trim()
  if (trimmed === '') throw new Error('Enter a URL to parse.')

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    // Try again with a base so that "/path" style URLs work.
    try {
      url = new URL(trimmed, 'https://example.com')
    } catch {
      throw new Error(`"${trimmed}" is not a valid URL.`)
    }
  }

  const query: Array<{ key: string; value: string }> = []
  url.searchParams.forEach((value, key) => {
    query.push({ key, value })
  })

  return {
    href: url.href,
    protocol: url.protocol,
    host: url.host,
    hostname: url.hostname,
    port: url.port,
    pathname: url.pathname,
    search: url.search,
    hash: url.hash,
    origin: url.origin,
    username: url.username,
    password: url.password,
    query,
  }
}

/* ----------------------------------------------------------------- cURL --- */

/** The parts of a cURL command that the converter understands. */
export interface ParsedCurl {
  method: string
  url: string
  headers: Array<{ name: string; value: string }>
  data: string | null
  dataIsForm: boolean
  auth: { username: string; password: string } | null
  insecure: boolean
  followRedirects: boolean
  compressed: boolean
  cookie: string | null
  userAgent: string | null
}

/** Split a command line into arguments, honouring quotes and backslashes. */
export function tokenizeCommand(command: string): string[] {
  const tokens: string[] = []
  let current = ''
  let quote: '"' | "'" | null = null
  let escaped = false
  let started = false

  for (const ch of command) {
    if (escaped) {
      current += ch
      escaped = false
      continue
    }
    if (ch === '\\' && quote !== "'") {
      escaped = true
      started = true
      continue
    }
    if (quote) {
      if (ch === quote) {
        quote = null
        continue
      }
      current += ch
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      started = true
      continue
    }
    if (/\s/.test(ch)) {
      if (current !== '' || started) {
        tokens.push(current)
        current = ''
        started = false
      }
      continue
    }
    current += ch
    started = true
  }

  if (current !== '' || started) tokens.push(current)
  return tokens
}

/** Parse a cURL command into its parts. */
export function parseCurl(command: string): ParsedCurl {
  const tokens = tokenizeCommand(command.trim())
  if (tokens.length === 0 || tokens[0] !== 'curl') {
    throw new Error('The command must start with "curl".')
  }

  const result: ParsedCurl = {
    method: 'GET',
    url: '',
    headers: [],
    data: null,
    dataIsForm: false,
    auth: null,
    insecure: false,
    followRedirects: false,
    compressed: false,
    cookie: null,
    userAgent: null,
  }

  let methodSet = false
  let hasData = false

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i]
    const next = () => {
      const value = tokens[i + 1]
      i++
      return value
    }

    switch (token) {
      case '-X':
      case '--request':
        result.method = (next() ?? 'GET').toUpperCase()
        methodSet = true
        break
      case '-H':
      case '--header': {
        const value = next() ?? ''
        const separator = value.indexOf(':')
        if (separator === -1) {
          throw new Error(`Invalid header "${value}". Use "Name: value".`)
        }
        result.headers.push({
          name: value.slice(0, separator).trim(),
          value: value.slice(separator + 1).trim(),
        })
        break
      }
      case '-d':
      case '--data':
      case '--data-raw':
      case '--data-ascii':
      case '--data-binary':
        result.data = next() ?? ''
        hasData = true
        break
      case '--data-urlencode':
        result.data = next() ?? ''
        hasData = true
        break
      case '-F':
      case '--form':
        result.data = next() ?? ''
        result.dataIsForm = true
        hasData = true
        break
      case '-u':
      case '--user': {
        const value = next() ?? ''
        const separator = value.indexOf(':')
        result.auth =
          separator === -1
            ? { username: value, password: '' }
            : { username: value.slice(0, separator), password: value.slice(separator + 1) }
        break
      }
      case '-b':
      case '--cookie':
        result.cookie = next() ?? null
        break
      case '-A':
      case '--user-agent':
        result.userAgent = next() ?? null
        break
      case '-k':
      case '--insecure':
        result.insecure = true
        break
      case '-L':
      case '--location':
        result.followRedirects = true
        break
      case '--compressed':
        result.compressed = true
        break
      case '-G':
      case '--get':
        // Query parameters go in the URL, not the body.
        break
      case '-s':
      case '--silent':
      case '-v':
      case '--verbose':
      case '-i':
      case '--include':
      case '-I':
      case '--head':
      case '--location-trusted':
        break
      case '--url':
        result.url = next() ?? ''
        break
      default:
        if (token.startsWith('-')) {
          // Unknown flags are ignored; a bare argument is the URL.
          if (!token.startsWith('--') && token.length === 2) continue
          continue
        }
        if (result.url === '') {
          result.url = token
        }
        break
    }
  }

  if (result.url === '') {
    throw new Error('No URL found in the cURL command.')
  }

  if (hasData && !methodSet) {
    result.method = 'POST'
  }

  return result
}

/** Convert a parsed cURL command into JavaScript using fetch. */
export function curlToJavaScript(curl: ParsedCurl): string {
  const lines: string[] = []
  lines.push(`const response = await fetch(${JSON.stringify(curl.url)}, {`)
  lines.push(`  method: ${JSON.stringify(curl.method)},`)

  const headerEntries = [...curl.headers]
  if (curl.userAgent) headerEntries.push({ name: 'User-Agent', value: curl.userAgent })
  if (curl.cookie) headerEntries.push({ name: 'Cookie', value: curl.cookie })
  if (curl.auth) headerEntries.push({ name: 'Authorization', value: `Basic ${curl.auth.username}:${curl.auth.password}` })

  if (headerEntries.length > 0) {
    lines.push('  headers: {')
    for (const header of headerEntries) {
      lines.push(`    ${JSON.stringify(header.name)}: ${JSON.stringify(header.value)},`)
    }
    lines.push('  },')
  }

  if (curl.data !== null) {
    if (curl.dataIsForm) {
      lines.push('  body: new URLSearchParams(')
      lines.push(`    ${JSON.stringify(curl.data)}`)
      lines.push('  ),')
    } else {
      lines.push(`  body: ${JSON.stringify(curl.data)},`)
    }
  }

  if (curl.followRedirects) {
    lines.push('  redirect: "follow",')
  }
  if (curl.compressed) {
    lines.push('  // curl sent --compressed, so ask for a compressed response')
  }

  lines.push('})')
  lines.push('')
  lines.push('const data = await response.json()')
  lines.push('console.log(data)')
  return lines.join('\n')
}

/** Convert a parsed cURL command into Python using requests. */
export function curlToPython(curl: ParsedCurl): string {
  const lines: string[] = []
  lines.push('import requests')
  lines.push('')

  const args: string[] = []
  args.push(`${JSON.stringify(curl.url)}`)

  if (curl.method !== 'GET') args.push(`method=${JSON.stringify(curl.method)}`)
  if (curl.auth) args.push(`auth=(${JSON.stringify(curl.auth.username)}, ${JSON.stringify(curl.auth.password)})`)

  const headerEntries = [...curl.headers]
  if (curl.userAgent) headerEntries.push({ name: 'User-Agent', value: curl.userAgent })
  if (curl.cookie) headerEntries.push({ name: 'Cookie', value: curl.cookie })

  if (headerEntries.length > 0) {
    const headerText = headerEntries
      .map((header) => `    ${JSON.stringify(header.name)}: ${JSON.stringify(header.value)},`)
      .join('\n')
    lines.push('headers = {')
    lines.push(headerText)
    lines.push('}')
    args.push('headers=headers')
  }

  if (curl.data !== null) {
    if (curl.dataIsForm) {
      lines.push('data = {')
      lines.push(`    # form fields from: ${curl.data}`)
      lines.push('}')
      args.push('data=data')
    } else {
      lines.push(`data = ${JSON.stringify(curl.data)}`)
      args.push('data=data')
    }
  }

  lines.push('')
  lines.push(`response = requests.${curl.method.toLowerCase()}(${args.join(', ')})`)
  lines.push('print(response.json())')
  return lines.join('\n')
}

/** Convert a parsed cURL command into PHP using cURL. */
export function curlToPhp(curl: ParsedCurl): string {
  const lines: string[] = []
  lines.push('<?php')
  lines.push('')
  lines.push('$curl = curl_init();')
  lines.push('')
  lines.push(`curl_setopt_array($curl, [`)
  lines.push(`    CURLOPT_URL => ${JSON.stringify(curl.url)},`)
  lines.push(`    CURLOPT_RETURNTRANSFER => true,`)
  lines.push(`    CURLOPT_FOLLOWLOCATION => ${curl.followRedirects ? 'true' : 'false'},`)
  lines.push(`    CURLOPT_HTTPHEADER => [`)

  const headerEntries = [...curl.headers]
  if (curl.userAgent) headerEntries.push({ name: 'User-Agent', value: curl.userAgent })
  if (curl.cookie) headerEntries.push({ name: 'Cookie', value: curl.cookie })
  for (const header of headerEntries) {
    lines.push(`        ${JSON.stringify(`${header.name}: ${header.value}`)},`)
  }

  lines.push('    ],')
  if (curl.data !== null) {
    lines.push(`    CURLOPT_POSTFIELDS => ${JSON.stringify(curl.data)},`)
  }
  lines.push(`    CURLOPT_SSL_VERIFYPEER => ${curl.insecure ? 'false' : 'true'},`)
  lines.push(']);')
  lines.push('')
  lines.push('$response = curl_exec($curl);')
  lines.push('$error = curl_error($curl);')
  lines.push('curl_close($curl);')
  lines.push('')
  lines.push('if ($error) {')
  lines.push("    echo 'cURL Error: ' . $error;")
  lines.push('} else {')
  lines.push('    echo $response;')
  lines.push('}')
  return lines.join('\n')
}
