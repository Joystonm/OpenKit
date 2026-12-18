/**
 * CORS analysis.
 *
 * The rules implemented here come from the Fetch standard: which requests are
 * "simple", when a browser sends a preflight, and which response headers the
 * browser insists on before it hands the response to JavaScript.
 */

export interface CorsInput {
  /** The origin making the request, e.g. https://app.example.com. */
  origin: string
  /** The HTTP method the page wants to use. */
  method: string
  /** The non-safelisted headers the page wants to send, separated by commas. */
  headers: string
  /** Whether the request is made with credentials (cookies, TLS certs). */
  credentials: boolean
  /** The URL being requested, used for the example requests. */
  requestUrl: string
}

export interface CorsProblem {
  level: 'error' | 'warning' | 'info'
  message: string
}

export interface CorsAnalysis {
  origin: string
  originValid: boolean
  method: string
  /** True when the browser will send an OPTIONS request first. */
  preflightRequired: boolean
  preflightReasons: string[]
  safelistedHeaders: string[]
  nonSafelistedHeaders: string[]
  forbiddenHeaders: string[]
  /** The value the server should send in Access-Control-Allow-Origin. */
  allowOrigin: string
  allowMethods: string[]
  allowHeaders: string[]
  problems: CorsProblem[]
  preflightRequest: string
  preflightResponse: string
  actualResponse: string
  explanation: string[]
}

/** Methods a browser may send without asking the server first. */
export const SAFE_METHODS = ['GET', 'HEAD', 'POST']

/** Headers a browser may send on a simple request without a preflight. */
export const SAFELISTED_HEADERS = ['Accept', 'Accept-Language', 'Content-Language', 'Content-Type']

/** Content types a browser may send on a simple request. */
export const SAFELISTED_CONTENT_TYPES = [
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'text/plain',
]

/**
 * Header names the browser refuses to let a page set at all. They are dropped
 * silently, which is a common cause of confusing CORS bugs.
 */
export const FORBIDDEN_HEADERS = [
  'Accept-Charset',
  'Accept-Encoding',
  'Access-Control-Request-Headers',
  'Access-Control-Request-Method',
  'Connection',
  'Content-Length',
  'Cookie',
  'Cookie2',
  'Date',
  'DNT',
  'Expect',
  'Host',
  'Keep-Alive',
  'Origin',
  'Proxy-Authorization',
  'Referer',
  'TE',
  'Trailer',
  'Transfer-Encoding',
  'Upgrade',
  'Via',
  'X-HTTP-Method',
  'X-HTTP-Method-Override',
  'X-Method-Override',
]

const ORIGIN_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^\s/?#]+$/

/** Split a comma separated header list into trimmed, lower-case names. */
export function splitHeaderList(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter((item) => item !== '')
}

/**
 * Work out what the browser would do with this request, and what the server
 * has to send back for it to succeed.
 */
export function analyzeCors(input: CorsInput): CorsAnalysis {
  const problems: CorsProblem[] = []
  const explanation: string[] = []

  const origin = input.origin.trim()
  const originValid = origin === 'null' ? true : ORIGIN_RE.test(origin)
  const method = input.method.trim().toUpperCase() || 'GET'

  if (origin === '') {
    problems.push({ level: 'error', message: 'Enter the origin that makes the request.' })
  } else if (!originValid) {
    problems.push({
      level: 'error',
      message: `"${origin}" is not a valid origin — it needs a scheme and a host, with no path.`,
    })
  }

  if (origin === 'null') {
    problems.push({
      level: 'warning',
      message:
        'The "null" origin is sent by sandboxed frames, local files and some redirects. It can only be allowed with "Access-Control-Allow-Origin: null".',
    })
  }

  if (input.credentials && origin === '*') {
    problems.push({
      level: 'error',
      message:
        'A wildcard origin cannot be used with credentials. The server must echo the exact origin instead.',
    })
  }

  /* ---- work out the request headers ----------------------------------- */
  const requested = splitHeaderList(input.headers)
  const forbidden: string[] = []
  const nonSafelisted: string[] = []
  const safelisted: string[] = []

  for (const name of requested) {
    const lower = name.toLowerCase()
    if (FORBIDDEN_HEADERS.some((item) => item.toLowerCase() === lower) || lower.startsWith('sec-') || lower.startsWith('proxy-')) {
      forbidden.push(name)
    } else if (SAFELISTED_HEADERS.some((item) => item.toLowerCase() === lower)) {
      safelisted.push(name)
    } else {
      nonSafelisted.push(name)
    }
  }

  if (forbidden.length > 0) {
    problems.push({
      level: 'warning',
      message: `The browser drops ${forbidden.join(', ')} — these header names cannot be set by a page at all.`,
    })
  }

  /* ---- does a preflight happen? --------------------------------------- */
  const preflightReasons: string[] = []
  const methodIsSafe = SAFE_METHODS.includes(method)
  if (!methodIsSafe) {
    preflightReasons.push(`The ${method} method is not one of the safe methods (GET, HEAD, POST).`)
  }
  if (nonSafelisted.length > 0) {
    preflightReasons.push(
      `The request sets ${nonSafelisted.join(', ')}, which is not a CORS-safelisted request header.`,
    )
  }

  const preflightRequired = preflightReasons.length > 0

  if (!preflightRequired) {
    explanation.push(
      'This is a simple request. The browser sends it straight away and only checks the response headers afterwards.',
    )
  } else {
    explanation.push(
      'The browser sends an OPTIONS preflight first, waits for permission, and only then sends the real request.',
    )
  }

  if (methodIsSafe) {
    explanation.push(
      `${method} is a safe method, so the method itself does not trigger a preflight.`,
    )
  }
  if (nonSafelisted.length === 0 && requested.length > 0) {
    explanation.push(
      'Every header you listed is CORS-safelisted, so the headers do not trigger a preflight either.',
    )
  }
  if (safelisted.some((name) => name.toLowerCase() === 'content-type')) {
    explanation.push(
      `A Content-Type header only stays safelisted while its value is one of ${SAFELISTED_CONTENT_TYPES.join(', ')} — anything else turns the request into a preflighted one.`,
    )
  }

  /* ---- what the server must send --------------------------------------- */
  const allowOrigin = input.credentials ? origin : '*'
  if (!input.credentials && origin !== '' && origin !== '*') {
    explanation.push(
      'Because the request carries no credentials, the server may answer with "Access-Control-Allow-Origin: *".',
    )
  }
  if (input.credentials) {
    explanation.push(
      'Because the request carries credentials, the server must echo the exact origin and add "Access-Control-Allow-Credentials: true".',
    )
    if (allowOrigin === '*') {
      problems.push({
        level: 'error',
        message: 'A credentialed request cannot use the wildcard origin.',
      })
    }
  }

  const allowMethods = [method, 'OPTIONS']
  const allowHeaders = [...nonSafelisted, ...forbidden].filter((name) => !forbidden.includes(name))

  const preflightRequest = [
    `OPTIONS ${pathOf(input.requestUrl)} HTTP/1.1`,
    `Host: ${hostOf(input.requestUrl)}`,
    `Origin: ${origin}`,
    'Access-Control-Request-Method: ' + method,
    nonSafelisted.length > 0 ? `Access-Control-Request-Headers: ${nonSafelisted.join(', ')}` : '',
    '',
    '',
  ]
    .filter((line, index, all) => !(line === '' && index === all.length - 1))
    .join('\n')

  const preflightResponse = [
    'HTTP/1.1 204 No Content',
    `Access-Control-Allow-Origin: ${allowOrigin}`,
    `Access-Control-Allow-Methods: ${allowMethods.join(', ')}`,
    `Access-Control-Allow-Headers: ${allowHeaders.length > 0 ? allowHeaders.join(', ') : '(none needed)'}`,
    'Access-Control-Max-Age: 600',
    'Vary: Origin',
    '',
    '',
  ]
    .join('\n')

  const actualResponse = [
    `Access-Control-Allow-Origin: ${allowOrigin}`,
    ...(input.credentials ? ['Access-Control-Allow-Credentials: true'] : []),
    'Vary: Origin',
    'Access-Control-Expose-Headers: X-Total-Count',
    '',
    '',
  ].join('\n')

  /* ---- the checks a server gets wrong ---------------------------------- */
  if (!preflightRequired) {
    problems.push({
      level: 'info',
      message:
        'No preflight is needed, but the real response still needs "Access-Control-Allow-Origin" or the browser blocks it.',
    })
  }
  problems.push({
    level: 'info',
    message:
      'Always send "Vary: Origin" when the allowed origin depends on the request — otherwise a cache may hand one origin’s response to another.',
  })
  if (input.credentials) {
    problems.push({
      level: 'info',
      message:
        'With credentials the server must send "Access-Control-Allow-Credentials: true" as well as the exact origin.',
    })
  }
  if (nonSafelisted.length > 0 && !preflightRequired) {
    problems.push({
      level: 'warning',
      message: 'The listed headers should have triggered a preflight.',
    })
  }

  return {
    origin,
    originValid,
    method,
    preflightRequired,
    preflightReasons,
    safelistedHeaders: safelisted,
    nonSafelistedHeaders: nonSafelisted,
    forbiddenHeaders: forbidden,
    allowOrigin,
    allowMethods,
    allowHeaders,
    problems,
    preflightRequest,
    preflightResponse,
    actualResponse,
    explanation,
  }
}

/** The path part of a URL, defaulting to "/". */
export function pathOf(url: string): string {
  const trimmed = url.trim()
  if (trimmed === '') return '/'
  try {
    const parsed = new URL(trimmed)
    return `${parsed.pathname}${parsed.search}`
  } catch {
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  }
}

/** The host part of a URL, defaulting to "example.com". */
export function hostOf(url: string): string {
  const trimmed = url.trim()
  if (trimmed === '') return 'example.com'
  try {
    return new URL(trimmed).host
  } catch {
    return 'example.com'
  }
}
