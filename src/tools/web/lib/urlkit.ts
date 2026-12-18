/**
 * Local helpers for URL, query-string and JSON conversion work.
 *
 * Everything here is pure string and `URL` handling — no requests are made.
 */

export interface QueryPair {
  key: string
  value: string
}

export interface UrlParts {
  valid: boolean
  error: string | null
  scheme: string
  username: string
  password: string
  host: string
  hostname: string
  port: string
  isDefaultPort: boolean
  path: string
  pathSegments: string[]
  query: string
  params: QueryPair[]
  fragment: string
  origin: string
  length: number
  /** True when the URL had no scheme and `https://` was assumed. */
  assumedScheme: boolean
  hostIssues: string[]
}

/** Decode a percent-encoded component, treating `+` as a space. */
export function decodeComponent(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '))
  } catch {
    return value
  }
}

/** Split a query string into decoded key/value pairs. */
export function parseQuery(query: string): QueryPair[] {
  const trimmed = query.replace(/^[?]/, '')
  if (trimmed === '') return []
  return trimmed.split('&').map((chunk) => {
    const index = chunk.indexOf('=')
    const rawKey = index < 0 ? chunk : chunk.slice(0, index)
    const rawValue = index < 0 ? '' : chunk.slice(index + 1)
    return { key: decodeComponent(rawKey), value: decodeComponent(rawValue) }
  })
}

/** Build a query string from pairs. */
export function buildQuery(
  pairs: { key: string; value: string }[],
  options: { encode?: boolean; sort?: boolean } = {},
): string {
  const { encode = true, sort = false } = options
  const entries = pairs.map((pair) => {
    const key = encode ? encodeURIComponent(pair.key) : pair.key
    const value = encode ? encodeURIComponent(pair.value) : pair.value
    return `${key}=${value}`
  })

  const ordered = sort ? [...entries].sort((a, b) => a.localeCompare(b)) : entries
  return ordered.join('&')
}

/** Analyse a URL string into its parts. */
export function analyzeUrl(input: string): UrlParts {
  const trimmed = input.trim()
  const base: UrlParts = {
    valid: false,
    error: null,
    scheme: '',
    username: '',
    password: '',
    host: '',
    hostname: '',
    port: '',
    isDefaultPort: false,
    path: '',
    pathSegments: [],
    query: '',
    params: [],
    fragment: '',
    origin: '',
    length: trimmed.length,
    assumedScheme: false,
    hostIssues: [],
  }

  if (trimmed === '') {
    return { ...base, error: 'Enter a URL to analyse.' }
  }

  let candidate = trimmed
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    candidate = `https://${candidate}`
  }

  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return { ...base, error: 'That is not a valid URL.' }
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ...base, error: `Only http:// and https:// URLs can be analysed (got "${url.protocol}").` }
  }

  const pathSegments = url.pathname
    .split('/')
    .filter((segment) => segment !== '')
    .map((segment) => decodeComponent(segment))

  return {
    valid: true,
    error: null,
    scheme: url.protocol.replace(':', ''),
    username: url.username,
    password: url.password,
    host: url.host,
    hostname: url.hostname,
    port: url.port,
    isDefaultPort: url.port === '' || (url.protocol === 'https:' && url.port === '443'),
    path: url.pathname,
    pathSegments,
    query: url.search.replace(/^\?/, ''),
    params: parseQuery(url.search),
    fragment: url.hash.replace(/^#/, ''),
    origin: url.origin,
    length: trimmed.length,
    assumedScheme: trimmed !== candidate,
    hostIssues: validateHostname(url.hostname),
  }
}

/** Check a hostname against the usual DNS rules. */
export function validateHostname(hostname: string): string[] {
  const issues: string[] = []
  const host = hostname.trim()
  if (host === '') {
    issues.push('The URL has no host.')
    return issues
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const octets = host.split('.').map((part) => Number.parseInt(part, 10))
    if (octets.every((octet) => octet >= 0 && octet <= 255)) {
      issues.push('The host is an IP address rather than a domain name.')
      return issues
    }
  }

  if (host.length > 253) issues.push('The hostname is longer than 253 characters.')

  const labels = host.split('.')
  for (const label of labels) {
    if (label.length === 0) {
      issues.push('The hostname contains an empty label (a double dot).')
    } else if (label.length > 63) {
      issues.push(`The label "${label}" is longer than 63 characters.`)
    } else if (!/^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label)) {
      issues.push(`The label "${label}" contains characters that are not allowed in a hostname.`)
    }
  }

  if (labels.length === 1) issues.push('The hostname has no dot — it is an intranet-style name.')

  const tld = labels[labels.length - 1] ?? ''
  if (tld !== '' && /^\d+$/.test(tld)) {
    issues.push('The top-level domain is all digits, which is not valid.')
  }

  return issues
}

/* -------------------------------------------------------------------------- */
/*  Encoding                                                                  */
/* -------------------------------------------------------------------------- */

export type EncodeMode = 'encode' | 'decode'
export type EncodeScope = 'full' | 'component' | 'query'

export interface TransformResult {
  output: string
  error: string | null
  /** How many characters the result differs from the input by. */
  delta: number
  /** The number of percent-encoded triplets in the result. */
  triplets: number
}

/** Apply an encode or decode pass over a string. */
export function transformUrl(
  input: string,
  mode: EncodeMode,
  scope: EncodeScope,
): TransformResult {
  const finish = (output: string): TransformResult => ({
    output,
    error: null,
    delta: output.length - input.length,
    triplets: (output.match(/%[0-9A-Fa-f]{2}/g) ?? []).length,
  })

  if (input === '') return finish('')

  try {
    switch (scope) {
      case 'full':
        return finish(mode === 'encode' ? encodeURI(input) : decodeURI(input))
      case 'component':
        return finish(mode === 'encode' ? encodeURIComponent(input) : decodeURIComponent(input))
      default: {
        const parts = input.replace(/^\?/, '').split('&')
        const output = parts
          .map((part) => {
            const index = part.indexOf('=')
            const key = index < 0 ? part : part.slice(0, index)
            const value = index < 0 ? '' : part.slice(index + 1)
            const nextKey = mode === 'encode' ? encodeURIComponent(key) : decodeURIComponent(key)
            const nextValue = mode === 'encode' ? encodeURIComponent(value) : decodeURIComponent(value)
            return `${nextKey}=${nextValue}`
          })
          .join('&')
        return finish(output)
      }
    }
  } catch {
    return {
      output: '',
      error:
        mode === 'decode'
          ? 'That text contains an invalid percent-encoding (for example a lone "%" or "%ZZ").'
          : 'That text could not be encoded.',
      delta: 0,
      triplets: 0,
    }
  }
}

/** The characters that survive encoding untouched, for the tool's summary panel. */
export function reservedCharacters(text: string): string[] {
  const reserved = new Set('!#$&()*+,-./:;=?@[]_~')
  return [...new Set(text.split(''))].filter((character) => reserved.has(character))
}

/* -------------------------------------------------------------------------- */
/*  Query <-> JSON                                                            */
/* -------------------------------------------------------------------------- */

export interface JsonOptions {
  /** How many levels of nesting are expanded. */
  depth: number
  /** Turn "12" into 12 and "true" into true. */
  coerceTypes: boolean
  /** Use `key[]` array syntax instead of a repeated key. */
  bracketArrays: boolean
}

/** The path a key describes, and whether it collects into an array. */
interface KeyPath {
  segments: string[]
  isArray: boolean
}

/** Split a key into path segments, understanding dots and brackets. */
function parseKeyPath(key: string): KeyPath {
  const trimmed = key.trim()
  const isArray = trimmed.endsWith('[]')
  const withoutArray = isArray ? trimmed.slice(0, -2) : trimmed

  const segments: string[] = []
  const pattern = /([^.[\]]+)|\[([^\]]*)\]/g
  let match = pattern.exec(withoutArray)
  while (match) {
    const name = (match[1] ?? match[2] ?? '').trim()
    if (name !== '') segments.push(name)
    match = pattern.exec(withoutArray)
  }

  if (segments.length === 0 && withoutArray !== '') segments.push(withoutArray)
  return { segments, isArray }
}

/**
 * Turn a query string into a nested object.
 *
 * Supports `a.b=1`, `a[b]=1` and `a[]=1` style keys, plus repeated keys.
 * The depth limit controls how far keys are expanded: anything deeper than
 * `depth` is folded into a single dotted key.
 */
export function queryToJson(query: string, options: JsonOptions): Record<string, unknown> {
  const pairs = parseQuery(query)
  const root: Record<string, unknown> = {}
  const depth = Math.max(1, options.depth)

  for (const pair of pairs) {
    const { segments, isArray } = parseKeyPath(pair.key)
    if (segments.length === 0) continue

    const value = coerce(pair.value, options.coerceTypes)

    // Work out how far to nest and what the leaf key becomes.
    let nested = segments.length - 1
    let leaf = segments[segments.length - 1] ?? ''

    if (segments.length > depth) {
      nested = depth - 1
      leaf = segments.slice(depth - 1).join('.')
    }

    const path = segments.slice(0, nested)

    if (isArray) {
      // The value is appended to an array held at the end of the key path.
      const parentPath =
        segments.length > depth ? segments.slice(0, depth - 1) : segments.slice(0, -1)
      const name =
        segments.length > depth
          ? segments.slice(depth - 1).join('.')
          : (segments[segments.length - 1] ?? '')
      const parent = ensurePath(root, parentPath)
      const existing = parent[name]
      if (Array.isArray(existing)) {
        existing.push(value)
      } else {
        parent[name] = [value]
      }
      continue
    }

    const container = ensurePath(root, path)
    const existing = container[leaf]
    if (existing === undefined) {
      container[leaf] = value
    } else if (Array.isArray(existing)) {
      existing.push(value)
    } else {
      container[leaf] = [existing, value]
    }
  }

  return root
}

function coerce(value: string, coerceTypes: boolean): unknown {
  if (!coerceTypes) return value
  if (value === 'true') return true
  if (value === 'false') return false
  if (value === 'null') return null
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value)
  return value
}

/** Create the intermediate objects for a path. */
function ensurePath(root: Record<string, unknown>, path: string[]): Record<string, unknown> {
  let current = root
  for (const segment of path) {
    const existing = current[segment]
    if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
      current = existing as Record<string, unknown>
    } else {
      const created: Record<string, unknown> = {}
      current[segment] = created
      current = created
    }
  }
  return current
}

/** Flatten a JSON object back into a query string. */
export function jsonToQuery(value: unknown, options: JsonOptions): string {
  const pairs = flattenJson(value, options, '', options.depth)
  return pairs.map((pair) => `${pair.key}=${pair.value}`).join('&')
}

/** Flatten a JSON value into key/value pairs. */
function flattenJson(
  value: unknown,
  options: JsonOptions,
  prefix: string,
  depth: number,
): { key: string; value: string }[] {
  if (value === null || value === undefined) {
    return prefix === '' ? [] : [{ key: prefix, value: '' }]
  }

  if (Array.isArray(value)) {
    const pairs: { key: string; value: string }[] = []
    for (const item of value) {
      if (item !== null && typeof item === 'object') {
        const childPrefix = options.bracketArrays ? `${prefix}[]` : prefix
        pairs.push(...flattenJson(item, options, childPrefix, depth))
      } else {
        const key = options.bracketArrays ? `${prefix}[]` : prefix
        pairs.push({ key, value: stringifyScalar(item) })
      }
    }
    return pairs
  }

  if (typeof value === 'object') {
    const pairs: { key: string; value: string }[] = []
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const path = prefix === '' ? key : `${prefix}.${key}`
      if (child !== null && typeof child === 'object' && depth > 1) {
        const childPairs = flattenJson(child, options, path, depth - 1)
        pairs.push(...childPairs)
      } else if (child !== null && typeof child === 'object') {
        pairs.push({ key: path, value: JSON.stringify(child) })
      } else {
        pairs.push({ key: path, value: stringifyScalar(child) })
      }
    }
    return pairs
  }

  return prefix === '' ? [] : [{ key: prefix, value: stringifyScalar(value) }]
}

function stringifyScalar(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return String(value)
}

/** Human-friendly JSON with two-space indentation. */
export function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2)
}
