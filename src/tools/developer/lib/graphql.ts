/**
 * GraphQL formatting.
 *
 * GraphQL is a fully bracketed language — every construct is delimited by
 * `{}`, `()` or `[]` — so a document can be re-printed from its token stream
 * without building a full syntax tree. The formatter uses that to produce
 * consistent indentation, and the same pass counts the operations, fields,
 * variables and fragments in the document.
 */

export type GraphqlTokenKind = 'name' | 'number' | 'string' | 'comment' | 'punct'

export interface GraphqlToken {
  kind: GraphqlTokenKind
  value: string
}

export interface GraphqlStats {
  operations: number
  operationNames: string[]
  fields: number
  fragments: number
  variables: string[]
}

export interface GraphqlFormatResult {
  text: string
  stats: GraphqlStats
  error: string | null
}

const PUNCTUATORS = new Set(['!', '$', '&', '(', ')', ':', '=', '@', '[', ']', '{', '}', '|', ','])

/** Keywords that introduce a definition at the top level of a document. */
const DEFINITION_KEYWORDS = new Set([
  'query',
  'mutation',
  'subscription',
  'fragment',
  'type',
  'interface',
  'union',
  'enum',
  'input',
  'scalar',
  'schema',
  'directive',
  'extend',
])

/** Keywords that introduce an operation. */
const OPERATION_KEYWORDS = new Set(['query', 'mutation', 'subscription'])

/** Split a document into tokens. */
export function tokenizeGraphql(source: string): GraphqlToken[] {
  const tokens: GraphqlToken[] = []
  let i = 0

  while (i < source.length) {
    const ch = source[i]

    if (/\s/.test(ch)) {
      i++
      continue
    }

    if (ch === '#') {
      const end = source.indexOf('\n', i)
      const stop = end === -1 ? source.length : end
      tokens.push({ kind: 'comment', value: source.slice(i, stop).trimEnd() })
      i = stop
      continue
    }

    if (ch === '"') {
      if (source.startsWith('"""', i)) {
        const end = source.indexOf('"""', i + 3)
        const stop = end === -1 ? source.length : end + 3
        tokens.push({ kind: 'string', value: source.slice(i, stop) })
        i = stop
        continue
      }
      let j = i + 1
      while (j < source.length) {
        if (source[j] === '\\') {
          j += 2
          continue
        }
        if (source[j] === '"' || source[j] === '\n') break
        j++
      }
      tokens.push({ kind: 'string', value: source.slice(i, Math.min(j + 1, source.length)) })
      i = Math.min(j + 1, source.length)
      continue
    }

    if (ch === '.' && source.startsWith('...', i)) {
      tokens.push({ kind: 'punct', value: '...' })
      i += 3
      continue
    }

    if (PUNCTUATORS.has(ch)) {
      tokens.push({ kind: 'punct', value: ch })
      i++
      continue
    }

    if (/[-0-9]/.test(ch)) {
      const match = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(source.slice(i))
      if (match) {
        tokens.push({ kind: 'number', value: match[0] })
        i += match[0].length
        continue
      }
    }

    if (/[_A-Za-z]/.test(ch)) {
      const match = /^[_A-Za-z][_0-9A-Za-z]*/.exec(source.slice(i))
      if (match) {
        tokens.push({ kind: 'name', value: match[0] })
        i += match[0].length
        continue
      }
    }

    throw new Error(`Unexpected character "${ch}" at position ${i}.`)
  }

  return tokens
}

type ContextKind = 'brace' | 'paren' | 'bracket' | 'value'

interface Context {
  kind: ContextKind
}

/**
 * Re-print a GraphQL document with consistent indentation.
 *
 * Returns the formatted text together with the counts the stats panel shows.
 */
export function formatGraphql(source: string): GraphqlFormatResult {
  let tokens: GraphqlToken[]
  try {
    tokens = tokenizeGraphql(source)
  } catch (error) {
    return {
      text: '',
      stats: emptyStats(),
      error: error instanceof Error ? error.message : 'The document could not be read.',
    }
  }

  if (tokens.filter((token) => token.kind !== 'comment').length === 0) {
    return { text: '', stats: emptyStats(), error: 'The document is empty.' }
  }

  const lines: string[] = []
  let current = ''
  let indent = 0
  let spaceNext = false
  let forceBreak = false

  const stack: Context[] = []
  let last: GraphqlToken | null = null

  // Definition bookkeeping, used for the blank line between definitions.
  let boundary = true
  let definitionKeyword: string | null = null
  let statement: 'scalar' | 'union' | 'directive' | null = null
  let expectScalarName = false
  let unionEqualsSeen = false
  let directiveOnSeen = false

  const stats: GraphqlStats = {
    operations: 0,
    operationNames: [],
    fields: 0,
    fragments: 0,
    variables: [],
  }

  const write = (text: string): void => {
    if (spaceNext && current !== '') current += ' '
    current += text
    spaceNext = true
  }

  const newline = (): void => {
    if (current.trim() !== '') lines.push(current.replace(/\s+$/, ''))
    current = ''
    spaceNext = false
  }

  const blankLine = (): void => {
    newline()
    if (lines.length > 0 && lines[lines.length - 1] !== '') lines.push('')
  }

  const atTopLevel = (): boolean => stack.length === 0
  const innermost = (): Context | null => (stack.length > 0 ? stack[stack.length - 1] : null)

  /** Should the current token start a new line? */
  const shouldBreak = (token: GraphqlToken): boolean => {
    if (forceBreak) return true
    if (!last) return false
    const context = innermost()
    if (context && context.kind === 'brace') {
      // Inside a selection set or an SDL block a name starts a new entry,
      // unless it is a type reference or the type of an inline fragment.
      if (token.kind !== 'name' && token.value !== '...') return false
      if (last.value === ':' || last.value === '...') return false
      if (last.kind === 'name' && last.value === 'on') return false
      return last.kind === 'name' || ['!', ']', '}', ')'].includes(last.value)
    }
    return false
  }

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]
    const next = tokens[index + 1] ?? null

    if (token.kind === 'comment') {
      newline()
      current = ' '.repeat(indent * 2) + token.value
      newline()
      forceBreak = true
      last = null
      continue
    }

    if (token.kind === 'punct') {
      switch (token.value) {
        case '{': {
          const context = innermost()
          const isValue = context !== null && (context.kind === 'paren' || context.kind === 'bracket')
          write('{')
          if (isValue) {
            // An input object inside an argument stays on one line.
            spaceNext = false
            stack.push({ kind: 'value' })
          } else {
            if (atTopLevel() && definitionKeyword === null) {
              // An anonymous operation: `{ field }`.
              stats.operations++
            }
            newline()
            indent++
            current = ' '.repeat(indent * 2)
            stack.push({ kind: 'brace' })
            spaceNext = false
          }
          break
        }
        case '}': {
          const context = stack.pop()
          if (context && context.kind === 'value') {
            spaceNext = false
            write('}')
            spaceNext = true
          } else {
            if (indent > 0) indent--
            newline()
            current = ' '.repeat(indent * 2) + '}'
            spaceNext = false
            if (atTopLevel()) {
              boundary = true
              definitionKeyword = null
              statement = null
            }
          }
          break
        }
        case '(': {
          spaceNext = false
          write('(')
          spaceNext = false
          stack.push({ kind: 'paren' })
          break
        }
        case ')': {
          stack.pop()
          spaceNext = false
          write(')')
          spaceNext = true
          break
        }
        case '[': {
          write('[')
          spaceNext = false
          stack.push({ kind: 'bracket' })
          break
        }
        case ']': {
          stack.pop()
          spaceNext = false
          write(']')
          spaceNext = false
          break
        }
        case ':': {
          spaceNext = false
          write(':')
          spaceNext = true
          break
        }
        case '=': {
          write('=')
          spaceNext = true
          if (statement === 'union') unionEqualsSeen = true
          break
        }
        case '!': {
          spaceNext = false
          write('!')
          spaceNext = true
          break
        }
        case ',': {
          spaceNext = false
          write(',')
          spaceNext = true
          break
        }
        case '@': {
          spaceNext = true
          write('@')
          spaceNext = false
          break
        }
        case '$': {
          write('$')
          spaceNext = false
          if (next && next.kind === 'name' && !stats.variables.includes(next.value)) {
            stats.variables.push(next.value)
          }
          break
        }
        case '&': {
          write('&')
          spaceNext = true
          break
        }
        case '|': {
          write('|')
          spaceNext = true
          break
        }
        case '...': {
          if (shouldBreak(token)) {
            newline()
            current = ' '.repeat(indent * 2)
          }
          write('...')
          spaceNext = true
          break
        }
        default: {
          write(token.value)
          break
        }
      }
      last = token
      forceBreak = false
      continue
    }

    // A definition keyword at the top level starts a new definition.
    if (token.kind === 'name' && atTopLevel() && DEFINITION_KEYWORDS.has(token.value)) {
      if (boundary) blankLine()
      boundary = false
      definitionKeyword = token.value

      if (OPERATION_KEYWORDS.has(token.value)) {
        stats.operations++
        const following = next && next.kind === 'name' ? next.value : null
        if (following) stats.operationNames.push(following)
        statement = null
      } else if (token.value === 'fragment') {
        stats.fragments++
        statement = null
      } else if (token.value === 'scalar') {
        statement = 'scalar'
        expectScalarName = true
      } else if (token.value === 'union') {
        statement = 'union'
        unionEqualsSeen = false
      } else if (token.value === 'directive') {
        statement = 'directive'
        directiveOnSeen = false
      } else {
        statement = null
      }
    }

    if (shouldBreak(token)) {
      newline()
      current = ' '.repeat(indent * 2)
    }

    const context = innermost()
    if (
      context &&
      context.kind === 'brace' &&
      token.kind === 'name' &&
      !(last && (last.value === ':' || (last.kind === 'name' && last.value === 'on')))
    ) {
      stats.fields++
    }

    write(token.value)

    // Track the completion of a statement-style definition.
    if (statement && atTopLevel()) {
      if (statement === 'scalar' && expectScalarName && token.kind === 'name') {
        expectScalarName = false
        boundary = true
        statement = null
      } else if (statement === 'union' && unionEqualsSeen && token.kind === 'name') {
        if (!next || next.value !== '|') {
          boundary = true
          statement = null
        }
      } else if (statement === 'directive') {
        if (token.kind === 'name' && token.value === 'on') {
          directiveOnSeen = true
        } else if (directiveOnSeen && token.kind === 'name') {
          if (!next || next.value !== '|') {
            boundary = true
            statement = null
          }
        }
      }
    }

    last = token
    forceBreak = false
  }

  if (stack.length > 0) {
    return {
      text: '',
      stats: emptyStats(),
      error: 'The document has an unclosed bracket, so it cannot be formatted.',
    }
  }

  newline()
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()

  return { text: lines.join('\n'), stats, error: null }
}

function emptyStats(): GraphqlStats {
  return {
    operations: 0,
    operationNames: [],
    fields: 0,
    fragments: 0,
    variables: [],
  }
}
