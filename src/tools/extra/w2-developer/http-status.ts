/**
 * An offline table of HTTP status codes.
 *
 * The table is bundled with the app — nothing is fetched. Each row explains
 * when the code is the right answer and what usually causes it.
 */

export interface HttpStatus {
  code: number
  name: string
  category: 'Informational' | 'Success' | 'Redirect' | 'Client error' | 'Server error'
  /** When to reach for this status code. */
  usage: string
  /** What usually goes wrong when you see it. */
  cause: string
}

export const HTTP_STATUS_CODES: HttpStatus[] = [
  {
    code: 100,
    name: 'Continue',
    category: 'Informational',
    usage: 'Sent when the client should keep sending the request body.',
    cause: 'A proxy asked the client to resend the body before it was read.',
  },
  {
    code: 101,
    name: 'Switching Protocols',
    category: 'Informational',
    usage: 'Used by a WebSocket handshake or an HTTP/2 upgrade.',
    cause: 'The server is handing the connection over to another protocol.',
  },
  {
    code: 102,
    name: 'Processing',
    category: 'Informational',
    usage: 'Tells the client the request is being worked on.',
    cause: 'The server is doing a long job and wants to avoid a timeout.',
  },
  {
    code: 103,
    name: 'Early Hints',
    category: 'Informational',
    usage: 'Lets a server preload links before the body is ready.',
    cause: 'A CDN is speculatively warming the browser cache.',
  },
  {
    code: 200,
    name: 'OK',
    category: 'Success',
    usage: 'The request succeeded and the body holds the result.',
    cause: 'The normal, boring success case.',
  },
  {
    code: 201,
    name: 'Created',
    category: 'Success',
    usage: 'A resource was created; the body or Location header points at it.',
    cause: 'A POST that inserted a new record.',
  },
  {
    code: 202,
    name: 'Accepted',
    category: 'Success',
    usage: 'The request was accepted but has not been processed yet.',
    cause: 'The work was queued for later, such as an async job.',
  },
  {
    code: 203,
    name: 'Non-Authoritative Information',
    category: 'Success',
    usage: 'The body is a modified copy of what the origin server returned.',
    cause: 'A proxy rewrote the response.',
  },
  {
    code: 204,
    name: 'No Content',
    category: 'Success',
    usage: 'Succeeded but there is no body to send back.',
    cause: 'A DELETE, or a POST that only changed server state.',
  },
  {
    code: 205,
    name: 'Reset Content',
    category: 'Success',
    usage: 'The client should reset the document view.',
    cause: 'Rarely used outside of very old HTML forms.',
  },
  {
    code: 206,
    name: 'Partial Content',
    category: 'Success',
    usage: 'Returns only part of a resource, with a Content-Range header.',
    cause: 'A range request for a video or a large download.',
  },
  {
    code: 207,
    name: 'Multi-Status',
    category: 'Success',
    usage: 'A batch operation returned several independent statuses.',
    cause: 'A WebDAV request that touched many files.',
  },
  {
    code: 208,
    name: 'Already Reported',
    category: 'Success',
    usage: 'The members of a binding were already enumerated.',
    cause: 'A repeated WebDAV PROPFIND.',
  },
  {
    code: 226,
    name: 'IM Used',
    category: 'Success',
    usage: 'The response is the result of instance manipulations.',
    cause: 'Delta encoding for a cached resource.',
  },
  {
    code: 300,
    name: 'Multiple Choices',
    category: 'Redirect',
    usage: 'Several representations are available and one must be picked.',
    cause: 'A language or format chooser.',
  },
  {
    code: 301,
    name: 'Moved Permanently',
    category: 'Redirect',
    usage: 'The resource now lives at a new URL, for good.',
    cause: 'A domain or page moved and the old URL should be retired.',
  },
  {
    code: 302,
    name: 'Found',
    category: 'Redirect',
    usage: 'The resource is temporarily at a different URL.',
    cause: 'A login flow or a short-lived redirect.',
  },
  {
    code: 303,
    name: 'See Other',
    category: 'Redirect',
    usage: 'Redirects with GET after a POST or other non-GET request.',
    cause: 'Post/Redirect/Get after a form submission.',
  },
  {
    code: 304,
    name: 'Not Modified',
    category: 'Redirect',
    usage: 'The cached copy the client holds is still good.',
    cause: 'A conditional request with ETag or Last-Modified.',
  },
  {
    code: 305,
    name: 'Use Proxy',
    category: 'Redirect',
    usage: 'Asks the client to use a proxy.',
    cause: 'Legacy proxy discovery, effectively deprecated.',
  },
  {
    code: 307,
    name: 'Temporary Redirect',
    category: 'Redirect',
    usage: 'Redirects without changing the request method.',
    cause: 'Temporary maintenance routing.',
  },
  {
    code: 308,
    name: 'Permanent Redirect',
    category: 'Redirect',
    usage: 'Permanent redirect that keeps the request method.',
    cause: 'An API version moved to a new path.',
  },
  {
    code: 400,
    name: 'Bad Request',
    category: 'Client error',
    usage: 'The request was malformed and cannot be understood.',
    cause: 'Invalid JSON, a broken query string or a bad parameter type.',
  },
  {
    code: 401,
    name: 'Unauthorized',
    category: 'Client error',
    usage: 'Authentication is missing or invalid.',
    cause: 'No token, an expired token, or the wrong credentials.',
  },
  {
    code: 402,
    name: 'Payment Required',
    category: 'Client error',
    usage: 'Payment is needed before the request can be served.',
    cause: 'A metered API that is out of credit.',
  },
  {
    code: 403,
    name: 'Forbidden',
    category: 'Client error',
    usage: 'The server understood the request but will not allow it.',
    cause: 'The caller is authenticated but lacks permission.',
  },
  {
    code: 404,
    name: 'Not Found',
    category: 'Client error',
    usage: 'No resource matches the requested path.',
    cause: 'A wrong URL, a deleted record, or a typo in the route.',
  },
  {
    code: 405,
    name: 'Method Not Allowed',
    category: 'Client error',
    usage: 'The path exists but not for that HTTP method.',
    cause: 'A POST to a route that only answers GET.',
  },
  {
    code: 406,
    name: 'Not Acceptable',
    category: 'Client error',
    usage: 'The server cannot produce a format the client accepts.',
    cause: 'An Accept header the server cannot satisfy.',
  },
  {
    code: 407,
    name: 'Proxy Authentication Required',
    category: 'Client error',
    usage: 'The proxy needs credentials before it will forward the request.',
    cause: 'A corporate proxy asking you to sign in.',
  },
  {
    code: 408,
    name: 'Request Timeout',
    category: 'Client error',
    usage: 'The client took too long to send the request.',
    cause: 'A slow or dropped connection during upload.',
  },
  {
    code: 409,
    name: 'Conflict',
    category: 'Client error',
    usage: 'The request conflicts with the current state of the resource.',
    cause: 'Two writes to the same record, or a duplicate key.',
  },
  {
    code: 410,
    name: 'Gone',
    category: 'Client error',
    usage: 'The resource was deliberately removed and will not come back.',
    cause: 'A retired endpoint or a deleted account.',
  },
  {
    code: 411,
    name: 'Length Required',
    category: 'Client error',
    usage: 'The server will not accept the request without Content-Length.',
    cause: 'A chunked upload that the server refuses.',
  },
  {
    code: 412,
    name: 'Precondition Failed',
    category: 'Client error',
    usage: 'A conditional header the server checked did not hold.',
    cause: 'An If-Match or If-Unmodified-Since check failed.',
  },
  {
    code: 413,
    name: 'Content Too Large',
    category: 'Client error',
    usage: 'The request body is larger than the server will accept.',
    cause: 'A big upload that exceeds the body size limit.',
  },
  {
    code: 414,
    name: 'URI Too Long',
    category: 'Client error',
    usage: 'The request URL is longer than the server will parse.',
    cause: 'Too many query parameters, or a huge URL-encoded payload.',
  },
  {
    code: 415,
    name: 'Unsupported Media Type',
    category: 'Client error',
    usage: 'The body format is not one the endpoint handles.',
    cause: 'Sending JSON to a route that only accepts form data.',
  },
  {
    code: 416,
    name: 'Range Not Satisfiable',
    category: 'Client error',
    usage: 'The requested byte range is outside the resource.',
    cause: 'A range request for bytes past the end of the file.',
  },
  {
    code: 417,
    name: 'Expectation Failed',
    category: 'Client error',
    usage: 'The Expect header could not be met.',
    cause: 'A 100-continue handshake the server refused.',
  },
  {
    code: 418,
    name: "I'm a Teapot",
    category: 'Client error',
    usage: 'An April Fools joke status that refuses to brew coffee.',
    cause: 'Deliberately playful; used as a canary in some systems.',
  },
  {
    code: 421,
    name: 'Misdirected Request',
    category: 'Client error',
    usage: 'The request was sent to a server that cannot answer it.',
    cause: 'A stale DNS or load balancer entry pointing at the wrong host.',
  },
  {
    code: 422,
    name: 'Unprocessable Content',
    category: 'Client error',
    usage: 'The syntax was fine but the values failed validation.',
    cause: 'A well-formed request with invalid field values.',
  },
  {
    code: 423,
    name: 'Locked',
    category: 'Client error',
    usage: 'The resource is locked and cannot be modified.',
    cause: 'Another writer holds the lock on the record.',
  },
  {
    code: 424,
    name: 'Failed Dependency',
    category: 'Client error',
    usage: 'The request failed because a previous step failed.',
    cause: 'A failed upstream call inside a workflow.',
  },
  {
    code: 425,
    name: 'Too Early',
    category: 'Client error',
    usage: 'The server will not process a replayed request yet.',
    cause: 'A replay attack defence on a TLS 1.3 early data request.',
  },
  {
    code: 426,
    name: 'Upgrade Required',
    category: 'Client error',
    usage: 'The client must switch protocol before continuing.',
    cause: 'A server that only speaks a newer version.',
  },
  {
    code: 428,
    name: 'Precondition Required',
    category: 'Client error',
    usage: 'The server wants a conditional header before it will act.',
    cause: 'A write endpoint guarding against lost updates.',
  },
  {
    code: 429,
    name: 'Too Many Requests',
    category: 'Client error',
    usage: 'The client has sent too much too fast.',
    cause: 'Rate limiting kicking in — usually with a Retry-After header.',
  },
  {
    code: 431,
    name: 'Request Header Fields Too Large',
    category: 'Client error',
    usage: 'The headers are too big for the server to read.',
    cause: 'A huge cookie or an overlong token in a header.',
  },
  {
    code: 451,
    name: 'Unavailable For Legal Reasons',
    category: 'Client error',
    usage: 'The resource is blocked for legal reasons.',
    cause: 'A court order or an in-content restriction.',
  },
  {
    code: 500,
    name: 'Internal Server Error',
    category: 'Server error',
    usage: 'The server hit an unexpected condition.',
    cause: 'An unhandled exception, a null reference or a failed query.',
  },
  {
    code: 501,
    name: 'Not Implemented',
    category: 'Server error',
    usage: 'The server does not support the method or feature.',
    cause: 'A stubbed route or an unimplemented verb.',
  },
  {
    code: 502,
    name: 'Bad Gateway',
    category: 'Server error',
    usage: 'A proxy or gateway got an invalid response from upstream.',
    cause: 'A crashed or restarting backend service.',
  },
  {
    code: 503,
    name: 'Service Unavailable',
    category: 'Server error',
    usage: 'The server is temporarily unable to handle the request.',
    cause: 'Maintenance, an overload, or a deploy in progress.',
  },
  {
    code: 504,
    name: 'Gateway Timeout',
    category: 'Server error',
    usage: 'A gateway waited too long for the upstream server.',
    cause: 'A slow query or a dependency that never answered.',
  },
  {
    code: 505,
    name: 'HTTP Version Not Supported',
    category: 'Server error',
    usage: 'The HTTP version in the request is not supported.',
    cause: 'An old or experimental client.',
  },
  {
    code: 506,
    name: 'Variant Also Negotiates',
    category: 'Server error',
    usage: 'A transparent content negotiation for a variant failed.',
    cause: 'A broken multi-representation cache.',
  },
  {
    code: 507,
    name: 'Insufficient Storage',
    category: 'Server error',
    usage: 'The server cannot store the representation it needs.',
    cause: 'The disk or quota is full.',
  },
  {
    code: 508,
    name: 'Loop Detected',
    category: 'Server error',
    usage: 'The server aborted because it hit an infinite loop.',
    cause: 'A recursive include or a rewrite rule looping back on itself.',
  },
  {
    code: 510,
    name: 'Not Extended',
    category: 'Server error',
    usage: 'Further extensions to the request are required.',
    cause: 'A conditional request that the server cannot satisfy yet.',
  },
  {
    code: 511,
    name: 'Network Authentication Required',
    category: 'Server error',
    usage: 'The client must authenticate to gain network access.',
    cause: 'A captive portal intercepting the request.',
  },
]

/** Filter the status table by a free-text query. */
export function searchHttpStatuses(query: string): HttpStatus[] {
  const needle = query.trim().toLowerCase()
  if (needle === '') return HTTP_STATUS_CODES

  const numeric = /^\d+$/.test(needle) ? Number(needle) : null

  return HTTP_STATUS_CODES.filter((entry) => {
    if (numeric !== null && entry.code === numeric) return true
    return (
      entry.name.toLowerCase().includes(needle) ||
      entry.category.toLowerCase().includes(needle) ||
      entry.usage.toLowerCase().includes(needle) ||
      entry.cause.toLowerCase().includes(needle) ||
      String(entry.code).includes(needle)
    )
  })
}

/** The category a status code belongs to, computed from the code itself. */
export function categoryForCode(code: number): HttpStatus['category'] {
  if (code >= 100 && code < 200) return 'Informational'
  if (code >= 200 && code < 300) return 'Success'
  if (code >= 300 && code < 400) return 'Redirect'
  if (code >= 400 && code < 500) return 'Client error'
  if (code >= 500 && code < 600) return 'Server error'
  return 'Informational'
}

/** Look up a single status code, or null when it is not in the table. */
export function findHttpStatus(code: number): HttpStatus | null {
  return HTTP_STATUS_CODES.find((entry) => entry.code === code) ?? null
}
