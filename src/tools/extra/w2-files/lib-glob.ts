/**
 * Glob pattern matching for the file-name matcher tool.
 *
 * Supported syntax:
 *   `*`      any run of characters inside one path segment
 *   `**`     any number of path segments (a globstar matches zero or more)
 *   `?`      exactly one character inside one path segment
 *   `[abc]`  a character class, ranges (`a-z`) and negation (`!abc` / `^abc`)
 *   `{a,b}`  a group of alternatives
 *   `\x`     a literal `x`
 *
 * The matcher works on `/`-separated paths. Everything is pure and local.
 */

export interface GlobOptions {
  /** Case sensitive by default. */
  caseSensitive?: boolean
  /** Match against the whole path instead of only the last segment. */
  matchFullPath?: boolean
}

const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g

function escapeRegExp(text: string): string {
  return text.replace(REGEX_SPECIALS, '\\$&')
}

/** Find the index of the `}` that closes the `{` at `start`, or -1. */
function findClosingBrace(pattern: string, start: number): number {
  let depth = 0
  for (let index = start; index < pattern.length; index += 1) {
    const char = pattern[index]
    if (char === '\\') {
      index += 1
      continue
    }
    if (char === '{') depth += 1
    else if (char === '}') {
      depth -= 1
      if (depth === 0) return index
    }
  }
  return -1
}

/** Split a brace body on commas that are not nested inside another group. */
function splitAlternatives(body: string): string[] {
  const parts: string[] = []
  let current = ''
  let depth = 0

  for (let index = 0; index < body.length; index += 1) {
    const char = body[index]
    if (char === '\\') {
      current += char + (body[index + 1] ?? '')
      index += 1
      continue
    }
    if (char === '{') depth += 1
    if (char === '}') depth -= 1
    if (char === ',' && depth === 0) {
      parts.push(current)
      current = ''
      continue
    }
    current += char
  }

  parts.push(current)
  return parts
}

/** Translate one pattern into a regular-expression fragment. */
function translate(pattern: string): string {
  let source = ''
  let index = 0

  while (index < pattern.length) {
    const char = pattern[index]

    if (char === '*') {
      let stars = 0
      while (pattern[index] === '*') {
        stars += 1
        index += 1
      }
      if (stars >= 2) {
        if (pattern[index] === '/') {
          // `**/` matches zero or more complete path segments.
          source += '(?:[^/]+/)*'
          index += 1
        } else {
          source += '.*'
        }
      } else {
        source += '[^/]*'
      }
      continue
    }

    if (char === '?') {
      source += '[^/]'
      index += 1
      continue
    }

    if (char === '[') {
      let cursor = index + 1
      let negated = false
      if (pattern[cursor] === '!' || pattern[cursor] === '^') {
        negated = true
        cursor += 1
      }
      let body = ''
      let closed = false
      if (pattern[cursor] === ']') {
        // A `]` straight after the opening bracket is a literal.
        body += '\\]'
        cursor += 1
      }
      while (cursor < pattern.length) {
        const current = pattern[cursor]
        if (current === ']') {
          closed = true
          cursor += 1
          break
        }
        if (current === '\\') {
          body += '\\\\'
          cursor += 2
          continue
        }
        if (current === '^') {
          body += '\\^'
          cursor += 1
          continue
        }
        body += current
        cursor += 1
      }
      if (!closed) {
        // Unterminated class: treat the bracket as a literal character.
        source += '\\['
        index += 1
        continue
      }
      source += `[${negated ? '^' : ''}${body}]`
      index = cursor
      continue
    }

    if (char === '{') {
      const close = findClosingBrace(pattern, index)
      if (close > 0) {
        const alternatives = splitAlternatives(pattern.slice(index + 1, close))
        source += `(?:${alternatives.map((part) => translate(part)).join('|')})`
        index = close + 1
        continue
      }
      source += '\\{'
      index += 1
      continue
    }

    if (char === '\\') {
      index += 1
      if (index < pattern.length) {
        source += escapeRegExp(pattern[index])
        index += 1
      }
      continue
    }

    source += escapeRegExp(char)
    index += 1
  }

  return source
}

/**
 * Compile a glob pattern into an anchored regular expression.
 *
 * Exposed so the UI can explain exactly what a pattern does, and so the
 * behaviour can be unit-tested without touching the DOM.
 */
export function globToRegExp(pattern: string, options: GlobOptions = {}): RegExp {
  const caseSensitive = options.caseSensitive ?? true
  return new RegExp(`^${translate(pattern)}$`, caseSensitive ? '' : 'i')
}

/** Normalise a path so Windows separators behave like `/`. */
export function normalisePath(value: string): string {
  return value.trim().replace(/\\/g, '/').replace(/\/{2,}/g, '/')
}

/**
 * Test a file name (or path) against a glob pattern.
 *
 * By default only the last path segment is considered, which is what people
 * mean when they type `*.jpg`. Set `matchFullPath` to test the whole path.
 */
export function matchesGlob(name: string, pattern: string, options: GlobOptions = {}): boolean {
  const regex = globToRegExp(pattern, options)
  const candidate = options.matchFullPath
    ? normalisePath(name)
    : normalisePath(name).split('/').filter(Boolean).pop() ?? ''
  return regex.test(candidate)
}

/**
 * Evaluate a whole list of names against one pattern and report the result of
 * each, so the UI can show which ones match and which ones do not.
 */
export interface GlobMatchResult {
  name: string
  matched: boolean
}

export function evaluateGlob(
  names: string[],
  pattern: string,
  options: GlobOptions = {},
): GlobMatchResult[] {
  const regex = globToRegExp(pattern, options)
  return names
    .map((raw) => raw.trim())
    .filter((raw) => raw.length > 0)
    .map((name) => {
      const candidate = options.matchFullPath
        ? normalisePath(name)
        : normalisePath(name).split('/').filter(Boolean).pop() ?? ''
      return { name, matched: regex.test(candidate) }
    })
}

/** Human-readable cheat sheet rendered under the pattern input. */
export const GLOB_SYNTAX_HELP: { token: string; meaning: string }[] = [
  { token: '*', meaning: 'any characters inside one folder level' },
  { token: '**', meaning: 'any number of folder levels' },
  { token: '?', meaning: 'exactly one character' },
  { token: '[abc]', meaning: 'one character from the set' },
  { token: '[a-z]', meaning: 'one character from the range' },
  { token: '[!abc]', meaning: 'one character not in the set' },
  { token: '{ts,tsx}', meaning: 'one of the listed alternatives' },
  { token: '\\*', meaning: 'a literal asterisk' },
]
