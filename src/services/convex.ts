/**
 * A small client for the OpenKit Convex deployment.
 *
 * The browser talks to Convex over the documented HTTP contract — a POST to
 * `/api/query` or `/api/mutation` carrying the function path and its
 * arguments. That keeps the Convex client library out of the bundle and, more
 * importantly, keeps deployment credentials out of the browser: the URL is the
 * only thing the front end knows, and it is a public address.
 */

/**
 * The deployment URL, read on demand.
 *
 * It is read on every call rather than once at module load so that a build
 * without a deployment — and a test that points at one — both see the current
 * value.
 */
function deploymentUrl(): string {
  return String(import.meta.env.VITE_CONVEX_URL ?? '').trim().replace(/\/+$/, '')
}

/** Whether this build points at a Convex deployment. */
export function isConvexConfigured(): boolean {
  return deploymentUrl().length > 0
}

/** The deployment URL, or an empty string when none is configured. */
export function convexUrl(): string {
  return deploymentUrl()
}

/** A failed call to a Convex function. */
export class ConvexError extends Error {
  /** The HTTP status, or `0` when the request never reached the server. */
  readonly status: number
  /** The function that was called, e.g. `feedback:submit`. */
  readonly functionPath: string

  constructor(message: string, status: number, functionPath: string) {
    super(message)
    this.name = 'ConvexError'
    this.status = status
    this.functionPath = functionPath
  }
}

/** The envelope Convex returns for every HTTP call. */
interface ConvexEnvelope<T> {
  status?: 'success' | 'error'
  value?: T
  errorMessage?: string
}

async function call<T>(
  kind: 'query' | 'mutation',
  path: string,
  args: Record<string, unknown>,
): Promise<T> {
  if (!isConvexConfigured()) {
    throw new ConvexError(
      'This build has no Convex deployment configured, so nothing was sent.',
      0,
      path,
    )
  }

  let response: Response
  try {
    response = await fetch(`${deploymentUrl()}/api/${kind}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, args, format: 'json' }),
    })
  } catch {
    throw new ConvexError(
      'Could not reach the server. Check your connection and try again.',
      0,
      path,
    )
  }

  const text = await response.text()
  let payload: ConvexEnvelope<T> | null = null
  if (text) {
    try {
      payload = JSON.parse(text) as ConvexEnvelope<T>
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    throw new ConvexError(
      payload?.errorMessage ?? `Request failed (${response.status})`,
      response.status,
      path,
    )
  }

  if (payload?.status === 'error') {
    throw new ConvexError(
      payload.errorMessage ?? 'The server could not complete that request.',
      response.status,
      path,
    )
  }

  if (payload?.status !== 'success') {
    throw new ConvexError(
      'The server sent an unexpected response.',
      response.status,
      path,
    )
  }

  return payload.value as T
}

/** Call a Convex query. */
export function convexQuery<T>(
  path: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  return call<T>('query', path, args)
}

/** Call a Convex mutation. */
export function convexMutation<T>(
  path: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  return call<T>('mutation', path, args)
}
