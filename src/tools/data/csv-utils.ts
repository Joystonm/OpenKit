/**
 * Shared CSV helpers used by every data tool.
 *
 * Parsing always goes through papaparse so quoted fields, embedded newlines
 * and custom delimiters behave the way users expect. Nothing here touches the
 * network — all work happens in the browser.
 */
import { parse as parseRaw, unparse as unparseRaw } from 'papaparse'

/** A parsed CSV file: one header row plus a matrix of string cells. */
export interface ParsedCsv {
  headers: string[]
  rows: string[][]
  /** Human readable parse warnings. These are never fatal. */
  errors: string[]
  /** The delimiter that was actually used. */
  delimiter: string
}

/** Delimiter choices offered in the UI. */
export const DELIMITER_OPTIONS = [
  { value: 'auto', label: 'Auto-detect' },
  { value: ',', label: 'Comma  ,' },
  { value: ';', label: 'Semicolon  ;' },
  { value: '\t', label: 'Tab' },
  { value: '|', label: 'Pipe  |' },
] as const

export type DelimiterChoice = (typeof DELIMITER_OPTIONS)[number]['value']

/** The value every delimiter option resolves to once "auto" has run. */
export function resolveDelimiter(text: string, choice: DelimiterChoice): string {
  return choice === 'auto' ? detectDelimiter(text) : choice
}

/** Count occurrences of a delimiter that sit outside quoted fields. */
function countDelimiter(line: string, delimiter: string): number {
  let count = 0
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i += 1
        continue
      }
      inQuotes = !inQuotes
    } else if (ch === delimiter && !inQuotes) {
      count += 1
    }
  }
  return count
}

/** Guess the delimiter used by a CSV document. */
export function detectDelimiter(text: string): string {
  const lines = text
    .split(/\r\n|\r|\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, 8)
  if (lines.length === 0) return ','

  let best = ','
  let bestScore = -1
  for (const delimiter of [',', ';', '\t', '|']) {
    const first = countDelimiter(lines[0], delimiter)
    if (first === 0) continue
    const consistent = lines.filter((line) => countDelimiter(line, delimiter) === first).length
    const score = first * consistent
    if (score > bestScore) {
      bestScore = score
      best = delimiter
    }
  }
  return best
}

/** Make header names unique and never blank. */
export function makeUniqueHeaders(cells: string[]): string[] {
  const seen = new Map<string, number>()
  return cells.map((cell, index) => {
    const base = (cell ?? '').trim() || `Column ${index + 1}`
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    return count === 0 ? base : `${base} (${count + 1})`
  })
}

/** Parse a CSV document into a header row and a cell matrix. */
export function parseCsv(text: string, delimiter: DelimiterChoice = 'auto'): ParsedCsv {
  const resolved = resolveDelimiter(text, delimiter)
  const clean = text.replace(/^\uFEFF/, '')

  let result: { data: string[][]; errors: { message: string; row?: number }[] }
  try {
    result = parseRaw<string[]>(clean, {
      delimiter: resolved,
      skipEmptyLines: 'greedy',
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown parser error.'
    return { headers: [], rows: [], errors: [message], delimiter: resolved }
  }

  const errors = (result.errors ?? []).slice(0, 6).map((issue) => {
    const row = typeof issue.row === 'number' ? ` (row ${issue.row + 1})` : ''
    return `${issue.message}${row}`
  })

  const data = result.data ?? []
  if (data.length === 0) {
    return { headers: [], rows: [], errors, delimiter: resolved }
  }

  const headers = makeUniqueHeaders(data[0])
  const rows = data.slice(1).map((row) => headers.map((_, index) => row[index] ?? ''))
  return { headers, rows, errors, delimiter: resolved }
}

/** Serialise a header row and cell matrix back into CSV text. */
export function toCsv(headers: string[], rows: string[][], delimiter = ','): string {
  if (headers.length === 0) return ''
  const body = rows.map((row) => headers.map((_, index) => row[index] ?? ''))
  return unparseRaw([headers, ...body], { delimiter, newline: '\r\n' })
}

/** The kinds of value a column can hold. */
export type ColumnType = 'integer' | 'decimal' | 'boolean' | 'date' | 'text'

/** Values that mean "no value" in a spreadsheet. */
export const NULL_TOKENS = ['', 'na', 'n/a', 'null', 'nil', 'none', 'nan', 'undefined', '-', '?']

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/**
 * Convert a common date-ish string into an ISO date (or ISO timestamp).
 * Returns `null` when the value is not a date we recognise.
 */
export function normaliseDate(value: string): string | null {
  const text = value.trim()
  if (!text) return null

  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (match) return `${match[1]}-${pad2(Number(match[2]))}-${pad2(Number(match[3]))}`

  match = text.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/)
  if (match) return `${match[1]}-${pad2(Number(match[2]))}-${pad2(Number(match[3]))}`

  match = text.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/,
  )
  if (match) {
    return `${match[1]}-${pad2(Number(match[2]))}-${pad2(Number(match[3]))}T${pad2(
      Number(match[4]),
    )}:${match[5]}:${match[6] ?? '00'}`
  }

  match = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (match) {
    const first = Number(match[1])
    const second = Number(match[2])
    let day = first
    let month = second
    if (first <= 12 && second > 12) {
      day = second
      month = first
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${match[3]}-${pad2(month)}-${pad2(day)}`
    }
    return null
  }

  match = text.match(/^(\d{1,2})[\s-]([A-Za-z]{3,})[\s-](\d{4})$/)
  if (match) {
    const month = MONTHS[match[2].slice(0, 3).toLowerCase()]
    if (month) return `${match[3]}-${pad2(month)}-${pad2(Number(match[1]))}`
  }

  match = text.match(/^([A-Za-z]{3,})[\s-](\d{1,2}),?[\s-](\d{4})$/)
  if (match) {
    const month = MONTHS[match[1].slice(0, 3).toLowerCase()]
    if (month) return `${match[3]}-${pad2(month)}-${pad2(Number(match[2]))}`
  }

  return null
}

/** True when the value looks like a date we can normalise. */
export function isDateLike(value: string): boolean {
  return normaliseDate(value) !== null
}

/** True when the value looks like a plain number (optionally signed/scientific). */
export function isNumeric(value: string): boolean {
  return /^[+-]?(\d+|\d*\.\d+|\d+\.\d*)([eE][+-]?\d+)?$/.test(value.trim())
}

/** True when the value looks like an integer. */
export function isInteger(value: string): boolean {
  return /^[+-]?\d+$/.test(value.trim())
}

/** Detect the dominant type of a column. */
export function detectColumnType(values: string[]): ColumnType {
  let total = 0
  let numeric = 0
  let integer = 0
  let boolean = 0
  let date = 0

  for (const raw of values) {
    const value = raw.trim()
    if (!value) continue
    total += 1
    if (isNumeric(value)) {
      numeric += 1
      if (isInteger(value)) integer += 1
    } else if (/^(true|false|yes|no|y|n)$/i.test(value)) {
      boolean += 1
    } else if (isDateLike(value)) {
      date += 1
    }
  }

  if (total === 0) return 'text'
  if (boolean / total >= 0.9) return 'boolean'
  if (numeric / total >= 0.9) return integer === numeric ? 'integer' : 'decimal'
  if (date / total >= 0.9) return 'date'
  return 'text'
}

/** Infer the type of every column. */
export function inferTypes(headers: string[], rows: string[][]): ColumnType[] {
  return headers.map((_, index) => detectColumnType(rows.map((row) => row[index] ?? '')))
}

/** Escape a value for use inside HTML text or an attribute. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Escape a value for use as XML character data or an attribute value. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Escape a value so it can sit inside a Markdown table cell. */
export function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br />')
}

/** Escape a value for a SQL single-quoted string literal. */
export function escapeSqlString(value: string): string {
  return value.replace(/'/g, "''")
}

/** True when the value should be treated as "missing". */
export function isMissingValue(value: string): boolean {
  return NULL_TOKENS.includes(value.trim().toLowerCase())
}

/** The SQL type that best matches a detected column type. */
export function sqlTypeFor(type: ColumnType): string {
  switch (type) {
    case 'integer':
      return 'INTEGER'
    case 'decimal':
      return 'REAL'
    case 'boolean':
      return 'BOOLEAN'
    case 'date':
      return 'DATE'
    default:
      return 'TEXT'
  }
}

/** A safe SQL identifier derived from a header name. */
export function sqlIdentifier(name: string, fallback: string): string {
  const cleaned = name
    .trim()
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^(\d)/, '_$1')
  return cleaned || fallback
}

/** Format a number without exponent noise for display. */
export function formatNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—'
  return Number.isInteger(value) ? String(value) : value.toFixed(decimals)
}
