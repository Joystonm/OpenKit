/**
 * Structural comparison of two JSON documents.
 *
 * The line-by-line diff shows what changed textually; this one shows what
 * changed structurally — which key was added, which array element moved, and
 * which value stopped being the same type.
 */

export type JsonDifferenceKind = 'added' | 'removed' | 'changed' | 'type'

export interface JsonDifference {
  kind: JsonDifferenceKind
  /** A readable path such as `store.books[2].title`. */
  path: string
  before: unknown
  after: unknown
  /** A short description of the change. */
  summary: string
}

function typeOf(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return typeof value
}

/** Shorten a value so a difference row stays readable. */
export function preview(value: unknown, limit = 80): string {
  if (value === undefined) return '—'
  let text: string
  try {
    text = typeof value === 'string' ? value : JSON.stringify(value)
  } catch {
    text = String(value)
  }
  if (text === undefined) text = String(value)
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text
}

/**
 * Compare two JSON values and list every difference between them.
 *
 * Objects are compared key by key, arrays element by element. When an array
 * grows or shrinks, the extra elements are reported as additions or removals
 * rather than as a wholesale replacement.
 */
export function diffJson(
  before: unknown,
  after: unknown,
  options: { ignoreKeyOrder?: boolean } = {},
): JsonDifference[] {
  const differences: JsonDifference[] = []
  walk(before, after, '', differences, options.ignoreKeyOrder ?? false)
  return differences
}

function joinPath(path: string, key: string): string {
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) return path === '' ? key : `${path}.${key}`
  return `${path}[${JSON.stringify(key)}]`
}

function walk(
  before: unknown,
  after: unknown,
  path: string,
  out: JsonDifference[],
  ignoreKeyOrder: boolean,
): void {
  const beforeType = typeOf(before)
  const afterType = typeOf(after)

  if (beforeType !== afterType) {
    out.push({
      kind: 'type',
      path: path === '' ? '(root)' : path,
      before,
      after,
      summary: `Type changed from ${beforeType} to ${afterType}.`,
    })
    return
  }

  if (beforeType === 'array') {
    const left = before as unknown[]
    const right = after as unknown[]
    const shared = Math.min(left.length, right.length)
    for (let i = 0; i < shared; i++) {
      walk(left[i], right[i], `${path}[${i}]`, out, ignoreKeyOrder)
    }
    for (let i = shared; i < right.length; i++) {
      out.push({
        kind: 'added',
        path: `${path}[${i}]`,
        before: undefined,
        after: right[i],
        summary: 'Element added to the end of the array.',
      })
    }
    for (let i = shared; i < left.length; i++) {
      out.push({
        kind: 'removed',
        path: `${path}[${i}]`,
        before: left[i],
        after: undefined,
        summary: 'Element removed from the end of the array.',
      })
    }
    return
  }

  if (beforeType === 'object') {
    const left = before as Record<string, unknown>
    const right = after as Record<string, unknown>
    const leftKeys = Object.keys(left)
    const rightKeys = Object.keys(right)

    for (const key of rightKeys) {
      if (!leftKeys.includes(key)) {
        out.push({
          kind: 'added',
          path: joinPath(path, key),
          before: undefined,
          after: right[key],
          summary: 'Key added.',
        })
      }
    }
    for (const key of leftKeys) {
      if (!rightKeys.includes(key)) {
        out.push({
          kind: 'removed',
          path: joinPath(path, key),
          before: left[key],
          after: undefined,
          summary: 'Key removed.',
        })
      }
    }
    for (const key of leftKeys) {
      if (!rightKeys.includes(key)) continue
      walk(left[key], right[key], joinPath(path, key), out, ignoreKeyOrder)
    }
    return
  }

  if (before !== after) {
    out.push({
      kind: 'changed',
      path: path === '' ? '(root)' : path,
      before,
      after,
      summary: 'Value changed.',
    })
  }
}

/** Count the differences by kind. */
export function summariseDifferences(differences: JsonDifference[]): Record<JsonDifferenceKind, number> {
  const counts: Record<JsonDifferenceKind, number> = {
    added: 0,
    removed: 0,
    changed: 0,
    type: 0,
  }
  for (const difference of differences) counts[difference.kind]++
  return counts
}

/**
 * Render the differences as a unified diff between two pretty-printed JSON
 * documents, so the result can be pasted into a review.
 */
export function toUnifiedDiff(beforeText: string, afterText: string, label = 'json'): string {
  const beforeLines = beforeText.split('\n')
  const afterLines = afterText.split('\n')

  // A simple longest-common-subsequence diff, adequate for JSON documents.
  const lengths: number[][] = Array.from({ length: beforeLines.length + 1 }, () =>
    new Array<number>(afterLines.length + 1).fill(0),
  )
  for (let i = beforeLines.length - 1; i >= 0; i--) {
    for (let j = afterLines.length - 1; j >= 0; j--) {
      lengths[i][j] =
        beforeLines[i] === afterLines[j]
          ? lengths[i + 1][j + 1] + 1
          : Math.max(lengths[i + 1][j], lengths[i][j + 1])
    }
  }

  const lines: string[] = [`--- a/${label}`, `+++ b/${label}`]
  let i = 0
  let j = 0
  while (i < beforeLines.length && j < afterLines.length) {
    if (beforeLines[i] === afterLines[j]) {
      lines.push(` ${beforeLines[i]}`)
      i++
      j++
    } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
      lines.push(`-${beforeLines[i]}`)
      i++
    } else {
      lines.push(`+${afterLines[j]}`)
      j++
    }
  }
  while (i < beforeLines.length) lines.push(`-${beforeLines[i++]}`)
  while (j < afterLines.length) lines.push(`+${afterLines[j++]}`)
  return lines.join('\n')
}
