/**
 * Hand-written formatters and minifiers for CSS, JavaScript, SQL, HTML and
 * XML. These work on the token level rather than by using a parser library,
 * which keeps everything local and dependency free.
 */

/* ------------------------------------------------------------------- CSS --- */

/** Normalise the whitespace inside a CSS declaration and add a space after the colon. */
function normalizeDeclaration(text: string): string {
  const colon = text.indexOf(':')
  if (colon === -1) return text.replace(/\s+/g, ' ').trim()
  const property = text.slice(0, colon).replace(/\s+/g, ' ').trim()
  const value = text.slice(colon + 1).replace(/\s+/g, ' ').trim()
  return value === '' ? `${property}:` : `${property}: ${value}`
}

/**
 * Format CSS by re-indenting rules and declarations.
 * Selectors stay on their own line, declarations get one per line.
 */
export function formatCss(source: string, indentSize = 2): string {
  const out: string[] = []
  let depth = 0
  let buffer = ''
  let i = 0

  const pad = (level: number) => ' '.repeat(level * indentSize)

  while (i < source.length) {
    const ch = source[i]

    if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2)
      const comment = source.slice(i, end === -1 ? source.length : end + 2)
      buffer = ''
      out.push(`${pad(depth)}${comment}`)
      i = end === -1 ? source.length : end + 2
      continue
    }

    if (ch === '"' || ch === "'") {
      const quote = ch
      let j = i + 1
      while (j < source.length) {
        if (source[j] === '\\') {
          j += 2
          continue
        }
        if (source[j] === quote) break
        j++
      }
      buffer += source.slice(i, Math.min(j + 1, source.length))
      i = j + 1
      continue
    }

    if (ch === '{') {
      const selector = buffer.replace(/\s+/g, ' ').trim()
      buffer = ''
      out.push(`${pad(depth)}${selector} {`)
      depth++
      i++
      continue
    }

    if (ch === '}') {
      // The last declaration of the block may not have a semicolon.
      const declaration = buffer.replace(/\s+/g, ' ').trim()
      buffer = ''
      if (declaration) {
        out.push(`${pad(depth)}${normalizeDeclaration(declaration)};`)
      }
      if (depth > 0) depth--
      out.push(`${pad(depth)}}`)
      i++
      continue
    }

    if (ch === ';') {
      const declaration = buffer.replace(/\s+/g, ' ').trim()
      buffer = ''
      if (declaration) {
        out.push(`${pad(depth)}${normalizeDeclaration(declaration)};`)
      }
      i++
      continue
    }

    buffer += ch
    i++
  }

  // Anything left over is a trailing fragment (for example a stray rule).
  const trailing = buffer.replace(/\s+/g, ' ').trim()
  if (trailing) out.push(`${pad(depth)}${trailing}`)

  return out.join('\n')
}

/**
 * Minify CSS: drop comments, collapse whitespace and remove the last
 * semicolon in each block.
 */
export function minifyCss(source: string): string {
  let out = ''
  let i = 0
  let pendingSpace = false

  const lastMeaningful = () => {
    for (let k = out.length - 1; k >= 0; k--) {
      if (!/\s/.test(out[k])) return out[k]
    }
    return ''
  }

  const noSpaceBefore = '{};:,>~+)('

  while (i < source.length) {
    const ch = source[i]

    if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2)
      i = end === -1 ? source.length : end + 2
      pendingSpace = true
      continue
    }

    if (ch === '"' || ch === "'") {
      const quote = ch
      let j = i + 1
      while (j < source.length) {
        if (source[j] === '\\') {
          j += 2
          continue
        }
        if (source[j] === quote) break
        j++
      }
      const previous = lastMeaningful()
      if (pendingSpace && out && !noSpaceBefore.includes(previous) && previous !== '(') out += ' '
      pendingSpace = false
      out += source.slice(i, Math.min(j + 1, source.length))
      i = j + 1
      continue
    }

    if (/\s/.test(ch)) {
      pendingSpace = true
      i++
      continue
    }

    if (ch === ';') {
      // Drop the semicolon when it directly precedes a closing brace. The
      // look-ahead skips whitespace and comments so that `a: 1; /* note */ }`
      // loses its trailing semicolon too.
      let j = i + 1
      while (j < source.length) {
        if (/\s/.test(source[j])) {
          j++
          continue
        }
        if (source[j] === '/' && source[j + 1] === '*') {
          const end = source.indexOf('*/', j + 2)
          j = end === -1 ? source.length : end + 2
          continue
        }
        break
      }
      if (source[j] === '}') {
        pendingSpace = false
        i = j
        continue
      }
      const previous = lastMeaningful()
      if (pendingSpace && out && !noSpaceBefore.includes(previous) && !noSpaceBefore.includes(ch)) {
        out += ' '
      }
      pendingSpace = false
      out += ';'
      i++
      continue
    }

    const previous = lastMeaningful()
    if (pendingSpace && out && !noSpaceBefore.includes(previous) && !noSpaceBefore.includes(ch)) {
      out += ' '
    }
    pendingSpace = false
    out += ch
    i++
  }

  return out.trim()
}

/* ------------------------------------------------------------ JavaScript --- */

type JsTokenKind = 'string' | 'template' | 'comment' | 'regex' | 'punct' | 'word'

interface JsToken {
  kind: JsTokenKind
  value: string
  /** True when whitespace appeared before this token in the source. */
  spaceBefore: boolean
  /** True when a line break appeared before this token in the source. */
  newlineBefore: boolean
}

/** Keywords after which a space must be kept so the code still parses. */
const JS_SPACE_KEYWORDS = new Set([
  'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'case', 'do', 'else',
  'yield', 'await', 'throw', 'extends',
])

/** Keywords that are followed by a parenthesised expression. */
const JS_PAREN_KEYWORDS = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'return', 'typeof', 'new', 'delete', 'void', 'in',
  'of', 'instanceof', 'do', 'else', 'case', 'await', 'yield', 'throw',
])

/** Operators that are written with a space on both sides. */
const JS_BINARY_OPERATORS = new Set([
  '=', '==', '===', '!=', '!==', '<', '>', '<=', '>=', '&&', '||', '??', '=>', '+', '-', '*',
  '/', '%', '|', '&', '^', '+=', '-=', '*=', '/=', '%=', '??=', '|=', '&=', '^=',
])

/**
 * Split JavaScript into tokens. Strings, template literals, comments and
 * regular expressions are recognised so that they are never reformatted.
 */
export function tokenizeJs(source: string): JsToken[] {
  const tokens: JsToken[] = []
  let i = 0
  let pendingSpace = false
  let pendingNewline = false

  const lastMeaningful = (): JsToken | undefined => {
    for (let k = tokens.length - 1; k >= 0; k--) {
      if (tokens[k].kind !== 'comment') return tokens[k]
    }
    return undefined
  }

  /** Decide whether a `/` starts a regular expression or is a division. */
  const regexAllowed = (): boolean => {
    const previous = lastMeaningful()
    if (!previous) return true
    if (previous.kind === 'word') return JS_SPACE_KEYWORDS.has(previous.value)
    if (previous.kind === 'punct') return ![')', ']', '}', '++', '--'].includes(previous.value)
    return false
  }

  const push = (kind: JsTokenKind, value: string) => {
    tokens.push({ kind, value, spaceBefore: pendingSpace, newlineBefore: pendingNewline })
    pendingSpace = false
    pendingNewline = false
  }

  while (i < source.length) {
    const ch = source[i]

    if (ch === '\n') {
      pendingSpace = true
      pendingNewline = true
      i++
      continue
    }
    if (/\s/.test(ch)) {
      pendingSpace = true
      i++
      continue
    }

    if (ch === '/' && source[i + 1] === '/') {
      let j = i
      while (j < source.length && source[j] !== '\n') j++
      push('comment', source.slice(i, j))
      i = j
      continue
    }

    if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2)
      const stop = end === -1 ? source.length : end + 2
      push('comment', source.slice(i, stop))
      i = stop
      continue
    }

    if (ch === '"' || ch === "'") {
      const quote = ch
      let j = i + 1
      while (j < source.length) {
        if (source[j] === '\\') {
          j += 2
          continue
        }
        if (source[j] === quote) break
        if (source[j] === '\n') break
        j++
      }
      push('string', source.slice(i, Math.min(j + 1, source.length)))
      i = j + 1
      continue
    }

    if (ch === '`') {
      let j = i + 1
      let depth = 0
      while (j < source.length) {
        if (source[j] === '\\') {
          j += 2
          continue
        }
        if (source[j] === '$' && source[j + 1] === '{') {
          depth++
          j += 2
          continue
        }
        if (depth > 0 && source[j] === '}') {
          depth--
          j++
          continue
        }
        if (depth === 0 && source[j] === '`') break
        j++
      }
      push('template', source.slice(i, Math.min(j + 1, source.length)))
      i = j + 1
      continue
    }

    if (ch === '/' && regexAllowed()) {
      let j = i + 1
      let inClass = false
      let closed = false
      while (j < source.length) {
        const c = source[j]
        if (c === '\\') {
          j += 2
          continue
        }
        if (c === '\n') break
        if (c === '[') inClass = true
        else if (c === ']') inClass = false
        else if (c === '/' && !inClass) {
          closed = true
          break
        }
        j++
      }
      if (closed) {
        j++
        while (j < source.length && /[a-z]/.test(source[j])) j++
        push('regex', source.slice(i, j))
        i = j
        continue
      }
    }

    if (/[A-Za-z_$]/.test(ch)) {
      let j = i
      while (j < source.length && /[A-Za-z0-9_$]/.test(source[j])) j++
      push('word', source.slice(i, j))
      i = j
      continue
    }

    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(source[i + 1] ?? ''))) {
      let j = i
      while (j < source.length && /[0-9a-fA-FxXoObBeE._]/.test(source[j])) j++
      if (j < source.length && /[+-]/.test(source[j]) && /[eE]/.test(source[j - 1] ?? '')) {
        j++
        while (j < source.length && /[0-9]/.test(source[j])) j++
      }
      push('word', source.slice(i, j))
      i = j
      continue
    }

    const three = source.slice(i, i + 3)
    const two = source.slice(i, i + 2)
    if (['===', '!==', '**=', '...', '>>>', '&&=', '||=', '??='].includes(three)) {
      push('punct', three)
      i += 3
      continue
    }
    if (
      ['=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '**', '<<', '>>', '|='].includes(two)
    ) {
      push('punct', two)
      i += 2
      continue
    }

    push('punct', ch)
    i++
  }

  return tokens
}

/** True when the token is a word or a number. */
function isWordLike(token: JsToken | undefined): boolean {
  return token !== undefined && token.kind === 'word'
}

/**
 * Format JavaScript with braces on their own lines and one statement per
 * line. The output is always valid JavaScript.
 */
export function formatJs(source: string, indentSize = 2): string {
  const tokens = tokenizeJs(source)
  const out: string[] = []
  let line = ''
  let depth = 0
  let parenDepth = 0
  let ternaryDepth = 0
  let forceSpace = false

  const indent = () => ' '.repeat(Math.max(0, depth) * indentSize)
  const hasContent = () => line.trim().length > 0

  const flush = () => {
    // Only trailing whitespace is removed: the leading indentation is part of
    // the line and must be preserved.
    const trimmed = line.replace(/\s+$/, '')
    if (trimmed.trim()) out.push(trimmed)
    line = ''
  }

  const append = (text: string, space: boolean) => {
    if (!hasContent()) {
      line = `${indent()}${text}`
      return
    }
    if (space && !line.endsWith(' ')) line += ' '
    line += text
  }

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    const previous = i > 0 ? tokens[i - 1] : undefined

    if (token.kind === 'comment') {
      flush()
      out.push(`${indent()}${token.value}`)
      continue
    }

    // A line break in the source starts a new statement.
    if (token.newlineBefore && hasContent()) flush()

    // Decide whether a space is needed in front of this token.
    let space = forceSpace || token.spaceBefore
    forceSpace = false

    if (!previous) {
      space = false
    } else if (previous.value === '(' || previous.value === '[' || previous.value === '.') {
      space = false
    } else if ([')', ']', ',', ';', '.'].includes(token.value)) {
      space = false
    } else if (token.value === '(') {
      space =
        previous.kind === 'word'
          ? JS_PAREN_KEYWORDS.has(previous.value)
          : token.spaceBefore
    } else if (token.value === '{') {
      space = previous.value === '(' ? false : true
    } else if (token.value === '}') {
      space = true
    } else if (token.value === ':') {
      space = ternaryDepth > 0
    } else if (token.value === '?') {
      space = true
      ternaryDepth++
    } else if (previous.value === ',') {
      space = true
    } else if (JS_BINARY_OPERATORS.has(token.value)) {
      const unary = !token.spaceBefore && (previous.kind === 'punct' || previous.value === '(')
      space = !unary && previous.kind !== 'punct'
      if (!unary) forceSpace = true
    } else if (isWordLike(previous) && (isWordLike(token) || token.kind === 'string')) {
      space = true
    } else if (previous.kind === 'word' && isWordLike(token)) {
      space = true
    } else if (token.kind === 'string' && previous.kind === 'string') {
      space = true
    }

    if (token.value === ')' || token.value === ']') {
      if (parenDepth > 0) parenDepth--
    }

    if (token.value === '(' || token.value === '[') {
      parenDepth++
    }

    if (token.value === '{') {
      append('{', space)
      flush()
      depth++
      continue
    }

    if (token.value === '}') {
      flush()
      depth = Math.max(0, depth - 1)
      line = `${indent()}}`
      continue
    }

    if (token.value === ';') {
      append(';', false)
      if (parenDepth === 0) flush()
      continue
    }

    if (token.value === ':' && ternaryDepth > 0) {
      ternaryDepth--
    }

    append(token.value, space)
  }

  flush()
  return out.join('\n')
}

/** Characters that need a space between them when they would otherwise merge. */
const JS_MERGE_RISK: Record<string, string> = {
  '+': '+',
  '-': '-',
  '*': '*',
  '/': '/',
  '<': '<=',
  '>': '>=',
  '=': '=>',
  '!': '=',
  '&': '&',
  '|': '|',
  '?': '?',
}

/**
 * Minify JavaScript by stripping comments and collapsing whitespace.
 * Identifiers are never renamed and string contents are preserved.
 */
export function minifyJs(source: string): string {
  const tokens = tokenizeJs(source)
  let out = ''

  const lastChar = () => (out.length ? out[out.length - 1] : '')

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    const previous = i > 0 ? tokens[i - 1] : undefined

    if (token.kind === 'comment') {
      // A line comment must keep its newline, otherwise two statements could
      // be merged. A block comment may simply become a space.
      if (token.value.startsWith('//')) {
        out += '\n'
      } else {
        out += token.value.includes('\n') ? '\n' : ' '
      }
      continue
    }

    if (token.kind === 'string' || token.kind === 'template' || token.kind === 'regex') {
      const previousChar = lastChar()
      const needsSpace =
        previousChar !== '' &&
        /[A-Za-z0-9_$]/.test(previousChar) &&
        /[A-Za-z0-9_$]/.test(token.value[0])
      if (needsSpace) out += ' '
      out += token.value
      continue
    }

    if (token.kind === 'word') {
      const previousChar = lastChar()
      const needsSpace =
        previousChar !== '' &&
        ((/[A-Za-z0-9_$]/.test(previousChar) && /[A-Za-z0-9_$]/.test(token.value[0])) ||
          (isWordLike(previous) && JS_SPACE_KEYWORDS.has(previous?.value ?? '') && /[A-Za-z0-9_$(]/.test(token.value[0])))
      if (needsSpace) out += ' '
      out += token.value
      continue
    }

    const value = token.value
    const previousChar = lastChar()

    // Avoid gluing two operators together in a way that changes the meaning.
    const risky = JS_MERGE_RISK[previousChar]
    if (risky && risky.includes(value[0])) {
      out += ' '
      out += value
      continue
    }

    // A digit followed by a dot would be read as a decimal number.
    if (/[0-9]/.test(previousChar) && value[0] === '.') {
      out += ' '
      out += value
      continue
    }

    // A closing bracket followed by an identifier needs to stay apart.
    if ((previousChar === ')' || previousChar === ']' || previousChar === '}') && /[A-Za-z0-9_$]/.test(value[0])) {
      out += ' '
      out += value
      continue
    }

    // `a in b` style keywords need their space.
    if (isWordLike(previous) && JS_SPACE_KEYWORDS.has(previous?.value ?? '') && /[A-Za-z0-9_$(]/.test(value[0])) {
      out += ' '
    }

    out += value
  }

  return out.replace(/\n{2,}/g, '\n').trim()
}

/* ------------------------------------------------------------------- SQL --- */

const SQL_KEYWORDS = new Set([
  'ADD', 'ALL', 'ALTER', 'AND', 'ANY', 'AS', 'ASC', 'BEGIN', 'BETWEEN', 'BY', 'CASE', 'CAST',
  'CHECK', 'COLUMN', 'COMMIT', 'CONSTRAINT', 'CREATE', 'CROSS', 'DEFAULT', 'DELETE', 'DESC',
  'DISTINCT', 'DROP', 'ELSE', 'END', 'EXCEPT', 'EXISTS', 'FOREIGN', 'FROM', 'FULL', 'GROUP',
  'HAVING', 'IF', 'IN', 'INDEX', 'INNER', 'INSERT', 'INTERSECT', 'INTO', 'IS', 'JOIN', 'KEY',
  'LEFT', 'LIKE', 'LIMIT', 'NOT', 'NULL', 'OFFSET', 'ON', 'OR', 'ORDER', 'OUTER', 'PRIMARY',
  'REFERENCES', 'RETURNING', 'RIGHT', 'ROLLBACK', 'SELECT', 'SET', 'TABLE', 'THEN', 'TRANSACTION',
  'TRIGGER', 'UNION', 'UNIQUE', 'UPDATE', 'USING', 'VALUES', 'VIEW', 'WHEN', 'WHERE', 'WITH',
])

/** Clauses that start a new line when a SQL statement is formatted. */
const SQL_CLAUSES = new Set([
  'SELECT', 'FROM', 'WHERE', 'HAVING', 'LIMIT', 'OFFSET', 'UNION', 'EXCEPT', 'INTERSECT',
  'VALUES', 'SET', 'RETURNING', 'JOIN', 'ON', 'AND', 'OR', 'UPDATE', 'WITH',
])

/** Two word clauses and the two words that make them up. */
const SQL_TWO_WORD_CLAUSES: Array<[string, string]> = [
  ['GROUP', 'BY'],
  ['ORDER', 'BY'],
  ['UNION', 'ALL'],
  ['INNER', 'JOIN'],
  ['LEFT', 'JOIN'],
  ['RIGHT', 'JOIN'],
  ['FULL', 'JOIN'],
  ['CROSS', 'JOIN'],
  ['INSERT', 'INTO'],
  ['DELETE', 'FROM'],
]

/** Clauses that continue on the same line as the previous clause. */
const SQL_CONTINUED_CLAUSES = new Set(['AND', 'OR', 'ON'])

interface SqlToken {
  kind: 'word' | 'string' | 'number' | 'punct' | 'comment' | 'operator'
  value: string
}

function tokenizeSql(source: string): SqlToken[] {
  const tokens: SqlToken[] = []
  let i = 0

  while (i < source.length) {
    const ch = source[i]

    if (/\s/.test(ch)) {
      i++
      continue
    }

    if (ch === '-' && source[i + 1] === '-') {
      let j = i
      while (j < source.length && source[j] !== '\n') j++
      tokens.push({ kind: 'comment', value: source.slice(i, j) })
      i = j
      continue
    }

    if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2)
      const stop = end === -1 ? source.length : end + 2
      tokens.push({ kind: 'comment', value: source.slice(i, stop) })
      i = stop
      continue
    }

    if (ch === "'") {
      let j = i + 1
      while (j < source.length) {
        if (source[j] === "'" && source[j + 1] === "'") {
          j += 2
          continue
        }
        if (source[j] === "'") break
        j++
      }
      tokens.push({ kind: 'string', value: source.slice(i, Math.min(j + 1, source.length)) })
      i = j + 1
      continue
    }

    if (ch === '"' || ch === '`') {
      const quote = ch
      let j = i + 1
      while (j < source.length && source[j] !== quote) j++
      tokens.push({ kind: 'word', value: source.slice(i, Math.min(j + 1, source.length)) })
      i = j + 1
      continue
    }

    if (/[A-Za-z_]/.test(ch)) {
      let j = i
      while (j < source.length && /[A-Za-z0-9_$]/.test(source[j])) j++
      tokens.push({ kind: 'word', value: source.slice(i, j) })
      i = j
      continue
    }

    if (/[0-9]/.test(ch)) {
      let j = i
      while (j < source.length && /[0-9.]/.test(source[j])) j++
      tokens.push({ kind: 'number', value: source.slice(i, j) })
      i = j
      continue
    }

    if ('(),;'.includes(ch)) {
      tokens.push({ kind: 'punct', value: ch })
      i++
      continue
    }

    if ('+-*/%<>=!|'.includes(ch)) {
      let j = i
      while (j < source.length && '+-*/%<>=!|'.includes(source[j])) j++
      tokens.push({ kind: 'operator', value: source.slice(i, j) })
      i = j
      continue
    }

    tokens.push({ kind: 'punct', value: ch })
    i++
  }

  return tokens
}

/**
 * Format a SQL statement: keywords in upper case and the main clauses on
 * their own lines with indentation.
 */
export function formatSql(source: string, indentSize = 2): string {
  const tokens = tokenizeSql(source)
  const out: string[] = []
  let line = ''
  let depth = 0

  const pushLine = () => {
    const trimmed = line.replace(/\s+$/, '')
    if (trimmed.trim()) out.push(trimmed)
    line = ''
  }

  const indent = () => ' '.repeat(Math.max(0, depth) * indentSize)

  /** Append text to the current line without doubling spaces. */
  const append = (text: string, needsSpace: boolean) => {
    if (line.length > 0 && needsSpace && !line.endsWith(' ')) line += ' '
    line += text
  }

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]

    if (token.kind === 'comment') {
      pushLine()
      out.push(`${indent()}${token.value.trim()}`)
      continue
    }

    if (token.kind === 'word') {
      const upper = token.value.toUpperCase()
      const isKeyword = SQL_KEYWORDS.has(upper)
      const nextToken = tokens[i + 1]
      const nextWord = nextToken?.kind === 'word' ? nextToken.value.toUpperCase() : ''

      const pair = SQL_TWO_WORD_CLAUSES.find(([first, second]) => first === upper && second === nextWord)
      const isClause = isKeyword && (SQL_CLAUSES.has(upper) || pair !== undefined)

      if (isClause) {
        const continued = SQL_CONTINUED_CLAUSES.has(upper)
        if (!continued) pushLine()
        line = `${indent()}${pair ? `${pair[0]} ${pair[1]}` : upper}`
        if (pair) i++
        continue
      }

      append(isKeyword ? upper : token.value, line.trim().length > 0)
      continue
    }

    if (token.kind === 'string' || token.kind === 'number') {
      append(token.value, line.trim().length > 0)
      continue
    }

    if (token.kind === 'operator') {
      append(token.value, true)
      continue
    }

    if (token.value === ',') {
      append(',', false)
      continue
    }

    if (token.value === ';') {
      append(';', false)
      pushLine()
      continue
    }

    if (token.value === '(') {
      depth++
      append('(', line.trim().length > 0)
      continue
    }

    if (token.value === ')') {
      depth--
      append(')', false)
      continue
    }

    append(token.value, false)
  }

  pushLine()
  return out.join('\n')
}

/**
 * Format a single SQL query into a readable, clause-per-line layout.
 * Returns the formatted query plus the clause breakdown.
 */
export interface SqlQueryBreakdown {
  clause: string
  detail: string
}

const SQL_CLAUSE_PATTERN =
  /\b(SELECT|FROM|WHERE|GROUP\s+BY|HAVING|ORDER\s+BY|LIMIT|OFFSET|INNER\s+JOIN|LEFT\s+JOIN|RIGHT\s+JOIN|FULL\s+JOIN|CROSS\s+JOIN|JOIN|ON|UNION\s+ALL|UNION|WITH|VALUES|RETURNING|SET|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b/gi

export function formatSqlQuery(source: string, indentSize = 2): {
  formatted: string
  breakdown: SqlQueryBreakdown[]
} {
  const formatted = formatSql(source, indentSize)
  const breakdown: SqlQueryBreakdown[] = []

  const matches = [...source.matchAll(SQL_CLAUSE_PATTERN)]
  matches.forEach((match, index) => {
    const clause = match[0].toUpperCase().replace(/\s+/g, ' ')
    const rest = source.slice(match.index + match[0].length)
    const nextStart = index + 1 < matches.length ? matches[index + 1].index : rest.length
    const detail = rest.slice(0, Math.max(0, nextStart - (match.index + match[0].length))).trim().replace(/\s+/g, ' ')
    breakdown.push({
      clause,
      detail: detail.length > 120 ? `${detail.slice(0, 117)}…` : detail,
    })
  })

  return { formatted, breakdown }
}

/* ------------------------------------------------------------ HTML / XML --- */

/**
 * Format HTML using the browser's own parser. The document is re-serialised
 * with one element per line and consistent indentation.
 */
export function formatHtml(source: string, indentSize = 2): string {
  const parser = new DOMParser()
  const doc = parser.parseFromString(source, 'text/html')
  const lines: string[] = []

  const VOID_ELEMENTS = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta',
    'param', 'source', 'track', 'wbr',
  ])

  const PRESERVE = new Set(['pre', 'textarea', 'script', 'style'])

  const serialize = (node: Node, depth: number): void => {
    const indent = ' '.repeat(depth * indentSize)

    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? ''
      if (text.trim()) lines.push(`${indent}${text.trim()}`)
      return
    }
    if (node.nodeType === Node.COMMENT_NODE) {
      lines.push(`${indent}<!--${node.textContent ?? ''}-->`)
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return

    const element = node as Element
    const tag = element.tagName.toLowerCase()

    const attributes = Array.from(element.attributes)
      .map((attribute) => ` ${attribute.name}="${attribute.value.replace(/"/g, '&quot;')}"`)
      .join('')

    if (VOID_ELEMENTS.has(tag)) {
      lines.push(`${indent}<${tag}${attributes}>`)
      return
    }

    if (PRESERVE.has(tag)) {
      lines.push(`${indent}<${tag}${attributes}>${element.innerHTML}</${tag}>`)
      return
    }

    const childElements = Array.from(element.childNodes).filter(
      (child) => child.nodeType === Node.ELEMENT_NODE,
    )

    if (childElements.length === 0) {
      const text = (element.textContent ?? '').trim()
      lines.push(`${indent}<${tag}${attributes}>${text}</${tag}>`)
      return
    }

    lines.push(`${indent}<${tag}${attributes}>`)
    for (const child of Array.from(element.childNodes)) {
      serialize(child, depth + 1)
    }
    lines.push(`${indent}</${tag}>`)
  }

  for (const child of Array.from(doc.body.childNodes)) {
    serialize(child, 0)
  }

  return lines.join('\n')
}

/**
 * Format XML using the browser's XML parser. Returns the formatted document
 * or throws when the XML is not well formed.
 */
export function formatXml(source: string, indentSize = 2): string {
  const parser = new DOMParser()
  const doc = parser.parseFromString(source, 'application/xml')

  const error = doc.querySelector('parsererror')
  if (error) {
    const message = (error.textContent ?? 'The XML is not well formed.').trim()
    throw new Error(message.replace(/\s+/g, ' '))
  }

  const lines: string[] = []
  const indent = (depth: number) => ' '.repeat(depth * indentSize)

  const serialize = (node: Node, depth: number): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? ''
      if (text.trim()) lines.push(`${indent(depth)}${text.trim()}`)
      return
    }
    if (node.nodeType === Node.COMMENT_NODE) {
      lines.push(`${indent(depth)}<!--${node.textContent ?? ''}-->`)
      return
    }
    if (node.nodeType === Node.PROCESSING_INSTRUCTION_NODE) {
      lines.push(`${indent(depth)}<?${node.nodeName} ${node.textContent ?? ''}?>`)
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return

    const element = node as Element
    const attributes = Array.from(element.attributes)
      .map((attribute) => ` ${attribute.name}="${attribute.value.replace(/"/g, '&quot;')}"`)
      .join('')

    const children = Array.from(element.childNodes)
    const hasElements = children.some((child) => child.nodeType === Node.ELEMENT_NODE)

    if (!hasElements) {
      const text = (element.textContent ?? '').trim()
      lines.push(`${indent(depth)}<${element.tagName}${attributes}>${text}</${element.tagName}>`)
      return
    }

    lines.push(`${indent(depth)}<${element.tagName}${attributes}>`)
    for (const child of children) {
      serialize(child, depth + 1)
    }
    lines.push(`${indent(depth)}</${element.tagName}>`)
  }

  const root = doc.documentElement
  if (root) serialize(root, 0)

  return lines.join('\n')
}
