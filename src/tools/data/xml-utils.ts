/**
 * A small, dependency-free XML reader and writer.
 *
 * The parser is a hand-written recursive-descent tokenizer that understands
 * elements, attributes, text, CDATA sections, comments, processing
 * instructions, DOCTYPE declarations and the standard entity set.
 */

export interface XmlNode {
  /** Tag name. */
  name: string
  /** Attributes keyed by name (namespace prefixes are kept verbatim). */
  attributes: Record<string, string>
  /** Child elements. */
  children: XmlNode[]
  /** Concatenated text content (CDATA included). */
  text: string
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  copy: '©',
  reg: '®',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  laquo: '«',
  raquo: '»',
  times: '×',
  middot: '·',
  bull: '•',
  trade: '™',
  euro: '€',
  pound: '£',
  yen: '¥',
  deg: '°',
}

/** Decode XML entities (named, decimal and hexadecimal). */
export function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match
    }
    const named = NAMED_ENTITIES[entity.toLowerCase()]
    return named ?? match
  })
}

interface Cursor {
  i: number
}

function skipWhitespace(cursor: Cursor, src: string): void {
  while (cursor.i < src.length && /\s/.test(src[cursor.i])) cursor.i += 1
}

function readName(cursor: Cursor, src: string): string {
  const start = cursor.i
  while (cursor.i < src.length && /[A-Za-z0-9_:.\-]/.test(src[cursor.i])) cursor.i += 1
  if (cursor.i === start) {
    throw new Error(`Invalid XML name at position ${start}.`)
  }
  return src.slice(start, cursor.i)
}

function skipDoctype(cursor: Cursor, src: string): void {
  let depth = 0
  let inSubset = false
  let i = cursor.i
  for (; i < src.length; i += 1) {
    const ch = src[i]
    if (ch === '[') inSubset = true
    else if (ch === ']') inSubset = false
    else if (!inSubset && ch === '<') depth += 1
    else if (!inSubset && ch === '>') {
      depth -= 1
      if (depth === 0) {
        cursor.i = i + 1
        return
      }
    }
  }
  throw new Error('Unterminated DOCTYPE declaration.')
}

/** Skip comments, processing instructions, DOCTYPE and whitespace. */
function skipMisc(cursor: Cursor, src: string): void {
  for (;;) {
    skipWhitespace(cursor, src)
    if (src.startsWith('<!--', cursor.i)) {
      const end = src.indexOf('-->', cursor.i + 4)
      if (end === -1) throw new Error('Unterminated XML comment.')
      cursor.i = end + 3
      continue
    }
    if (src.startsWith('<?', cursor.i)) {
      const end = src.indexOf('?>', cursor.i + 2)
      if (end === -1) throw new Error('Unterminated processing instruction.')
      cursor.i = end + 2
      continue
    }
    if (src.slice(cursor.i, cursor.i + 9).toLowerCase() === '<!doctype') {
      skipDoctype(cursor, src)
      continue
    }
    return
  }
}

function parseElement(cursor: Cursor, src: string): XmlNode {
  if (src[cursor.i] !== '<') {
    throw new Error(`Expected "<" at position ${cursor.i}.`)
  }
  cursor.i += 1
  const name = readName(cursor, src)
  const attributes: Record<string, string> = {}

  for (;;) {
    skipWhitespace(cursor, src)
    const ch = src[cursor.i]
    if (ch === '>') {
      cursor.i += 1
      break
    }
    if (ch === '/' && src[cursor.i + 1] === '>') {
      cursor.i += 2
      return { name, attributes, children: [], text: '' }
    }
    if (cursor.i >= src.length) {
      throw new Error(`Unterminated tag <${name}>.`)
    }
    const attributeName = readName(cursor, src)
    skipWhitespace(cursor, src)
    if (src[cursor.i] !== '=') {
      throw new Error(`Expected "=" after attribute "${attributeName}" on <${name}>.`)
    }
    cursor.i += 1
    skipWhitespace(cursor, src)
    const quote = src[cursor.i]
    if (quote !== '"' && quote !== "'") {
      throw new Error(`Attribute "${attributeName}" on <${name}> must be quoted.`)
    }
    cursor.i += 1
    const end = src.indexOf(quote, cursor.i)
    if (end === -1) {
      throw new Error(`Unterminated value for attribute "${attributeName}" on <${name}>.`)
    }
    attributes[attributeName] = decodeXmlEntities(src.slice(cursor.i, end))
    cursor.i = end + 1
  }

  const children: XmlNode[] = []
  let text = ''

  for (;;) {
    if (cursor.i >= src.length) {
      throw new Error(`Unclosed tag <${name}>.`)
    }
    if (src.startsWith('</', cursor.i)) {
      const closeStart = cursor.i
      cursor.i += 2
      const closeName = readName(cursor, src)
      skipWhitespace(cursor, src)
      if (src[cursor.i] !== '>') {
        throw new Error(`Malformed closing tag for <${name}> at position ${closeStart}.`)
      }
      cursor.i += 1
      if (closeName !== name) {
        throw new Error(`Closing tag </${closeName}> does not match <${name}>.`)
      }
      break
    }
    if (src.startsWith('<!--', cursor.i)) {
      const end = src.indexOf('-->', cursor.i + 4)
      if (end === -1) throw new Error('Unterminated XML comment.')
      cursor.i = end + 3
      continue
    }
    if (src.startsWith('<![CDATA[', cursor.i)) {
      const end = src.indexOf(']]>', cursor.i + 9)
      if (end === -1) throw new Error('Unterminated CDATA section.')
      text += src.slice(cursor.i + 9, end)
      cursor.i = end + 3
      continue
    }
    if (src.startsWith('<?', cursor.i)) {
      const end = src.indexOf('?>', cursor.i + 2)
      if (end === -1) throw new Error('Unterminated processing instruction.')
      cursor.i = end + 2
      continue
    }
    if (src[cursor.i] === '<') {
      children.push(parseElement(cursor, src))
      continue
    }
    const next = src.indexOf('<', cursor.i)
    const chunk = next === -1 ? src.slice(cursor.i) : src.slice(cursor.i, next)
    text += decodeXmlEntities(chunk)
    cursor.i = next === -1 ? src.length : next
  }

  return { name, attributes, children, text: text.trim() }
}

/** Parse an XML document and return its root element. */
export function parseXml(source: string): XmlNode {
  const src = source.replace(/^\uFEFF/, '')
  const cursor: Cursor = { i: 0 }
  skipMisc(cursor, src)
  if (cursor.i >= src.length) {
    throw new Error('The document does not contain an XML element.')
  }
  const root = parseElement(cursor, src)
  skipMisc(cursor, src)
  if (cursor.i < src.length) {
    throw new Error(`Unexpected content after the root element at position ${cursor.i}.`)
  }
  return root
}

function coerceScalar(text: string): string | number | boolean {
  const trimmed = text.trim()
  if (trimmed === '') return ''
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(trimmed)) return Number(trimmed)
  return trimmed
}

/** Convert an XML element into a plain JavaScript value. */
export function xmlNodeToValue(node: XmlNode): unknown {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(node.attributes)) {
    result[`@${key}`] = value
  }

  const groups = new Map<string, XmlNode[]>()
  for (const child of node.children) {
    const list = groups.get(child.name)
    if (list) list.push(child)
    else groups.set(child.name, [child])
  }
  for (const [name, list] of groups) {
    const values = list.map(xmlNodeToValue)
    result[name] = values.length === 1 ? values[0] : values
  }

  if (Object.keys(result).length === 0) {
    return coerceScalar(node.text)
  }
  if (node.text) result['#text'] = coerceScalar(node.text)
  return result
}

/** Parse an XML document straight into a JavaScript value. */
export function xmlToJson(source: string): unknown {
  return xmlNodeToValue(parseXml(source))
}

/** Escape a value for XML character data. */
export function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Turn an arbitrary key into a usable XML tag name. */
export function toXmlTag(key: string): string {
  const cleaned = key.replace(/[^A-Za-z0-9_.\-]+/g, '_').replace(/^[^A-Za-z_]+/, '')
  return cleaned || 'item'
}

function scalarToXml(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

function valueToXmlBody(value: unknown, depth: number): string {
  const indent = '  '.repeat(depth)

  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object') {
          const inner = valueToXmlBody(item, depth + 1)
          if (inner.trim() === '') return `${indent}<item/>`
          return `${indent}<item>\n${inner}\n${indent}</item>`
        }
        return `${indent}<item>${escapeXmlText(scalarToXml(item))}</item>`
      })
      .join('\n')
  }

  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    if (entries.length === 0) return `${indent}<empty/>`
    return entries
      .map(([key, child]) => {
        const tag = toXmlTag(key)
        if (Array.isArray(child)) {
          const items = child
            .map((item) => {
              if (item !== null && typeof item === 'object') {
                const inner = valueToXmlBody(item, depth + 2)
                if (inner.trim() === '') return `${indent}  <item/>`
                return `${indent}  <item>\n${inner}\n${indent}  </item>`
              }
              return `${indent}  <item>${escapeXmlText(scalarToXml(item))}</item>`
            })
            .join('\n')
          return `${indent}<${tag}>\n${items}\n${indent}</${tag}>`
        }
        if (child !== null && typeof child === 'object') {
          const inner = valueToXmlBody(child, depth + 1)
          if (inner.trim() === '') return `${indent}<${tag}/>`
          return `${indent}<${tag}>\n${inner}\n${indent}</${tag}>`
        }
        return `${indent}<${tag}>${escapeXmlText(scalarToXml(child))}</${tag}>`
      })
      .join('\n')
  }

  return `${indent}<item>${escapeXmlText(scalarToXml(value))}</item>`
}

/** Serialise a JavaScript value into an XML document. */
export function jsonToXml(value: unknown, rootName = 'root'): string {
  const root = toXmlTag(rootName)
  const body = valueToXmlBody(value, 1)
  const inner = body.trim() === '' ? '  <empty/>' : body
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${root}>\n${inner}\n</${root}>\n`
}
