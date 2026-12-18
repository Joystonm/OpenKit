/**
 * Parse `CREATE TABLE` statements into a small entity-relationship model and
 * draw it as an SVG diagram.
 *
 * The parser covers the parts of SQL that show up in ordinary schemas:
 * quoted identifiers, schema-qualified names, inline and table-level foreign
 * keys, composite keys and the usual column modifiers. Anything it does not
 * recognise is skipped rather than guessed at, and every skip is reported as
 * a warning so the diagram never pretends to be complete.
 */

/** A column of a table. */
export interface ErColumn {
  name: string
  /** The declared type, e.g. `varchar(255)` or `bigint`. */
  type: string
  primaryKey: boolean
  notNull: boolean
  unique: boolean
  /** The table and column this one points at, when the SQL says so. */
  references: { table: string; column: string } | null
}

/** A table in the model. */
export interface ErTable {
  /** The table name without its schema. */
  name: string
  /** The schema the table lives in, when one was given. */
  schema: string | null
  columns: ErColumn[]
  primaryKey: string[]
}

/** A foreign-key relationship: many rows in `fromTable` point at one row. */
export interface ErRelation {
  fromTable: string
  fromColumn: string
  toTable: string
  toColumn: string
}

/** Everything the diagram is built from. */
export interface ErModel {
  tables: ErTable[]
  relations: ErRelation[]
  warnings: string[]
}

/* ------------------------------------------------------------- parsing --- */

/** Words that end a column's type and start its modifiers. */
const MODIFIER_WORDS = new Set([
  'not',
  'null',
  'primary',
  'unique',
  'default',
  'references',
  'check',
  'auto_increment',
  'autoincrement',
  'identity',
  'generated',
  'always',
  'collate',
  'constraint',
  'comment',
  'key',
  'index',
  'on',
])

/** Remove `--` and `/* *\/` comments so they cannot be mistaken for SQL. */
function stripComments(sql: string): string {
  return sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ')
}

/** Strip the quotes from a single identifier. */
function unquoteIdentifier(raw: string): string {
  const text = raw.trim()
  if (text.length >= 2) {
    const first = text[0]
    const last = text[text.length - 1]
    if (
      (first === '"' && last === '"') ||
      (first === '`' && last === '`') ||
      (first === '[' && last === ']')
    ) {
      return text.slice(1, -1).replace(/""/g, '"')
    }
    if (first === "'" && last === "'") return text.slice(1, -1).replace(/''/g, "'")
  }
  return text
}

/**
 * Read a possibly dotted identifier starting at `start`.
 * Returns the raw text and the index just past it.
 */
function readIdentifier(source: string, start: number): { raw: string; end: number } {
  let i = start
  while (i < source.length && /\s/.test(source[i])) i++

  const readPart = (from: number): { raw: string; end: number } => {
    const first = source[from]
    if (first === '"' || first === '`' || first === "'" || first === '[') {
      const close = first === '[' ? ']' : first
      let j = from + 1
      while (j < source.length) {
        if (source[j] === close) {
          if (close === "'" && source[j + 1] === "'") {
            j += 2
            continue
          }
          j++
          break
        }
        j++
      }
      return { raw: source.slice(from, j), end: j }
    }
    let j = from
    while (j < source.length && /[A-Za-z0-9_$]/.test(source[j])) j++
    return { raw: source.slice(from, j), end: j }
  }

  const first = readPart(i)
  i = first.end
  let raw = first.raw

  // A qualified name such as `public."my table"` continues after the dot.
  for (;;) {
    let j = i
    while (j < source.length && /\s/.test(source[j])) j++
    if (source[j] !== '.') break
    j++
    while (j < source.length && /\s/.test(source[j])) j++
    const part = readPart(j)
    if (!part.raw) break
    raw += `.${part.raw}`
    i = part.end
  }

  return { raw, end: i }
}

/** Split a comma-separated list, ignoring commas inside brackets or quotes. */
function splitTopLevel(body: string): string[] {
  const parts: string[] = []
  let depth = 0
  let quote: string | null = null
  let current = ''
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]
    if (quote) {
      current += ch
      if (ch === quote) {
        if (quote === "'" && body[i + 1] === "'") {
          current += body[++i]
          continue
        }
        quote = null
      }
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      current += ch
      continue
    }
    if (ch === '(') depth++
    else if (ch === ')') depth--
    if (ch === ',' && depth === 0) {
      parts.push(current.trim())
      current = ''
      continue
    }
    current += ch
  }
  parts.push(current.trim())
  return parts.filter((part) => part !== '')
}

/** Find the index of the `)` that closes the `(` at `open`. */
function matchParen(source: string, open: number): number {
  let depth = 0
  let quote: string | null = null
  for (let i = open; i < source.length; i++) {
    const ch = source[i]
    if (quote) {
      if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(') depth++
    else if (ch === ')') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/** Split a column definition into its declared type and its modifiers. */
function splitTypeAndModifiers(rest: string): { type: string; modifiers: string } {
  let depth = 0
  let quote: string | null = null
  let i = 0
  for (; i < rest.length; i++) {
    const ch = rest[i]
    if (quote) {
      if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(') {
      depth++
      continue
    }
    if (ch === ')') {
      depth--
      continue
    }
    if (depth > 0) continue
    if (/[A-Za-z_]/.test(ch)) {
      let j = i
      while (j < rest.length && /[A-Za-z0-9_]/.test(rest[j])) j++
      const word = rest.slice(i, j).toLowerCase()
      if (MODIFIER_WORDS.has(word)) break
      i = j - 1
      continue
    }
  }
  return { type: rest.slice(0, i).trim(), modifiers: rest.slice(i).trim() }
}

/** Read the `REFERENCES table (column)` clause of a column definition. */
function readReference(modifiers: string): { table: string; column: string } | null {
  const match = /\breferences\b/i.exec(modifiers)
  if (!match) return null
  const table = readIdentifier(modifiers, match.index + match[0].length)
  let column = ''
  let index = table.end
  while (index < modifiers.length && /\s/.test(modifiers[index])) index++
  if (modifiers[index] === '(') {
    const close = matchParen(modifiers, index)
    if (close !== -1) {
      const inner = modifiers.slice(index + 1, close)
      const first = readIdentifier(inner, 0)
      column = unquoteIdentifier(first.raw)
      index = close + 1
    }
  }
  if (!table.raw) return null
  return { table: unquoteIdentifier(table.raw), column: column || 'id' }
}

/** Parse a single column definition. */
function parseColumn(definition: string): ErColumn | null {
  const text = definition.trim()
  if (!text) return null
  const name = readIdentifier(text, 0)
  if (!name.raw) return null
  const rest = text.slice(name.end).trim()
  const { type, modifiers } = splitTypeAndModifiers(rest)
  const lower = modifiers.toLowerCase()
  const primaryKey = /\bprimary\s+key\b/.test(lower)
  const unique = /\bunique\b/.test(lower)
  const notNull = /\bnot\s+null\b/.test(lower) || primaryKey || unique
  return {
    name: unquoteIdentifier(name.raw),
    type: type || 'unknown',
    primaryKey,
    notNull,
    unique,
    references: readReference(modifiers),
  }
}

/** Read the parenthesised column list of a table-level key constraint. */
function readColumnList(text: string): string[] {
  const open = text.indexOf('(')
  if (open === -1) return []
  const close = matchParen(text, open)
  if (close === -1) return []
  return splitTopLevel(text.slice(open + 1, close)).map((part) => {
    const identifier = readIdentifier(part, 0)
    return unquoteIdentifier(identifier.raw)
  })
}

/** Split `schema.table` into its two halves. */
function splitQualified(name: string): { schema: string | null; table: string } {
  const parts = name.split('.')
  if (parts.length === 1) return { schema: null, table: unquoteIdentifier(parts[0]) }
  return {
    schema: unquoteIdentifier(parts[parts.length - 2]),
    table: unquoteIdentifier(parts[parts.length - 1]),
  }
}

/**
 * Parse every `CREATE TABLE` statement in a SQL script.
 *
 * Statements other than `CREATE TABLE` are ignored. The result is a model the
 * diagram can be drawn from, together with any warnings about parts that
 * could not be read.
 */
export function parseCreateTables(sql: string): ErModel {
  const source = stripComments(sql)
  const tables: ErTable[] = []
  const relations: ErRelation[] = []
  const warnings: string[] = []

  const create = /create\s+(?:global\s+|local\s+|temporary\s+|temp\s+)?table\s+(?:if\s+not\s+exists\s+)?/gi

  while (create.exec(source) !== null) {
    const name = readIdentifier(source, create.lastIndex)
    create.lastIndex = name.end

    const open = source.indexOf('(', name.end)
    if (open === -1) {
      warnings.push(`The table "${name.raw}" has no column list, so it was skipped.`)
      continue
    }
    const close = matchParen(source, open)
    if (close === -1) {
      warnings.push(`The column list of "${name.raw}" is not closed, so it was skipped.`)
      continue
    }
    create.lastIndex = close + 1

    const qualified = splitQualified(name.raw)
    const table: ErTable = {
      name: qualified.table,
      schema: qualified.schema,
      columns: [],
      primaryKey: [],
    }

    for (const part of splitTopLevel(source.slice(open + 1, close))) {
      const lower = part.toLowerCase()
      const withoutConstraint = lower.replace(/^constraint\s+("?[\w$]+"?|\[[^\]]+\]|`[^`]+`)\s+/, '')

      if (/^(primary\s+key|foreign\s+key|unique|check|index|key|exclude)\b/.test(withoutConstraint)) {
        if (/^primary\s+key\b/.test(withoutConstraint)) {
          const columns = readColumnList(part)
          table.primaryKey.push(...columns)
          for (const columnName of columns) {
            const column = table.columns.find((item) => item.name === columnName)
            if (column) {
              column.primaryKey = true
              column.notNull = true
            }
          }
        } else if (/^foreign\s+key\b/.test(withoutConstraint)) {
          const columns = readColumnList(part)
          const reference = readReference(part)
          if (reference && columns.length > 0) {
            relations.push({
              fromTable: table.name,
              fromColumn: columns[0],
              toTable: splitQualified(reference.table).table,
              toColumn: reference.column,
            })
          } else {
            warnings.push(
              `A foreign key on "${table.name}" could not be read and was left off the diagram.`,
            )
          }
        }
        continue
      }

      const column = parseColumn(part)
      if (column) {
        table.columns.push(column)
        if (column.primaryKey && !table.primaryKey.includes(column.name)) {
          table.primaryKey.push(column.name)
        }
        if (column.references) {
          relations.push({
            fromTable: table.name,
            fromColumn: column.name,
            toTable: splitQualified(column.references.table).table,
            toColumn: column.references.column,
          })
        }
      } else {
        warnings.push(`A column definition in "${table.name}" could not be read.`)
      }
    }

    tables.push(table)
  }

  if (tables.length === 0 && sql.trim() !== '') {
    warnings.push('No CREATE TABLE statements were found in the text.')
  }

  return { tables, relations, warnings }
}

/* ------------------------------------------------------------- drawing --- */

/** A placed table box. */
export interface ErBox {
  table: ErTable
  x: number
  y: number
  width: number
  height: number
}

/** The placed boxes plus the overall canvas size. */
export interface ErLayout {
  boxes: ErBox[]
  width: number
  height: number
}

/** How the diagram should be drawn. */
export interface ErOptions {
  /** How many tables sit side by side before wrapping. */
  columnsPerRow: number
  /** The width of a table box in pixels. */
  boxWidth: number
  /** Whether to show each column's type. */
  showTypes: boolean
  /** Whether to draw the relationships. */
  showRelations: boolean
}

export const DEFAULT_ER_OPTIONS: ErOptions = {
  columnsPerRow: 3,
  boxWidth: 230,
  showTypes: true,
  showRelations: true,
}

const HEADER_HEIGHT = 34
const ROW_HEIGHT = 22
const BOX_PADDING = 8
const GAP_X = 58
const GAP_Y = 52
const MARGIN = 24

/** Place every table into a grid. */
export function layoutTables(tables: ErTable[], options: ErOptions): ErLayout {
  const perRow = Math.max(1, Math.min(options.columnsPerRow, 6))
  const width = Math.max(120, options.boxWidth)
  const boxes: ErBox[] = []
  let y = MARGIN
  let widest = 0

  for (let index = 0; index < tables.length; index += perRow) {
    const row = tables.slice(index, index + perRow)
    const rowBoxes = row.map((table, column) => {
      const height = HEADER_HEIGHT + table.columns.length * ROW_HEIGHT + BOX_PADDING
      return {
        table,
        x: MARGIN + column * (width + GAP_X),
        y,
        width,
        height,
      }
    })
    const rowHeight = rowBoxes.reduce((max, box) => Math.max(max, box.height), 0)
    boxes.push(...rowBoxes)
    widest = Math.max(widest, rowBoxes.length * width + (rowBoxes.length - 1) * GAP_X)
    y += rowHeight + GAP_Y
  }

  return {
    boxes,
    width: widest + MARGIN * 2,
    height: Math.max(y - GAP_Y + MARGIN, MARGIN * 2),
  }
}

interface Point {
  x: number
  y: number
}

/** Work out where an edge should start and end on the two boxes. */
function anchors(a: ErBox, b: ErBox): { from: Point; to: Point } {
  const aX = a.x + a.width / 2
  const aY = a.y + a.height / 2
  const bX = b.x + b.width / 2
  const bY = b.y + b.height / 2
  const dx = bX - aX
  const dy = bY - aY

  if (Math.abs(dx) >= Math.abs(dy)) {
    if (dx > 0) {
      return { from: { x: a.x + a.width, y: aY }, to: { x: b.x, y: bY } }
    }
    return { from: { x: a.x, y: aY }, to: { x: b.x + b.width, y: bY } }
  }
  if (dy > 0) {
    return { from: { x: aX, y: a.y + a.height }, to: { x: bX, y: b.y } }
  }
  return { from: { x: aX, y: a.y }, to: { x: bX, y: b.y + b.height } }
}

/** Escape the five characters that matter inside XML text. */
function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Shorten text so it fits inside a table box. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text
  return `${text.slice(0, Math.max(1, max - 1))}…`
}

/** Render the crow's foot that marks the "many" side of a relationship. */
function manyFoot(at: Point, direction: Point): string {
  const length = Math.hypot(direction.x, direction.y) || 1
  const u = { x: direction.x / length, y: direction.y / length }
  const perp = { x: -u.y, y: u.x }
  const apex = { x: at.x + u.x * 20, y: at.y + u.y * 20 }
  const prongs = [-10, 0, 10].map((offset) => ({
    x: at.x + perp.x * offset,
    y: at.y + perp.y * offset,
  }))
  return prongs
    .map((prong) => `M ${apex.x.toFixed(1)} ${apex.y.toFixed(1)} L ${prong.x.toFixed(1)} ${prong.y.toFixed(1)}`)
    .join(' ')
}

/** Render the single tick that marks the "one" side of a relationship. */
function oneFoot(at: Point, direction: Point): string {
  const length = Math.hypot(direction.x, direction.y) || 1
  const u = { x: direction.x / length, y: direction.y / length }
  const perp = { x: -u.y, y: u.x }
  const a = { x: at.x + perp.x * 9, y: at.y + perp.y * 9 }
  const b = { x: at.x - perp.x * 9, y: at.y - perp.y * 9 }
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
}

/**
 * Draw the model as a standalone SVG document.
 *
 * The result is a plain string so it can be shown inline, downloaded as a
 * `.svg` file or pasted into any editor.
 */
export function renderErSvg(model: ErModel, options: ErOptions = DEFAULT_ER_OPTIONS): string {
  const layout = layoutTables(model.tables, options)
  const byName = new Map<string, ErBox>()
  for (const box of layout.boxes) byName.set(box.table.name.toLowerCase(), box)

  const parts: string[] = []

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}" font-family="'Space Grotesk','Inter',system-ui,sans-serif">`,
  )
  parts.push(`<rect x="0" y="0" width="${layout.width}" height="${layout.height}" fill="#F7F5EF"/>`)

  // The shadows, drawn first so every box sits on top of them.
  for (const box of layout.boxes) {
    parts.push(
      `<rect x="${box.x + 5}" y="${box.y + 5}" width="${box.width}" height="${box.height}" fill="#171717"/>`,
    )
  }

  for (const box of layout.boxes) {
    const { table } = box
    parts.push(
      `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" fill="#FFFFFF" stroke="#171717" stroke-width="2.5"/>`,
    )
    parts.push(
      `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${HEADER_HEIGHT}" fill="#FFE45C" stroke="#171717" stroke-width="2.5"/>`,
    )
    parts.push(
      `<text x="${box.x + 10}" y="${box.y + 22}" font-size="14" font-weight="700" fill="#171717">${escapeXml(clip(table.name, 28))}</text>`,
    )
    if (table.schema) {
      parts.push(
        `<text x="${box.x + box.width - 10}" y="${box.y + 22}" font-size="10" text-anchor="end" fill="#555">${escapeXml(table.schema)}</text>`,
      )
    }

    table.columns.forEach((column, index) => {
      const y = box.y + HEADER_HEIGHT + index * ROW_HEIGHT + 15
      const marker = column.primaryKey ? '🔑' : column.references ? '↗' : ''
      parts.push(
        `<text x="${box.x + 10}" y="${y}" font-size="11.5" fill="#171717">${escapeXml(clip(`${marker} ${column.name}`, 24))}</text>`,
      )
      if (options.showTypes) {
        parts.push(
          `<text x="${box.x + box.width - 10}" y="${y}" font-size="10.5" text-anchor="end" fill="#666" font-family="'JetBrains Mono','SFMono-Regular',monospace">${escapeXml(clip(column.type, 14))}</text>`,
        )
      }
    })
  }

  if (options.showRelations) {
    const drawn = new Set<string>()
    for (const relation of model.relations) {
      const from = byName.get(relation.fromTable.toLowerCase())
      const to = byName.get(relation.toTable.toLowerCase())
      if (!from || !to) continue
      const key = `${relation.fromTable}.${relation.fromColumn}->${relation.toTable}.${relation.toColumn}`
      if (drawn.has(key)) continue
      drawn.add(key)

      if (from === to) {
        // A self-reference loops out of the right-hand side of the box.
        const x = from.x + from.width
        const top = from.y + from.height * 0.32
        const bottom = from.y + from.height * 0.68
        const out = x + 46
        parts.push(
          `<path d="M ${x} ${top} L ${out} ${top} L ${out} ${bottom} L ${x} ${bottom}" fill="none" stroke="#171717" stroke-width="2"/>`,
        )
        parts.push(
          `<path d="${manyFoot({ x, y: top }, { x: 1, y: 0 })}" fill="none" stroke="#171717" stroke-width="2"/>`,
        )
        parts.push(
          `<path d="${oneFoot({ x, y: bottom }, { x: 1, y: 0 })}" fill="none" stroke="#171717" stroke-width="2"/>`,
        )
        continue
      }

      const { from: start, to: end } = anchors(from, to)
      const direction = { x: end.x - start.x, y: end.y - start.y }
      parts.push(
        `<line x1="${start.x.toFixed(1)}" y1="${start.y.toFixed(1)}" x2="${end.x.toFixed(1)}" y2="${end.y.toFixed(1)}" stroke="#171717" stroke-width="2"/>`,
      )
      parts.push(`<path d="${manyFoot(start, direction)}" fill="none" stroke="#171717" stroke-width="2"/>`)
      parts.push(`<path d="${oneFoot(end, direction)}" fill="none" stroke="#171717" stroke-width="2"/>`)
    }
  }

  parts.push('</svg>')
  return parts.join('\n')
}
