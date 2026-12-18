/**
 * A JSONPath subset: `$`, `.key`, `['key']`, `[n]`, `[*]`, `..key` and the
 * `..['key']` / `..*` variants of recursive descent.
 */

export interface JsonPathMatch {
  /** The JSONPath expression that produced this match, e.g. `$.store.book[0]`. */
  path: string
  /** The matched value. */
  value: unknown
}

export class JsonPathError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'JsonPathError'
  }
}

type Segment =
  | { kind: 'root' }
  | { kind: 'child'; name: string }
  | { kind: 'index'; index: number }
  | { kind: 'wildcard' }
  | { kind: 'descendant'; name: string | null }

/** Split a path expression into segments, validating the syntax. */
function parsePath(expression: string): Segment[] {
  const path = expression.trim()
  if (path === '' || path === '$') return [{ kind: 'root' }]

  const segments: Segment[] = []
  let i = 0

  if (path[0] === '$') {
    segments.push({ kind: 'root' })
    i = 1
  } else if (path[0] !== '.' && path[0] !== '[' && path[0] !== '*') {
    throw new JsonPathError('A JSONPath must start with "$", "." or "[".')
  }

  while (i < path.length) {
    const ch = path[i]

    if (ch === '.') {
      if (path[i + 1] === '.') {
        // Recursive descent: `..key`, `..*` or `..['key']`.
        i += 2
        if (i >= path.length) {
          throw new JsonPathError('".." must be followed by a key name.')
        }
        if (path[i] === '[') {
          const bracket = readBracket(path, i)
          segments.push({ kind: 'descendant', name: bracket.name ?? null })
          i = bracket.next
          continue
        }
        if (path[i] === '*') {
          segments.push({ kind: 'descendant', name: null })
          i++
          continue
        }
        const start = i
        while (i < path.length && /[A-Za-z0-9_$-]/.test(path[i])) i++
        if (i === start) {
          throw new JsonPathError(`Invalid recursive descent at position ${start + 1}.`)
        }
        segments.push({ kind: 'descendant', name: path.slice(start, i) })
        continue
      }

      i++
      if (i >= path.length) {
        // A trailing dot, as in `$.`, addresses the root itself.
        break
      }
      if (path[i] === '*') {
        segments.push({ kind: 'wildcard' })
        i++
        continue
      }
      const start = i
      while (i < path.length && /[A-Za-z0-9_$-]/.test(path[i])) i++
      if (i === start) {
        throw new JsonPathError(`Expected a key name at position ${start + 1}.`)
      }
      segments.push({ kind: 'child', name: path.slice(start, i) })
      continue
    }

    if (ch === '[') {
      const bracket = readBracket(path, i)
      if (bracket.wildcard) {
        segments.push({ kind: 'wildcard' })
      } else if (bracket.name !== null) {
        segments.push({ kind: 'child', name: bracket.name })
      } else if (bracket.index !== null) {
        segments.push({ kind: 'index', index: bracket.index })
      } else {
        throw new JsonPathError(`Invalid bracket expression at position ${i + 1}.`)
      }
      i = bracket.next
      continue
    }

    if (ch === '*') {
      segments.push({ kind: 'wildcard' })
      i++
      continue
    }

    throw new JsonPathError(`Unexpected character "${ch}" at position ${i + 1}.`)
  }

  return segments
}

function readBracket(
  path: string,
  start: number,
): { name: string | null; index: number | null; wildcard: boolean; next: number } {
  const close = path.indexOf(']', start)
  if (close === -1) {
    throw new JsonPathError('Missing closing "]".')
  }
  const inner = path.slice(start + 1, close).trim()
  const next = close + 1

  if (inner === '*') {
    return { name: null, index: null, wildcard: true, next }
  }
  if (inner.startsWith("'") || inner.startsWith('"')) {
    const quote = inner[0]
    if (inner.length < 2 || inner[inner.length - 1] !== quote) {
      throw new JsonPathError('Unterminated quoted key in a bracket expression.')
    }
    return { name: inner.slice(1, -1), index: null, wildcard: false, next }
  }
  if (/^-?\d+$/.test(inner)) {
    return { name: null, index: Number(inner), wildcard: false, next }
  }
  return { name: null, index: null, wildcard: false, next }
}

/** Escape a key so that it can be used inside `['...']`. */
function quoteKey(key: string): string {
  return `['${key.replace(/'/g, "\\'")}']`
}

/** Build the path expression for a child access. */
function childPath(parent: string, key: string): string {
  return IDENTIFIER.test(key) ? `${parent}.${key}` : `${parent}${quoteKey(key)}`
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

/**
 * Evaluate a JSONPath expression against a JSON value.
 * Returns the matched values together with their paths.
 */
export function queryJsonPath(root: unknown, expression: string): JsonPathMatch[] {
  const segments = parsePath(expression)
  let current: JsonPathMatch[] = [{ path: '$', value: root }]

  for (const segment of segments) {
    const next: JsonPathMatch[] = []

    for (const item of current) {
      switch (segment.kind) {
        case 'root':
          next.push({ path: '$', value: root })
          break

        case 'child': {
          if (item.value !== null && typeof item.value === 'object' && !Array.isArray(item.value)) {
            const record = item.value as Record<string, unknown>
            if (Object.prototype.hasOwnProperty.call(record, segment.name)) {
              next.push({
                path: childPath(item.path, segment.name),
                value: record[segment.name],
              })
            }
          }
          break
        }

        case 'index': {
          if (Array.isArray(item.value)) {
            const index = segment.index < 0 ? item.value.length + segment.index : segment.index
            if (index >= 0 && index < item.value.length) {
              next.push({ path: `${item.path}[${index}]`, value: item.value[index] })
            }
          }
          break
        }

        case 'wildcard': {
          if (Array.isArray(item.value)) {
            item.value.forEach((child, index) => {
              next.push({ path: `${item.path}[${index}]`, value: child })
            })
          } else if (item.value !== null && typeof item.value === 'object') {
            const record = item.value as Record<string, unknown>
            for (const [key, child] of Object.entries(record)) {
              next.push({ path: childPath(item.path, key), value: child })
            }
          }
          break
        }

        case 'descendant': {
          collectDescendants(item.value, item.path, segment.name, next)
          break
        }
      }
    }

    current = next
  }

  return current
}

/** Walk a value collecting descendants that match the requested key. */
function collectDescendants(
  value: unknown,
  path: string,
  name: string | null,
  out: JsonPathMatch[],
): void {
  if (Array.isArray(value)) {
    value.forEach((child, index) => {
      const childPathString = `${path}[${index}]`
      if (name === null) {
        out.push({ path: childPathString, value: child })
      }
      collectDescendants(child, childPathString, name, out)
    })
    return
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>
    for (const [key, child] of Object.entries(record)) {
      const childPathString = childPath(path, key)
      if (name === null || key === name) {
        out.push({ path: childPathString, value: child })
      }
      collectDescendants(child, childPathString, name, out)
    }
  }
}

/** Examples shown in the JSONPath tool UI. */
export const JSONPATH_EXAMPLES: Array<{ expression: string; description: string }> = [
  { expression: '$', description: 'The whole document.' },
  { expression: '$.name', description: 'The value of the "name" property.' },
  { expression: "$['address']['city']", description: 'A property whose name needs quoting.' },
  { expression: '$.items[0]', description: 'The first element of the "items" array.' },
  { expression: '$.items[*].id', description: 'The "id" of every item.' },
  { expression: '$..price', description: 'Every "price" property, at any depth.' },
  { expression: '$..*', description: 'Every value in the document.' },
]
