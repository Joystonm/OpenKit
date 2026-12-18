/**
 * URL and query-string helpers.
 *
 * Everything here is pure and local — no request is ever made, and nothing
 * the user types is sent anywhere.
 */

/* -------------------------------------------------------------------------- */
/*  Percent decoding                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Percent-decode a value, returning it untouched when the escape sequences
 * are malformed (`decodeURIComponent` throws on those).
 */
export function safePercentDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * Percent-decode a query-string component. In `application/x-www-form-urlencoded`
 * a `+` also means a space.
 */
export function decodeQueryComponent(value: string): string {
  return safePercentDecode(value.replace(/\+/g, ' '))
}

/* -------------------------------------------------------------------------- */
/*  Parsing                                                                    */
/* -------------------------------------------------------------------------- */

/** One `key=value` pair from a query string. */
export interface QueryPair {
  key: string
  value: string
}

/** A named slice of a URL, with the raw and the decoded form side by side. */
export interface UrlSlice {
  label: string
  raw: string
  decoded: string
}

export interface ParsedUrl {
  /** False when the input could not be read as a URL. */
  ok: boolean
  error: string | null
  scheme: string
  username: string
  password: string
  hostname: string
  port: string
  pathname: string
  search: string
  hash: string
  origin: string
  full: string
  slices: UrlSlice[]
  params: QueryPair[]
  warnings: { level: 'info' | 'warn' | 'error'; message: string }[]
}

const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/
const IPV4_RE = /^(\d{1,3}\.){3}\d{1,3}$/

function emptyParsed(error: string): ParsedUrl {
  return {
    ok: false,
    error,
    scheme: '',
    username: '',
    password: '',
    hostname: '',
    port: '',
    pathname: '',
    search: '',
    hash: '',
    origin: '',
    full: '',
    slices: [],
    params: [],
    warnings: [],
  }
}

/**
 * Split a query string into decoded key/value pairs.
 *
 * `&` is the separator. A string that contains `;` but no `&` is treated as
 * the legacy semicolon-separated form.
 */
export function parseQueryString(input: string): QueryPair[] {
  const trimmed = input.trim().replace(/^[?#]/, '')
  if (trimmed === '') return []

  const separator = trimmed.includes('&') ? '&' : trimmed.includes(';') ? ';' : ''
  const chunks = separator === '' ? [trimmed] : trimmed.split(separator)

  const pairs: QueryPair[] = []
  for (const chunk of chunks) {
    if (chunk === '') continue
    const equals = chunk.indexOf('=')
    if (equals === -1) {
      pairs.push({ key: decodeQueryComponent(chunk), value: '' })
    } else {
      pairs.push({
        key: decodeQueryComponent(chunk.slice(0, equals)),
        value: decodeQueryComponent(chunk.slice(equals + 1)),
      })
    }
  }
  return pairs
}

/**
 * Break a URL into its parts and decode each one.
 *
 * A URL without a scheme is read as `https://`, which is flagged in the
 * warnings so the user knows what happened.
 */
export function parseUrl(input: string): ParsedUrl {
  const trimmed = input.trim()
  if (trimmed === '') return emptyParsed('Enter a URL to analyse.')

  const hasScheme = SCHEME_RE.test(trimmed)
  const candidate = hasScheme ? trimmed : `https://${trimmed}`

  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return emptyParsed(
      'That is not a URL the browser can read. Check for stray spaces, a missing host or an invalid port.',
    )
  }

  const warnings: ParsedUrl['warnings'] = []
  if (!hasScheme) {
    warnings.push({
      level: 'info',
      message: 'No scheme was written, so https:// was assumed.',
    })
  }

  const scheme = url.protocol.replace(/:$/, '')
  const pathname = url.pathname
  const search = url.search.replace(/^\?/, '')
  const hash = url.hash.replace(/^#/, '')

  const slices: UrlSlice[] = [
    { label: 'Protocol', raw: scheme, decoded: scheme },
    { label: 'Host', raw: url.hostname, decoded: url.hostname },
    { label: 'Port', raw: url.port, decoded: url.port },
    { label: 'Path', raw: pathname, decoded: safePercentDecode(pathname) },
    { label: 'Query', raw: search, decoded: decodeQueryComponent(search) },
    { label: 'Hash', raw: hash, decoded: safePercentDecode(hash) },
  ]

  if (scheme === 'http') {
    warnings.push({
      level: 'warn',
      message: 'The URL uses plain http:// — traffic is not encrypted.',
    })
  }
  if (url.username !== '') {
    warnings.push({
      level: 'warn',
      message: 'The URL contains a username — it is sent to the server on every request.',
    })
  }
  if (url.password !== '') {
    warnings.push({
      level: 'error',
      message: 'The URL contains a password. Anyone with the link can read it.',
    })
  }
  if (url.port !== '' && Number(url.port) === defaultPortFor(scheme)) {
    warnings.push({
      level: 'info',
      message: `Port ${url.port} is the default for ${scheme}:// and can be left out.`,
    })
  }
  if (url.hostname !== '' && /[A-Z]/.test(url.hostname)) {
    warnings.push({
      level: 'info',
      message: 'Host names are case-insensitive — the lower-case form is the canonical one.',
    })
  }
  if (url.hostname !== '' && IPV4_RE.test(url.hostname)) {
    warnings.push({
      level: 'info',
      message: 'The host is an IPv4 address rather than a domain name.',
    })
  }
  if (hash !== '') {
    warnings.push({
      level: 'info',
      message: 'The hash is never sent to the server — it only acts inside the page.',
    })
  }
  if (search !== '' && !search.includes('=')) {
    warnings.push({
      level: 'info',
      message: 'The query string has no "=" — it is probably a bare flag rather than a key/value pair.',
    })
  }
  if (trimmed.length > 2000) {
    warnings.push({
      level: 'warn',
      message: 'The URL is over 2,000 characters; some browsers and servers truncate it.',
    })
  }

  return {
    ok: true,
    error: null,
    scheme,
    username: url.username,
    password: url.password,
    hostname: url.hostname,
    port: url.port,
    pathname,
    search,
    hash,
    origin: url.origin,
    full: url.toString(),
    slices,
    params: parseQueryString(search),
    warnings,
  }
}

/** The default port for a scheme, or `''` when it has no well-known one. */
export function defaultPortFor(scheme: string): number {
  switch (scheme.toLowerCase()) {
    case 'http':
      return 80
    case 'https':
      return 443
    case 'ftp':
      return 21
    case 'ws':
      return 80
    case 'wss':
      return 443
    default:
      return -1
  }
}

/* -------------------------------------------------------------------------- */
/*  Building                                                                   */
/* -------------------------------------------------------------------------- */

/** The labelled pieces a URL is assembled from. */
export interface UrlPartsInput {
  scheme: string
  hostname: string
  port: string
  pathname: string
  search: string
  hash: string
  username: string
  password: string
}

export interface BuildIssue {
  level: 'error' | 'warning' | 'info'
  message: string
}

export interface BuiltUrl {
  url: string
  issues: BuildIssue[]
  ok: boolean
}

/** The schemes a URL builder can produce. */
export const SUPPORTED_SCHEMES = ['http', 'https', 'ftp', 'ws', 'wss'] as const

const LABEL_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/

/**
 * Assemble a URL from its labelled parts and report everything that looks
 * wrong with the result.
 */
export function buildUrl(parts: UrlPartsInput): BuiltUrl {
  const issues: BuildIssue[] = []
  const scheme = parts.scheme.trim().toLowerCase().replace(/:$/, '')

  if (scheme === '') {
    issues.push({ level: 'error', message: 'Choose a scheme.' })
  } else if (!(SUPPORTED_SCHEMES as readonly string[]).includes(scheme)) {
    issues.push({
      level: 'error',
      message: `Unsupported scheme "${scheme}". Use one of ${SUPPORTED_SCHEMES.join(', ')}.`,
    })
  }

  const hostname = parts.hostname.trim()
  if (hostname === '') {
    issues.push({ level: 'error', message: 'A host name is required.' })
  } else {
    if (/\s/.test(hostname)) {
      issues.push({ level: 'error', message: 'The host name cannot contain spaces.' })
    }
    if (hostname.includes('/') || hostname.includes('?') || hostname.includes('#')) {
      issues.push({
        level: 'error',
        message: 'The host name cannot contain "/", "?" or "#" — those belong in the path.',
      })
    }
    if (hostname.includes(':') && !hostname.startsWith('[')) {
      issues.push({
        level: 'error',
        message: 'The host name cannot contain a colon — put the port in the port field.',
      })
    }
    if (hostname.includes('_')) {
      issues.push({
        level: 'warning',
        message: 'Underscores are not allowed in host names; they are only legal in DNS records.',
      })
    }
    if (hostname.startsWith('.') || hostname.includes('..')) {
      issues.push({ level: 'error', message: 'The host name has an empty label.' })
    }
    const labels = hostname.split('.')
    for (const label of labels) {
      if (label.length > 63) {
        issues.push({
          level: 'error',
          message: `The label "${label.slice(0, 12)}…" is longer than 63 characters.`,
        })
      } else if (!LABEL_RE.test(label)) {
        issues.push({
          level: 'error',
          message: `The label "${label}" is not a valid host name label.`,
        })
      }
    }
  }

  const port = parts.port.trim()
  if (port !== '') {
    if (!/^\d+$/.test(port)) {
      issues.push({ level: 'error', message: 'The port must be a number.' })
    } else if (Number(port) < 1 || Number(port) > 65535) {
      issues.push({ level: 'error', message: 'The port must be between 1 and 65535.' })
    }
  }

  let pathname = parts.pathname.trim()
  if (pathname !== '' && !pathname.startsWith('/')) {
    pathname = `/${pathname}`
    issues.push({ level: 'info', message: 'A leading slash was added to the path.' })
  }
  if (pathname.includes('?')) {
    issues.push({
      level: 'warning',
      message: 'The path contains a "?" — the query string belongs in the query field.',
    })
  }
  if (pathname.includes('#')) {
    issues.push({
      level: 'warning',
      message: 'The path contains a "#" — the hash belongs in the hash field.',
    })
  }

  let search = parts.search.trim().replace(/^\?/, '')
  if (search.includes('#')) {
    issues.push({
      level: 'warning',
      message: 'The query string contains a "#" — the hash belongs in the hash field.',
    })
    search = search.split('#')[0]
  }

  const hash = parts.hash.trim().replace(/^#/, '')

  const credentials =
    parts.username.trim() !== ''
      ? `${parts.username.trim()}${parts.password.trim() !== '' ? `:${parts.password.trim()}` : ''}@`
      : ''

  const portPart = port !== '' ? `:${port}` : ''
  const queryPart = search !== '' ? `?${search}` : ''
  const hashPart = hash !== '' ? `#${hash}` : ''

  const url = `${scheme}://${credentials}${hostname}${portPart}${pathname}${queryPart}${hashPart}`
  const hasError = issues.some((issue) => issue.level === 'error')

  return { url: hasError ? '' : url, issues, ok: !hasError }
}

/* -------------------------------------------------------------------------- */
/*  Query string encoding                                                      */
/* -------------------------------------------------------------------------- */

export interface EncodeOptions {
  /** Percent-encode keys and values. */
  encode: boolean
  /** Sort the pairs by key. */
  sort: boolean
  /** The character placed between pairs. */
  separator: '&' | ';'
}

/**
 * Turn key/value pairs back into a query string.
 *
 * Pairs with an empty key *and* an empty value are dropped — they carry no
 * information and only add noise.
 */
export function encodeQueryPairs(pairs: QueryPair[], options: EncodeOptions): string {
  const usable = pairs.filter((pair) => pair.key !== '' || pair.value !== '')
  const ordered = options.sort
    ? [...usable].sort((a, b) =>
        a.key === b.key ? a.value.localeCompare(b.value) : a.key.localeCompare(b.key),
      )
    : usable

  return ordered
    .map((pair) => {
      const key = options.encode ? encodeURIComponent(pair.key) : pair.key
      const value = options.encode ? encodeURIComponent(pair.value) : pair.value
      return `${key}=${value}`
    })
    .join(options.separator)
}
