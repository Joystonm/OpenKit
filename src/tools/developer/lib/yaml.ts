/**
 * A deliberately small YAML subset: block mappings, block sequences, inline
 * flow collections, quoted and plain scalars, block scalars and comments.
 *
 * It is not a complete YAML implementation and the UI says so. Anything it
 * cannot understand raises a `YamlError` carrying the line and column.
 */

export class YamlError extends Error {
  readonly line: number
  readonly column: number

  constructor(message: string, line: number, column: number) {
    super(`Line ${line}, column ${column}: ${message}`)
    this.name = 'YamlError'
    this.line = line
    this.column = column
  }
}

/** A significant (non-blank, non-comment) line of the document. */
interface Line {
  indent: number
  text: string
  lineNo: number
  /** Index into the raw source lines, used when reading block scalars. */
  rawIndex: number
}

const BLOCK_SCALAR = /^[|>][+-]?\d*$/

/** Remove a trailing `#` comment that is not inside a quoted scalar. */
function stripComment(source: string): string {
  let quote: string | null = null
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (quote) {
      if (ch === '\\' && quote === '"') i++
      else if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '#' && (i === 0 || /\s/.test(source[i - 1]))) {
      return source.slice(0, i)
    }
  }
  return source
}

function indentOf(raw: string, lineNo: number): number {
  let i = 0
  while (i < raw.length && raw[i] === ' ') i++
  if (i < raw.length && raw[i] === '\t') {
    throw new YamlError('Tab characters cannot be used for indentation.', lineNo, i + 1)
  }
  return i
}

/* --------------------------------------------------------------- scalars --- */

const NULL_LITERALS = new Set(['null', '~', 'Null', 'NULL'])
const TRUE_LITERALS = new Set(['true', 'True', 'TRUE'])
const FALSE_LITERALS = new Set(['false', 'False', 'FALSE'])

const INTEGER = /^[-+]?\d+$/
const FLOAT = /^[-+]?(\d+\.\d*|\.\d+|\d+)([eE][-+]?\d+)?$/
const HEX = /^[-+]?0x[0-9a-fA-F]+$/
const OCTAL = /^[-+]?0o[0-7]+$/

function unescapeDouble(body: string, lineNo: number, column: number): string {
  let out = ''
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]
    if (ch !== '\\') {
      out += ch
      continue
    }
    const next = body[++i]
    switch (next) {
      case 'n':
        out += '\n'
        break
      case 't':
        out += '\t'
        break
      case 'r':
        out += '\r'
        break
      case '0':
        out += '\0'
        break
      case 'b':
        out += '\b'
        break
      case 'f':
        out += '\f'
        break
      case 'v':
        out += '\v'
        break
      case '"':
        out += '"'
        break
      case "'":
        out += "'"
        break
      case '\\':
        out += '\\'
        break
      case '/':
        out += '/'
        break
      case 'u': {
        const hex = body.slice(i + 1, i + 5)
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
          throw new YamlError('Invalid \\u escape sequence.', lineNo, column)
        }
        out += String.fromCharCode(parseInt(hex, 16))
        i += 4
        break
      }
      case 'x': {
        const hex = body.slice(i + 1, i + 3)
        if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
          throw new YamlError('Invalid \\x escape sequence.', lineNo, column)
        }
        out += String.fromCharCode(parseInt(hex, 16))
        i += 2
        break
      }
      default:
        throw new YamlError(`Unknown escape sequence "\\${next ?? ''}".`, lineNo, column)
    }
  }
  return out
}

/** Turn a plain (unquoted) scalar into a JavaScript value. */
function plainScalar(text: string): unknown {
  if (text === '') return null
  if (NULL_LITERALS.has(text)) return null
  if (TRUE_LITERALS.has(text)) return true
  if (FALSE_LITERALS.has(text)) return false
  if (INTEGER.test(text)) return Number(text)
  if (FLOAT.test(text)) return Number(text)
  if (HEX.test(text)) return parseInt(text, 16)
  if (OCTAL.test(text)) return parseInt(text.slice(2), 8)
  return text
}

/* ------------------------------------------------------------ flow values --- */

interface FlowState {
  text: string
  pos: number
  lineNo: number
}

function skipFlowSpace(state: FlowState): void {
  while (state.pos < state.text.length && /\s/.test(state.text[state.pos])) state.pos++
}

function findClosing(state: FlowState, quote: string): number {
  let i = state.pos + 1
  while (i < state.text.length) {
    const ch = state.text[i]
    if (ch === '\\' && quote === '"') {
      i += 2
      continue
    }
    if (ch === quote) {
      if (quote === "'" && state.text[i + 1] === "'") {
        i += 2
        continue
      }
      return i
    }
    i++
  }
  throw new YamlError('Unterminated quoted string.', state.lineNo, state.pos + 1)
}

function parseFlow(state: FlowState): unknown {
  skipFlowSpace(state)
  const ch = state.text[state.pos]
  if (ch === undefined) {
    throw new YamlError('Unexpected end of flow collection.', state.lineNo, state.pos + 1)
  }
  if (ch === '[') return parseFlowSequence(state)
  if (ch === '{') return parseFlowMapping(state)
  return parseFlowScalar(state)
}

function parseFlowSequence(state: FlowState): unknown[] {
  state.pos++ // consume [
  const items: unknown[] = []
  for (;;) {
    skipFlowSpace(state)
    if (state.pos >= state.text.length) {
      throw new YamlError('Unterminated flow sequence.', state.lineNo, state.pos + 1)
    }
    if (state.text[state.pos] === ']') {
      state.pos++
      return items
    }
    items.push(parseFlow(state))
    skipFlowSpace(state)
    const next = state.text[state.pos]
    if (next === ',') {
      state.pos++
      continue
    }
    if (next === ']') {
      state.pos++
      return items
    }
    throw new YamlError('Expected "," or "]" in flow sequence.', state.lineNo, state.pos + 1)
  }
}

function parseFlowMapping(state: FlowState): Record<string, unknown> {
  state.pos++ // consume {
  const map: Record<string, unknown> = {}
  for (;;) {
    skipFlowSpace(state)
    if (state.pos >= state.text.length) {
      throw new YamlError('Unterminated flow mapping.', state.lineNo, state.pos + 1)
    }
    if (state.text[state.pos] === '}') {
      state.pos++
      return map
    }
    const key = parseFlowScalar(state, true)
    skipFlowSpace(state)
    if (state.text[state.pos] !== ':') {
      throw new YamlError('Expected ":" in flow mapping.', state.lineNo, state.pos + 1)
    }
    state.pos++
    const value = parseFlow(state)
    map[String(key)] = value
    skipFlowSpace(state)
    const next = state.text[state.pos]
    if (next === ',') {
      state.pos++
      continue
    }
    if (next === '}') {
      state.pos++
      return map
    }
    throw new YamlError('Expected "," or "}" in flow mapping.', state.lineNo, state.pos + 1)
  }
}

function parseFlowScalar(state: FlowState, isKey = false): unknown {
  skipFlowSpace(state)
  const ch = state.text[state.pos]
  if (ch === '"') {
    const end = findClosing(state, '"')
    const body = state.text.slice(state.pos + 1, end)
    state.pos = end + 1
    return unescapeDouble(body, state.lineNo, state.pos)
  }
  if (ch === "'") {
    const end = findClosing(state, "'")
    const body = state.text.slice(state.pos + 1, end).replace(/''/g, "'")
    state.pos = end + 1
    return body
  }
  const start = state.pos
  const stop = isKey ? /[:,\]}]/ : /[,\]}]/
  while (state.pos < state.text.length && !stop.test(state.text[state.pos])) state.pos++
  return plainScalar(state.text.slice(start, state.pos).trim())
}

/* --------------------------------------------------------------- parsing --- */

function isSequenceEntry(text: string): boolean {
  return text === '-' || text.startsWith('- ')
}

/**
 * True when the text starts a block mapping, i.e. it contains a top-level
 * `key:` separator that is not inside quotes or a flow collection.
 */
function isMappingStart(text: string): boolean {
  let quote: string | null = null
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quote) {
      if (ch === '\\' && quote === '"') i++
      else if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '[' || ch === '{') {
      depth++
      continue
    }
    if (ch === ']' || ch === '}') {
      depth--
      continue
    }
    if (depth === 0 && ch === ':' && (i + 1 === text.length || /\s/.test(text[i + 1]))) {
      return true
    }
  }
  return false
}

/**
 * Net bracket depth of a fragment. A positive result means a flow collection
 * is still open and the fragment continues on the next line.
 */
function flowDepth(text: string): number {
  let quote: string | null = null
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quote) {
      if (ch === '\\' && quote === '"') i++
      else if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '[' || ch === '{') depth++
    else if (ch === ']' || ch === '}') depth--
  }
  return depth
}

class Parser {
  private readonly lines: Line[]
  private readonly raw: string[]
  private cursor = 0

  constructor(lines: Line[], raw: string[]) {
    this.lines = lines
    this.raw = raw
  }

  parse(): unknown {
    if (this.lines.length === 0) return null
    const value = this.parseNode(this.lines[0].indent)
    if (this.cursor < this.lines.length) {
      const line = this.lines[this.cursor]
      throw new YamlError(
        'Unexpected content after the end of the document.',
        line.lineNo,
        line.indent + 1,
      )
    }
    return value
  }

  /** Parse the node that starts at the cursor with the given indentation. */
  private parseNode(indent: number): unknown {
    const line = this.lines[this.cursor]
    if (isSequenceEntry(line.text)) return this.parseSequence(indent)
    return this.parseMapping(indent)
  }

  private parseMapping(indent: number): Record<string, unknown> {
    const map: Record<string, unknown> = {}
    while (this.cursor < this.lines.length) {
      const line = this.lines[this.cursor]
      if (line.indent < indent) break
      if (line.indent > indent) {
        throw new YamlError('Unexpected indentation.', line.lineNo, line.indent + 1)
      }
      if (isSequenceEntry(line.text)) break

      const split = this.splitKey(line)
      this.cursor++

      if (split.rest === '') {
        const next = this.lines[this.cursor]
        if (next && next.indent > indent) {
          map[split.key] = this.parseNode(next.indent)
        } else if (next && next.indent === indent && isSequenceEntry(next.text)) {
          // A sequence may sit at the same indentation as its key.
          map[split.key] = this.parseSequence(indent)
        } else {
          map[split.key] = null
        }
      } else if (BLOCK_SCALAR.test(split.rest)) {
        map[split.key] = this.readBlockScalar(split.rest, line)
      } else {
        map[split.key] = this.parseInlineValue(split.rest, line)
      }
    }
    return map
  }

  private parseSequence(indent: number): unknown[] {
    const items: unknown[] = []
    while (this.cursor < this.lines.length) {
      const line = this.lines[this.cursor]
      if (line.indent < indent) break
      if (line.indent > indent) {
        throw new YamlError('Unexpected indentation.', line.lineNo, line.indent + 1)
      }
      if (!isSequenceEntry(line.text)) break

      const text = line.text
      const after = text === '-' ? '' : text.slice(2)
      const trimmedAfter = after.trimStart()
      // Column of the entry's content within the original line.
      const innerColumn = indent + text.length - trimmedAfter.length

      this.cursor++

      if (trimmedAfter === '') {
        const next = this.lines[this.cursor]
        if (next && next.indent > indent) {
          items.push(this.parseNode(next.indent))
        } else {
          items.push(null)
        }
        continue
      }

      // A plain scalar entry (`- one`, `- "two"`, `- 3`).
      if (!isMappingStart(trimmedAfter) && !isSequenceEntry(trimmedAfter)) {
        items.push(this.parseInlineValue(trimmedAfter, line))
        continue
      }

      // Re-interpret the entry as a line of its own so that `- key: value`
      // and `- - nested` blocks work naturally.
      const virtual: Line = {
        indent: innerColumn,
        text: trimmedAfter,
        lineNo: line.lineNo,
        rawIndex: line.rawIndex,
      }
      const insertAt = this.cursor
      this.lines.splice(insertAt, 0, virtual)
      items.push(this.parseNode(innerColumn))
      this.lines.splice(insertAt, 1)
      // Removing the virtual line shifts everything after it up by one.
      if (this.cursor > insertAt) this.cursor--
    }
    return items
  }

  /**
   * Split `key: value` on the current line. Returns the key and the raw text
   * after the colon (empty when the value lives on the following lines).
   */
  private splitKey(line: Line): { key: string; rest: string } {
    const content = line.text
    let keyEnd = -1
    let quote: string | null = null
    for (let i = 0; i < content.length; i++) {
      const ch = content[i]
      if (quote) {
        if (ch === '\\' && quote === '"') i++
        else if (ch === quote) quote = null
        continue
      }
      if (ch === '"' || ch === "'") {
        quote = ch
        continue
      }
      if (ch === ':' && (i + 1 === content.length || /\s/.test(content[i + 1]))) {
        keyEnd = i
        break
      }
    }
    if (keyEnd === -1) {
      throw new YamlError('Expected "key: value".', line.lineNo, line.indent + 1)
    }
    const rawKey = content.slice(0, keyEnd).trim()
    return { key: this.parseKey(rawKey, line), rest: content.slice(keyEnd + 1).trim() }
  }

  private parseKey(rawKey: string, line: Line): string {
    if (rawKey === '') {
      throw new YamlError('Mapping keys cannot be empty.', line.lineNo, line.indent + 1)
    }
    if (rawKey.startsWith('"')) {
      const state: FlowState = { text: rawKey, pos: 0, lineNo: line.lineNo }
      const end = findClosing(state, '"')
      return unescapeDouble(rawKey.slice(1, end), line.lineNo, line.indent + 1)
    }
    if (rawKey.startsWith("'")) {
      const state: FlowState = { text: rawKey, pos: 0, lineNo: line.lineNo }
      const end = findClosing(state, "'")
      return rawKey.slice(1, end).replace(/''/g, "'")
    }
    return rawKey
  }

  private parseInlineValue(text: string, line: Line): unknown {
    if (text.startsWith('[') || text.startsWith('{')) {
      // A flow collection may continue on the following lines.
      let full = text
      while (flowDepth(full) > 0 && this.cursor < this.lines.length) {
        full += ` ${this.lines[this.cursor].text}`
        this.cursor++
      }
      const state: FlowState = { text: full, pos: 0, lineNo: line.lineNo }
      const value = parseFlow(state)
      skipFlowSpace(state)
      if (state.pos < state.text.length) {
        throw new YamlError(
          'Unexpected content after a flow collection.',
          line.lineNo,
          line.indent + 1,
        )
      }
      return value
    }
    if (text.startsWith('"')) {
      const state: FlowState = { text, pos: 0, lineNo: line.lineNo }
      const end = findClosing(state, '"')
      return unescapeDouble(text.slice(1, end), line.lineNo, line.indent + 1)
    }
    if (text.startsWith("'")) {
      const state: FlowState = { text, pos: 0, lineNo: line.lineNo }
      const end = findClosing(state, "'")
      return text.slice(1, end).replace(/''/g, "'")
    }
    return plainScalar(text)
  }

  /** Read a `|` or `>` block scalar that follows the given key line. */
  private readBlockScalar(header: string, keyLine: Line): string {
    const folded = header[0] === '>'
    const chomp = header.includes('-') ? 'strip' : header.includes('+') ? 'keep' : 'clip'
    const explicit = /(\d+)/.exec(header)
    const minIndent = explicit ? keyLine.indent + Number(explicit[1]) : null

    const collected: string[] = []
    let blockIndent = minIndent
    let rawIndex = keyLine.rawIndex + 1

    for (; rawIndex < this.raw.length; rawIndex++) {
      const text = this.raw[rawIndex]
      if (text.trim() === '') {
        collected.push('')
        continue
      }
      const indent = indentOf(text, rawIndex + 1)
      if (indent <= keyLine.indent) break
      if (blockIndent === null) blockIndent = indent
      if (indent < blockIndent) break
      collected.push(text.slice(blockIndent))
    }

    // Drop leading blank lines that belong to the gap before the block.
    while (collected.length > 0 && collected[0] === '') collected.shift()
    // Trailing blank lines are handled by the chomping indicator.
    while (collected.length > 0 && collected[collected.length - 1] === '') collected.pop()

    let value = folded ? collected.join(' ') : collected.join('\n')
    if (collected.length > 0 && chomp !== 'strip') value += '\n'
    if (collected.length === 0) value = ''

    // Skip the significant lines that belonged to this block scalar.
    while (this.cursor < this.lines.length && this.lines[this.cursor].rawIndex < rawIndex) {
      this.cursor++
    }
    return value
  }
}

/** Parse a YAML document (subset) into plain JavaScript values. */
export function parseYaml(source: string): unknown {
  const raw = source.split(/\r\n|\r|\n/)
  const lines: Line[] = []
  for (let i = 0; i < raw.length; i++) {
    const text = raw[i]
    if (text.trim() === '') continue
    const indent = indentOf(text, i + 1)
    const content = stripComment(text.slice(indent)).trim()
    if (content === '') continue
    lines.push({ indent, text: content, lineNo: i + 1, rawIndex: i })
  }
  return new Parser(lines, raw).parse()
}

/* ------------------------------------------------------------ serialising --- */

const PLAIN_SAFE = /^[A-Za-z0-9_][A-Za-z0-9 _./@+~-]*$/

function needsQuotes(value: string): boolean {
  if (value === '') return true
  if (!PLAIN_SAFE.test(value)) return true
  if (value !== value.trim()) return true
  if (NULL_LITERALS.has(value) || TRUE_LITERALS.has(value) || FALSE_LITERALS.has(value)) return true
  if (INTEGER.test(value) || FLOAT.test(value) || HEX.test(value) || OCTAL.test(value)) return true
  return false
}

function quote(value: string): string {
  return `"${value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')
    .replace(/\r/g, '\\r')}"`
}

function scalarToYaml(value: unknown): string {
  if (value === null || value === undefined) return 'null'
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return '.nan'
    if (value === Infinity) return '.inf'
    if (value === -Infinity) return '-.inf'
    return String(value)
  }
  if (typeof value === 'bigint') return value.toString()
  const text = String(value)
  return needsQuotes(text) ? quote(text) : text
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Serialise a JavaScript value as YAML. Objects and arrays are emitted in
 * block style; everything else becomes a scalar.
 *
 * `indent` is the base padding of the block and `step` is how many spaces a
 * nested level is indented by.
 */
export function stringifyYaml(value: unknown, indent = 0, step = 2): string {
  const pad = ' '.repeat(indent)
  if (Array.isArray(value)) {
    if (value.length === 0) return `${pad}[]`
    const parts = value.map((item) => {
      if (isPlainObject(item) || Array.isArray(item)) {
        const empty = Array.isArray(item)
          ? item.length === 0
          : Object.keys(item).length === 0
        if (empty) return `${pad}- ${Array.isArray(item) ? '[]' : '{}'}`
        // The nested block starts two columns in, right after the dash.
        const nested = stringifyYaml(item, indent + 2, step)
        return `${pad}- ${nested.slice(indent + 2)}`
      }
      return `${pad}- ${scalarToYaml(item)}`
    })
    return parts.join('\n')
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value)
    if (keys.length === 0) return `${pad}{}`
    const parts = keys.map((key) => {
      const child = value[key]
      const safeKey = needsQuotes(key) ? quote(key) : key
      if (isPlainObject(child) || Array.isArray(child)) {
        if (Array.isArray(child) && child.length === 0) return `${pad}${safeKey}: []`
        if (isPlainObject(child) && Object.keys(child).length === 0) return `${pad}${safeKey}: {}`
        return `${pad}${safeKey}:\n${stringifyYaml(child, indent + step, step)}`
      }
      return `${pad}${safeKey}: ${scalarToYaml(child)}`
    })
    return parts.join('\n')
  }
  return `${pad}${scalarToYaml(value)}`
}
