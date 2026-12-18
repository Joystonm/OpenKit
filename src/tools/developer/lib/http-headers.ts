/**
 * HTTP header analysis.
 *
 * The tool takes a raw request or response — the first line plus the header
 * block — and explains every header it finds, then points out the
 * combinations that tend to cause trouble in production.
 */

export interface HeaderEntry {
  name: string
  value: string
  /** Lower-cased name, used for lookups. */
  key: string
}

export interface HeaderFinding {
  severity: 'info' | 'warning' | 'error'
  title: string
  detail: string
}

/** A short explanation for the headers developers meet most often. */
const HEADER_NOTES: Record<string, string> = {
  'content-type': 'Declares the media type of the body, e.g. application/json.',
  'content-length': 'The size of the body in bytes. Must match the number of bytes actually sent.',
  'content-encoding': 'The compression applied to the body, e.g. gzip, br, deflate.',
  'transfer-encoding': 'How the body is framed on the wire. Chunked is the streaming form.',
  'accept': 'The media types the client is willing to receive.',
  'accept-encoding': 'The compression algorithms the client supports.',
  'accept-language': 'The languages the client prefers.',
  'authorization': 'Credentials proving the caller may act. Bearer carries a token.',
  'cookie': 'Cookies sent by the client to the server.',
  'set-cookie': 'Cookies the server sets on the client.',
  'cache-control': 'Caching instructions for proxies and browsers.',
  'etag': 'A fingerprint of the response body, used for conditional requests.',
  'last-modified': 'When the resource was last changed.',
  'expires': 'The point after which the response is considered stale.',
  'location': 'Where the client should go next — used with 3xx responses.',
  'user-agent': 'Identifies the client software making the request.',
  referer: 'The page the request came from.',
  'origin': 'The origin that initiated a cross-origin request.',
  'x-forwarded-for': 'The client IP as seen by the first proxy in the chain.',
  'x-forwarded-proto': 'The original protocol, http or https.',
  'x-request-id': 'A correlation id that ties a request to its logs.',
  'x-powered-by': 'Names the framework that produced the response.',
  server: 'The software that handled the request.',
  host: 'The host and port the request was addressed to.',
  connection: 'Whether the connection stays open after this exchange.',
  'content-security-policy': 'Restricts where scripts, styles and other resources may come from.',
  'strict-transport-security': 'Tells browsers to use HTTPS for this host from now on.',
  'x-content-type-options': 'Stops browsers from guessing a different content type.',
  'x-frame-options': 'Controls whether the page may be embedded in a frame.',
  'access-control-allow-origin': 'Which origins may read the response.',
  'access-control-allow-methods': 'Which HTTP methods a cross-origin request may use.',
  'access-control-allow-headers': 'Which request headers a cross-origin request may send.',
  'access-control-max-age': 'How long a preflight result may be cached.',
  'vary': 'Which request headers change the response.',
  'if-none-match': 'The client’s cached entity tag, for a conditional request.',
  'if-modified-since': 'The client’s cached timestamp, for a conditional request.',
  age: 'How long the response sat in a cache before reaching the client.',
  'retry-after': 'How long to wait before retrying.',
  'allow': 'The methods a resource supports.',
  'date': 'The moment the message was generated.',
  'upgrade': 'The protocol the client wants to switch to.',
}

const STATUS_HINTS: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  301: 'Moved Permanently',
  302: 'Found',
  304: 'Not Modified',
  307: 'Temporary Redirect',
  308: 'Permanent Redirect',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  410: 'Gone',
  418: "I'm a teapot",
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
}

export interface ParsedHeaders {
  /** The request or status line, when the source had one. */
  startLine: string | null
  method: string | null
  url: string | null
  httpVersion: string | null
  status: number | null
  statusText: string | null
  headers: HeaderEntry[]
  /** Lines that could not be read as a header. */
  malformed: string[]
}

/** Read a raw HTTP message into its start line and header block. */
export function parseHttpMessage(source: string): ParsedHeaders {
  const lines = source.split(/\r\n|\r|\n/)
  const headers: HeaderEntry[] = []
  const malformed: string[] = []
  let startLine: string | null = null
  let method: string | null = null
  let url: string | null = null
  let httpVersion: string | null = null
  let status: number | null = null
  let statusText: string | null = null

  let index = 0
  // A blank first line is tolerated, as curl output often starts with one.
  while (index < lines.length && lines[index].trim() === '') index++

  if (index < lines.length) {
    const line = lines[index].trim()
    const requestMatch = /^([A-Z]+)\s+(\S+)\s+HTTP\/(\d(?:\.\d)?)$/.exec(line)
    const responseMatch = /^HTTP\/(\d(?:\.\d)?)\s+(\d{3})\s*(.*)$/.exec(line)
    if (requestMatch) {
      startLine = line
      method = requestMatch[1]
      url = requestMatch[2]
      httpVersion = requestMatch[3]
    } else if (responseMatch) {
      startLine = line
      httpVersion = responseMatch[1]
      status = Number(responseMatch[2])
      statusText = responseMatch[3].trim() || (STATUS_HINTS[status] ?? null)
    } else if (line !== '') {
      startLine = line
    }
    index++
  }

  let lastName: string | null = null
  for (; index < lines.length; index++) {
    const line = lines[index]
    if (line.trim() === '') {
      // A blank line ends the header block; anything after it is a body.
      break
    }
    if (/^\s/.test(line) && lastName) {
      // A continuation of the previous header value.
      const previous = headers[headers.length - 1]
      previous.value = `${previous.value} ${line.trim()}`
      continue
    }
    const colon = line.indexOf(':')
    if (colon <= 0) {
      malformed.push(line.trim())
      continue
    }
    const name = line.slice(0, colon).trim()
    const value = line.slice(colon + 1).trim()
    headers.push({ name, value, key: name.toLowerCase() })
    lastName = name
  }

  return {
    startLine,
    method,
    url,
    httpVersion,
    status,
    statusText,
    headers,
    malformed,
  }
}

/** Look up the first value of a header. */
export function headerValue(headers: HeaderEntry[], name: string): string | undefined {
  const key = name.toLowerCase()
  return headers.find((header) => header.key === key)?.value
}

/** Count how often each header name appears. */
export function countHeaders(headers: HeaderEntry[]): { name: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const header of headers) {
    counts.set(header.name, (counts.get(header.name) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

/**
 * Look for header combinations that are usually mistakes.
 *
 * Each finding says what was seen and what to do about it.
 */
export function analyseHeaders(parsed: ParsedHeaders): HeaderFinding[] {
  const findings: HeaderFinding[] = []
  const { headers } = parsed
  const get = (name: string) => headerValue(headers, name)

  const contentLength = get('content-length')
  const transferEncoding = get('transfer-encoding')
  if (contentLength && transferEncoding) {
    findings.push({
      severity: 'error',
      title: 'Content-Length and Transfer-Encoding together',
      detail:
        'Both headers describe the body length, which lets a request be smuggled past a proxy that reads only one of them. Send one or the other.',
    })
  }

  if (transferEncoding && !/chunked/i.test(transferEncoding)) {
    findings.push({
      severity: 'warning',
      title: 'Unusual Transfer-Encoding',
      detail: `Transfer-Encoding is "${transferEncoding}". "chunked" is the only value defined by HTTP/1.1.`,
    })
  }

  if (contentLength && !/^\d+$/.test(contentLength)) {
    findings.push({
      severity: 'error',
      title: 'Content-Length is not a number',
      detail: `Content-Length is "${contentLength}", but it must be a count of bytes.`,
    })
  }

  const cacheControl = get('cache-control')
  const expires = get('expires')
  if (cacheControl && expires) {
    findings.push({
      severity: 'info',
      title: 'Two freshness headers',
      detail:
        'Cache-Control wins over Expires in every modern browser, but Expires is still read by older ones. Keep them consistent or drop Expires.',
    })
  }

  const etag = get('etag')
  const lastModified = get('last-modified')
  if (etag && lastModified) {
    findings.push({
      severity: 'info',
      title: 'Two validators',
      detail:
        'ETag is checked before Last-Modified, so it is the one that decides. Make sure they change together, or the weaker one will keep validating stale content.',
    })
  }

  const cookie = get('set-cookie')
  if (cookie) {
    if (!/;\s*secure/i.test(cookie)) {
      findings.push({
        severity: 'warning',
        title: 'Cookie without Secure',
        detail: 'The cookie can be sent over plain HTTP. Add "Secure" unless the site is local-only.',
      })
    }
    if (!/;\s*httponly/i.test(cookie)) {
      findings.push({
        severity: 'warning',
        title: 'Cookie without HttpOnly',
        detail:
          'Without "HttpOnly" the cookie is readable from JavaScript, so any XSS can steal the session.',
      })
    }
    if (!/;\s*samesite/i.test(cookie)) {
      findings.push({
        severity: 'info',
        title: 'Cookie without SameSite',
        detail: 'Modern browsers default to SameSite=Lax, but saying it explicitly keeps older clients in line.',
      })
    }
  }

  const poweredBy = get('x-powered-by')
  if (poweredBy) {
    findings.push({
      severity: 'info',
      title: 'X-Powered-By header',
      detail: `"${poweredBy}" tells visitors which stack you run. It is useful telemetry and free reconnaissance.`,
    })
  }

  const server = get('server')
  if (server && /version/i.test(server)) {
    findings.push({
      severity: 'info',
      title: 'Server header carries a version',
      detail: `"${server}" narrows down which patch level you are running.`,
    })
  }

  const origin = get('access-control-allow-origin')
  if (origin === '*') {
    findings.push({
      severity: 'warning',
      title: 'Wildcard CORS origin',
      detail:
        'Allowing every origin is fine for public, unauthenticated data. It is not fine when the response carries credentials.',
    })
  }
  if (origin && origin !== '*' && /cookie|session|authorization/i.test(JSON.stringify(headers))) {
    findings.push({
      severity: 'info',
      title: 'Specific CORS origin',
      detail: `Only ${origin} may read this response — remember to allow the credentials header when the browser sends cookies.`,
    })
  }

  if (parsed.status === 204 && contentLength && contentLength !== '0') {
    findings.push({
      severity: 'error',
      title: 'Content-Length on a 204',
      detail: 'A 204 response must not carry a body, so Content-Length has to be absent or zero.',
    })
  }

  if (parsed.status === 304 && contentLength && contentLength !== '0') {
    findings.push({
      severity: 'info',
      title: 'Content-Length on a 304',
      detail:
        'A 304 repeats the headers of the cached response. Some caches need Content-Length to match the original body.',
    })
  }

  if (parsed.status && parsed.status >= 500 && get('retry-after')) {
    findings.push({
      severity: 'info',
      title: 'Retry-After on a server error',
      detail: 'Clients that honour this header will back off instead of hammering the service.',
    })
  }

  const hsts = get('strict-transport-security')
  if (hsts && !/max-age=\s*\d+/i.test(hsts)) {
    findings.push({
      severity: 'warning',
      title: 'HSTS without max-age',
      detail: 'Strict-Transport-Security needs a max-age directive, otherwise browsers ignore it.',
    })
  }

  if (parsed.malformed.length > 0) {
    findings.push({
      severity: 'warning',
      title: `${parsed.malformed.length} line(s) are not headers`,
      detail: `Could not read: ${parsed.malformed.slice(0, 3).join(' | ')}`,
    })
  }

  return findings
}

/** Describe a header name, or return a generic note. */
export function describeHeader(name: string): string {
  const key = name.toLowerCase()
  if (HEADER_NOTES[key]) return HEADER_NOTES[key]
  if (key.startsWith('x-')) {
    return 'A custom header. The "x-" prefix marks it as non-standard.'
  }
  if (key.startsWith('access-control-')) {
    return 'Part of the CORS headers that decide which origins may read the response.'
  }
  if (key.startsWith('strict-transport-')) {
    return 'Part of the transport security headers.'
  }
  return 'No standard definition for this header name.'
}

/** Build a cURL command that reproduces the request. */
export function toCurl(parsed: ParsedHeaders): string {
  if (!parsed.method || !parsed.url) return ''
  const parts = [`curl -X ${parsed.method} '${parsed.url}'`]
  for (const header of parsed.headers) {
    parts.push(`  -H '${header.name}: ${header.value}'`)
  }
  return parts.join(' \\\n')
}
