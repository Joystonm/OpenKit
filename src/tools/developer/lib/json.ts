/**
 * JSON helpers used by the developer tools: repair, flattening for CSV and
 * TypeScript type inference.
 */

/** The result of trying to repair a broken JSON document. */
export interface RepairResult {
  /** The repaired text, or the original text when it was already valid. */
  output: string
  /** Human readable descriptions of every change that was applied. */
  changes: string[]
  /** True when the input could not be repaired into valid JSON. */
  failed: boolean
  /** The parse error that remained after repair attempts. */
  error?: string
}

/**
 * Repair common JSON mistakes:
 *
 * - trailing commas before `}` or `]`
 * - unquoted object keys
 * - single-quoted strings
 * - missing closing braces and brackets
 *
 * The repair is deliberately conservative: it works on the raw text and only
 * touches what it is sure about.
 */
export function repairJson(input: string): RepairResult {
  const changes: string[] = []
  let text = input

  // 1. Normalise single-quoted strings to double-quoted ones.
  const singleQuoted = findSingleQuotedStrings(text)
  if (singleQuoted.length > 0) {
    text = replaceSingleQuotedStrings(text)
    changes.push(`Converted ${singleQuoted.length} single-quoted string(s) to double quotes.`)
  }

  // 2. Quote unquoted object keys.
  const unquotedKeys = findUnquotedKeys(text)
  if (unquotedKeys.length > 0) {
    text = quoteUnquotedKeys(text)
    changes.push(`Added quotes around ${unquotedKeys.length} unquoted key(s).`)
  }

  // 3. Remove trailing commas.
  const trailingCommas = countTrailingCommas(text)
  if (trailingCommas > 0) {
    text = removeTrailingCommas(text)
    changes.push(`Removed ${trailingCommas} trailing comma(s).`)
  }

  // 4. Close unclosed braces and brackets.
  const missing = findMissingClosers(text)
  if (missing.length > 0) {
    text += missing
    changes.push(`Added ${missing.length} missing closing character(s): ${missing.join(' ')}.`)
  }

  // Finally, try to parse the repaired text.
  try {
    const parsed = JSON.parse(text) as unknown
    return {
      output: JSON.stringify(parsed, null, 2),
      changes,
      failed: false,
    }
  } catch (error) {
    return {
      output: text,
      changes,
      failed: true,
      error: error instanceof Error ? error.message : 'The document could not be parsed.',
    }
  }
}

/** Positions of single-quoted string literals that are not inside a comment. */
function findSingleQuotedStrings(text: string): number[] {
  const positions: number[] = []
  let inString = false
  let quote = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inString) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) {
        inString = false
      }
      continue
    }
    if (ch === '"') {
      inString = true
      quote = '"'
      continue
    }
    if (ch === "'") {
      positions.push(i)
      // Skip to the closing quote so that `'` inside a string is ignored.
      i++
      while (i < text.length) {
        if (text[i] === '\\') {
          i += 2
          continue
        }
        if (text[i] === "'") break
        i++
      }
    }
  }
  return positions
}

function replaceSingleQuotedStrings(text: string): string {
  let out = ''
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (ch === '"') {
      // Copy a double-quoted string verbatim.
      out += ch
      i++
      while (i < text.length) {
        out += text[i]
        if (text[i] === '\\') {
          out += text[i + 1] ?? ''
          i += 2
          continue
        }
        if (text[i] === '"') {
          i++
          break
        }
        i++
      }
      continue
    }
    if (ch === "'") {
      out += '"'
      i++
      let body = ''
      while (i < text.length) {
        if (text[i] === '\\') {
          const next = text[i + 1]
          if (next === "'") {
            body += "'"
            i += 2
            continue
          }
          body += text[i]
          if (next !== undefined) body += next
          i += 2
          continue
        }
        if (text[i] === "'") {
          i++
          break
        }
        body += text[i]
        i++
      }
      out += body.replace(/"/g, '\\"')
      out += '"'
      continue
    }
    out += ch
    i++
  }
  return out
}

/**
 * Find object keys that are not wrapped in quotes, e.g. `{ name: "x" }`.
 * Returns the index of the first character of each key.
 */
function findUnquotedKeys(text: string): number[] {
  const positions: number[] = []
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (ch === '"') {
      i++
      while (i < text.length) {
        if (text[i] === '\\') {
          i += 2
          continue
        }
        if (text[i] === '"') {
          i++
          break
        }
        i++
      }
      continue
    }
    if (ch === '{') {
      // Look for a key directly after `{` or `,`.
      let j = i + 1
      for (;;) {
        while (j < text.length && /\s/.test(text[j])) j++
        if (j >= text.length) break
        const keyStart = j
        while (j < text.length && /[A-Za-z0-9_$]/.test(text[j])) j++
        if (j === keyStart) {
          // Not an identifier — skip to the next comma or closing brace.
          while (j < text.length && text[j] !== ',' && text[j] !== '}') {
            if (text[j] === '"') {
              j++
              while (j < text.length && text[j] !== '"') {
                if (text[j] === '\\') j++
                j++
              }
            }
            j++
          }
        } else {
          // Is it followed by a colon?
          let k = j
          while (k < text.length && /\s/.test(text[k])) k++
          if (text[k] === ':') {
            positions.push(keyStart)
          }
          j = k
        }
        // Move to the next entry.
        while (j < text.length && text[j] !== ',' && text[j] !== '}') {
          if (text[j] === '"') {
            j++
            while (j < text.length && text[j] !== '"') {
              if (text[j] === '\\') j++
              j++
            }
          }
          j++
        }
        if (j < text.length && text[j] === ',') {
          j++
          continue
        }
        break
      }
      i = j
      continue
    }
    i++
  }
  return positions
}

function quoteUnquotedKeys(text: string): string {
  const positions = findUnquotedKeys(text)
  if (positions.length === 0) return text
  let out = ''
  let last = 0
  for (const position of positions) {
    out += text.slice(last, position)
    let end = position
    while (end < text.length && /[A-Za-z0-9_$]/.test(text[end])) end++
    out += `"${text.slice(position, end)}"`
    last = end
  }
  out += text.slice(last)
  return out
}

function countTrailingCommas(text: string): number {
  let count = 0
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (ch === '"') {
      i++
      while (i < text.length) {
        if (text[i] === '\\') {
          i += 2
          continue
        }
        if (text[i] === '"') break
        i++
      }
      i++
      continue
    }
    if (ch === ',') {
      let j = i + 1
      while (j < text.length && /\s/.test(text[j])) j++
      if (text[j] === '}' || text[j] === ']') count++
    }
    i++
  }
  return count
}

function removeTrailingCommas(text: string): string {
  let out = ''
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (ch === '"') {
      out += ch
      i++
      while (i < text.length) {
        out += text[i]
        if (text[i] === '\\') {
          out += text[i + 1] ?? ''
          i += 2
          continue
        }
        if (text[i] === '"') {
          i++
          break
        }
        i++
      }
      continue
    }
    if (ch === ',') {
      let j = i + 1
      while (j < text.length && /\s/.test(text[j])) j++
      if (text[j] === '}' || text[j] === ']') {
        // Drop the comma but keep the whitespace that followed it.
        i++
        continue
      }
    }
    out += ch
    i++
  }
  return out
}

/** The closing characters needed to balance the document, if any. */
function findMissingClosers(text: string): string[] {
  const stack: string[] = []
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (ch === '"') {
      i++
      while (i < text.length) {
        if (text[i] === '\\') {
          i += 2
          continue
        }
        if (text[i] === '"') break
        i++
      }
      i++
      continue
    }
    if (ch === '{' || ch === '[') {
      stack.push(ch === '{' ? '}' : ']')
      i++
      continue
    }
    if (ch === '}' || ch === ']') {
      stack.pop()
      i++
      continue
    }
    i++
  }
  return stack.reverse()
}

/* -------------------------------------------------------------- flattening -- */

/** A single flattened row: dotted keys mapped to string values. */
export type FlatRow = Record<string, string>

/**
 * Flatten a JSON value into rows keyed by dotted paths. Nested objects become
 * `parent.child`; arrays of primitives become a JSON string.
 */
export function flattenToRows(value: unknown): FlatRow[] {
  if (Array.isArray(value)) {
    return value.map((item) => flattenObject(item))
  }
  if (value !== null && typeof value === 'object') {
    return [flattenObject(value as Record<string, unknown>)]
  }
  return [{ value: primitiveToString(value) }]
}

function flattenObject(source: Record<string, unknown>, prefix = ''): FlatRow {
  const row: FlatRow = {}
  for (const [key, child] of Object.entries(source)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (child !== null && typeof child === 'object' && !Array.isArray(child)) {
      Object.assign(row, flattenObject(child as Record<string, unknown>, path))
    } else {
      row[path] = primitiveToString(child)
    }
  }
  return row
}

/** Convert a JSON primitive to the text used in a CSV cell. */
export function primitiveToString(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

/* ------------------------------------------------------- TypeScript types -- */
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

/** A named interface produced by the JSON to TypeScript converter. */
export interface TsInterface {
  name: string
  fields: Array<{ name: string; type: string; optional: boolean }>
}

function pascalCase(text: string): string {
  return text
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

function propertyName(key: string): string {
  if (IDENTIFIER.test(key)) return key
  return `"${key.replace(/"/g, '\\"')}"`
}

/**
 * Infer a TypeScript type from a JSON value. Objects and arrays of objects
 * become named interfaces; everything else becomes a primitive type.
 */
export function inferTypeScript(value: unknown, rootName = 'Root'): string {
  const interfaces: TsInterface[] = []
  const root = IDENTIFIER.test(rootName) ? rootName : 'Root'

  let body: string
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    // The root object becomes the root interface itself, so no separate type
    // alias is emitted for it.
    interfaces.push(buildInterface(value as Record<string, unknown>, root, interfaces))
    body = root
  } else {
    body = describe(value, `${root}Item`, interfaces)
  }

  const declarations = interfaces.map((item) => {
    const fields = item.fields
      .map((field) => `  ${field.name}${field.optional ? '?' : ''}: ${field.type}`)
      .join('\n')
    return `export interface ${item.name} {\n${fields}\n}`
  })

  if (body !== root) {
    declarations.push(`export type ${root} = ${body}`)
  }
  return `${declarations.join('\n\n')}\n`
}

/** Build the interface for one object, recursing into its children. */
function buildInterface(
  record: Record<string, unknown>,
  interfaceName: string,
  interfaces: TsInterface[],
): TsInterface {
  const fields = Object.keys(record).map((key) => {
    const child = record[key]
    const childName = `${interfaceName}${pascalCase(key)}`
    return {
      name: propertyName(key),
      type: describe(child, childName, interfaces),
      optional: child === undefined,
    }
  })
  return { name: interfaceName, fields }
}

function describe(value: unknown, name: string, interfaces: TsInterface[]): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) {
    if (value.length === 0) return 'unknown[]'
    const types = new Set<string>()
    value.forEach((item, index) => {
      // Each element gets its own interface name so that two differently
      // shaped objects in the same array do not collide.
      const childName = index === 0 ? name : `${name}${index + 1}`
      types.add(describe(item, childName, interfaces))
    })
    const inner = [...types].join(' | ')
    return types.size === 1 ? `${inner}[]` : `Array<${inner}>`
  }
  if (typeof value === 'object') {
    const interfaceName = name
    interfaces.push(buildInterface(value as Record<string, unknown>, interfaceName, interfaces))
    return interfaceName
  }
  if (typeof value === 'string') return 'string'
  if (typeof value === 'number') return 'number'
  if (typeof value === 'boolean') return 'boolean'
  return 'unknown'
}

/* ---------------------------------------------------------- JSON Schema --- */

/**
 * Infer a JSON Schema from a JSON sample.
 *
 * The result is a draft-07 style schema: objects get `properties` and
 * `required`, arrays get an `items` schema taken from their first element and
 * primitives get their JSON type.
 */
export function inferJsonSchema(value: unknown): Record<string, unknown> {
  if (value === null) return { type: 'null' }
  if (Array.isArray(value)) {
    const items = value.length > 0 ? inferJsonSchema(value[0]) : {}
    return { type: 'array', items }
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    const properties: Record<string, unknown> = {}
    const required: string[] = []
    for (const [key, child] of Object.entries(record)) {
      properties[key] = inferJsonSchema(child)
      if (child !== null && child !== undefined) required.push(key)
    }
    const schema: Record<string, unknown> = { type: 'object', properties }
    if (required.length > 0) schema.required = required
    return schema
  }
  if (typeof value === 'string') return { type: 'string' }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { type: 'integer' } : { type: 'number' }
  }
  if (typeof value === 'boolean') return { type: 'boolean' }
  return {}
}
