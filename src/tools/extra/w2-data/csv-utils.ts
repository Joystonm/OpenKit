/**
 * CSV helpers for the wave-two data tools.
 *
 * These are deliberately local to this folder: parsing always goes through
 * Papa Parse so quoted fields and embedded newlines behave correctly, and
 * nothing ever touches the network.
 */
import { parse as parseRaw, unparse as unparseRaw } from 'papaparse'

/** A parsed CSV file: one header row plus a matrix of string cells. */
export interface ParsedCsv {
  headers: string[]
  rows: string[][]
  /** Human readable parse warnings. Never fatal. */
  errors: string[]
  /** The delimiter that was actually used. */
  delimiter: string
}

/** The delimiter candidates this tool understands. */
export const DELIMITER_CANDIDATES = [
  { value: ',', label: 'Comma  ,' },
  { value: ';', label: 'Semicolon  ;' },
  { value: '\t', label: 'Tab' },
  { value: '|', label: 'Pipe  |' },
] as const

/** The delimiter used by a document, plus how sure we are about it. */
export interface DelimiterGuess {
  delimiter: string
  label: string
  /** 0–1. How consistently the delimiter splits the lines. */
  confidence: number
  /** How many fields the first line produced. */
  fields: number
}

/** The quote characters a document uses. */
export interface QuoteStyle {
  /** The quote character in use, or an empty string when there is none. */
  character: string
  label: string
  /** How many quoted fields were found. */
  quotedFields: number
  /** True when the document mixes quote characters. */
  mixed: boolean
}

/** Everything the delimiter detector found out about a block of text. */
export interface DelimiterReport {
  guess: DelimiterGuess
  quotes: QuoteStyle
  /** Every candidate scored, best first. */
  candidates: DelimiterGuess[]
  /** True when every non-empty line produced the same field count. */
  consistent: boolean
  /** The field count of each non-empty line. */
  fieldCounts: number[]
}

/** Count occurrences of a delimiter that sit outside quoted fields. */
function countDelimiter(line: string, delimiter: string): number {
  let count = 0
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i += 1
        continue
      }
      inQuotes = !inQuotes
    } else if (char === delimiter && !inQuotes) {
      count += 1
    }
  }
  return count
}

/** The non-empty lines of a document. */
function contentLines(text: string): string[] {
  return text
    .split(/\r\n|\r|\n/)
    .filter((line) => line.trim().length > 0)
}

/** Score one delimiter candidate against a document. */
function scoreDelimiter(text: string, delimiter: string): DelimiterGuess {
  const lines = contentLines(text).slice(0, 25)
  const label = DELIMITER_CANDIDATES.find((candidate) => candidate.value === delimiter)?.label ?? delimiter

  if (lines.length === 0) {
    return { delimiter, label, confidence: 0, fields: 1 }
  }

  const counts = lines.map((line) => countDelimiter(line, delimiter))
  const first = counts[0]
  const consistent = counts.filter((count) => count === first).length
  const confidence = consistent / lines.length
  const fields = first + 1

  // A delimiter that appears once per line and on most lines wins.
  const score = first * confidence
  return { delimiter, label, confidence, fields, ...(score >= 0 ? {} : {}) }
}

/**
 * Analyse a block of text: guess the delimiter and the quote style.
 *
 * Every candidate is scored so the UI can show the runner-up too.
 */
export function analyseDelimiters(text: string): DelimiterReport {
  const candidates = DELIMITER_CANDIDATES.map((candidate) => scoreDelimiter(text, candidate.value))
  const ranked = [...candidates].sort((a, b) => {
    const scoreA = (a.fields - 1) * a.confidence
    const scoreB = (b.fields - 1) * b.confidence
    if (scoreB !== scoreA) return scoreB - scoreA
    return a.label.localeCompare(b.label)
  })

  const guess = ranked[0]
  const lines = contentLines(text).slice(0, 25)
  const fieldCounts = lines.map((line) => countDelimiter(line, guess.delimiter) + 1)
  const consistent = fieldCounts.every((count) => count === fieldCounts[0])

  return {
    guess,
    quotes: detectQuoteStyle(text),
    candidates: ranked,
    consistent,
    fieldCounts,
  }
}

/** Work out which quote character a document uses. */
export function detectQuoteStyle(text: string): QuoteStyle {
  const doubleCount = (text.match(/"/g) ?? []).length

  // A quoted field starts with a quote straight after a delimiter.
  const doubleFields = (text.match(/[,;\t|]"/g) ?? []).length
  const singleFields = (text.match(/[,;\t|]'/g) ?? []).length

  const mixed = doubleFields > 0 && singleFields > 0

  if (doubleFields > 0 || (doubleCount > 0 && singleFields === 0)) {
    return { character: '"', label: 'Double quotes  "', quotedFields: doubleFields, mixed }
  }
  if (singleFields > 0) {
    return { character: "'", label: 'Single quotes  ', quotedFields: singleFields, mixed }
  }
  return { character: '', label: 'No quotes', quotedFields: 0, mixed: false }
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
export function parseCsv(text: string, delimiter: string): ParsedCsv {
  const clean = text.replace(/^﻿/, '')
  if (clean.trim().length === 0) {
    return { headers: [], rows: [], errors: [], delimiter }
  }

  let result: { data: string[][]; errors: { message: string; row?: number }[] }
  try {
    result = parseRaw<string[]>(clean, {
      delimiter,
      skipEmptyLines: 'greedy',
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown parser error.'
    return { headers: [], rows: [], errors: [message], delimiter }
  }

  const errors = (result.errors ?? []).slice(0, 6).map((issue) => {
    const row = typeof issue.row === 'number' ? ` (row ${issue.row + 1})` : ''
    return `${issue.message}${row}`
  })

  const data = result.data ?? []
  if (data.length === 0) {
    return { headers: [], rows: [], errors, delimiter }
  }

  const headers = makeUniqueHeaders(data[0])
  const rows = data.slice(1).map((row) => headers.map((_, index) => row[index] ?? ''))
  return { headers, rows, errors, delimiter }
}

/** Serialise a header row and cell matrix back into CSV text. */
export function toCsv(headers: string[], rows: string[][], delimiter = ','): string {
  if (headers.length === 0) return ''
  const body = rows.map((row) => headers.map((_, index) => row[index] ?? ''))
  const text = unparseRaw([headers, ...body], { delimiter, newline: '\r\n' })
  // Every record ends with a line break so the file opens cleanly everywhere.
  return text.endsWith('\r\n') ? text : `${text}\r\n`
}

/* -------------------------------------------------------------------------- */
/* Column statistics                                                           */
/* -------------------------------------------------------------------------- */

/** The statistics computed for one column. */
export interface ColumnStats {
  name: string
  /** How many values the column holds. */
  count: number
  /** How many of those values are empty. */
  missing: number
  /** How many distinct values the column holds. */
  unique: number
  /** The smallest value — numeric when the column is numeric. */
  min: string
  /** The largest value — numeric when the column is numeric. */
  max: string
  /** The arithmetic mean, or null when the column is not numeric. */
  mean: number | null
  /** The median, or null when the column is not numeric. */
  median: number | null
  /** True when every value in the column is a number. */
  numeric: boolean
  /** The most common value. */
  mode: string
}

/** True when the text looks like a plain number. */
export function isNumericText(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed === '') return false
  return /^[+-]?(\d+|\d*\.\d+|\d+\.\d*)([eE][+-]?\d+)?$/.test(trimmed)
}

/** The median of a list of numbers. */
export function medianOf(numbers: number[]): number {
  if (numbers.length === 0) return 0
  const sorted = [...numbers].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[middle]
  return (sorted[middle - 1] + sorted[middle]) / 2
}

/** Compute per-column statistics for a parsed CSV. */
export function computeColumnStats(headers: string[], rows: string[][]): ColumnStats[] {
  return headers.map((name, index) => {
    const values = rows.map((row) => (row[index] ?? '').trim())
    const present = values.filter((value) => value !== '')
    const missing = values.length - present.length
    const unique = new Set(present).size

    const numericValues = present.filter(isNumericText).map(Number)
    const numeric = present.length > 0 && numericValues.length === present.length

    let min = ''
    let max = ''
    let mean: number | null = null
    let median: number | null = null

    if (numeric) {
      min = String(Math.min(...numericValues))
      max = String(Math.max(...numericValues))
      const total = numericValues.reduce((sum, value) => sum + value, 0)
      mean = total / numericValues.length
      median = medianOf(numericValues)
    } else if (present.length > 0) {
      const sorted = [...present].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      min = sorted[0]
      max = sorted[sorted.length - 1]
    }

    let mode = ''
    let bestCount = 0
    const tally = new Map<string, number>()
    for (const value of present) {
      const count = (tally.get(value) ?? 0) + 1
      tally.set(value, count)
      if (count > bestCount) {
        bestCount = count
        mode = value
      }
    }

    return {
      name,
      count: present.length,
      missing,
      unique,
      min,
      max,
      mean,
      median,
      numeric,
      mode,
    }
  })
}

/* -------------------------------------------------------------------------- */
/* Pivot table                                                                 */
/* -------------------------------------------------------------------------- */

/** How the values of a pivot cell are aggregated. */
export type PivotAggregate = 'sum' | 'count' | 'average' | 'min' | 'max'

/** The configuration of a pivot table. */
export interface PivotConfig {
  /** The column whose values become the pivot rows. */
  rowField: string
  /** The column whose values become the pivot columns. */
  columnField: string
  /** The column whose values are aggregated. */
  valueField: string
  aggregate: PivotAggregate
}

/** The result of building a pivot table. */
export interface PivotResult {
  /** The header row of the pivot table. */
  headers: string[]
  /** The body rows of the pivot table. */
  rows: string[][]
  /** How many cells were aggregated. */
  cells: number
  /** How many source rows were skipped. */
  skipped: number
}

/**
 * Build a pivot table from a parsed CSV.
 *
 * Row and column fields become the axes; the value field is aggregated into
 * each cell. When there is no column field every row lands in a single
 * "value" column.
 */
export function buildPivot(
  headers: string[],
  rows: string[][],
  config: PivotConfig,
): PivotResult {
  const rowIndex = headers.indexOf(config.rowField)
  const columnIndex = headers.indexOf(config.columnField)
  const valueIndex = headers.indexOf(config.valueField)

  if (rowIndex === -1) {
    return { headers: [], rows: [], cells: 0, skipped: rows.length }
  }

  const rowLabels: string[] = []
  const rowSeen = new Map<string, number>()
  const columnLabels: string[] = []
  const columnSeen = new Map<string, number>()

  // cellValues[rowLabel][columnLabel] holds the raw values for that cell.
  const cellValues = new Map<string, Map<string, number[]>>()
  const cellCounts = new Map<string, Map<string, number>>()
  let skipped = 0

  const ensureRow = (label: string): number => {
    let index = rowSeen.get(label)
    if (index === undefined) {
      index = rowLabels.length
      rowSeen.set(label, index)
      rowLabels.push(label)
    }
    return index
  }

  const ensureColumn = (label: string): number => {
    let index = columnSeen.get(label)
    if (index === undefined) {
      index = columnLabels.length
      columnSeen.set(label, index)
      columnLabels.push(label)
    }
    return index
  }

  for (const row of rows) {
    const rowLabel = (row[rowIndex] ?? '').trim()
    if (rowLabel === '') {
      skipped += 1
      continue
    }
    const columnLabel =
      columnIndex === -1 ? 'value' : (row[columnIndex] ?? '').trim() || '(blank)'

    ensureRow(rowLabel)
    ensureColumn(columnLabel)

    const rowKey = rowLabel
    let rowCells = cellValues.get(rowKey)
    if (!rowCells) {
      rowCells = new Map()
      cellValues.set(rowKey, rowCells)
    }
    let columnCells = rowCells.get(columnLabel)
    if (!columnCells) {
      columnCells = []
      rowCells.set(columnLabel, columnCells)
    }

    let rowCounts = cellCounts.get(rowKey)
    if (!rowCounts) {
      rowCounts = new Map()
      cellCounts.set(rowKey, rowCounts)
    }
    rowCounts.set(columnLabel, (rowCounts.get(columnLabel) ?? 0) + 1)

    if (config.aggregate !== 'count') {
      const raw = valueIndex === -1 ? '' : (row[valueIndex] ?? '').trim()
      const numeric = Number(raw)
      if (raw !== '' && Number.isFinite(numeric)) columnCells.push(numeric)
    }
  }

  // Order the axes so the table reads predictably.
  rowLabels.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  columnLabels.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

  const aggregateCell = (rowLabel: string, columnLabel: string): string => {
    const values = cellValues.get(rowLabel)?.get(columnLabel) ?? []
    const count = cellCounts.get(rowLabel)?.get(columnLabel) ?? 0

    if (config.aggregate === 'count') return String(count)
    if (values.length === 0) return ''

    const total = values.reduce((sum, value) => sum + value, 0)
    switch (config.aggregate) {
      case 'sum':
        return String(round(total))
      case 'average':
        return String(round(total / values.length))
      case 'min':
        return String(round(Math.min(...values)))
      case 'max':
        return String(round(Math.max(...values)))
      default:
        return String(round(total))
    }
  }

  const pivotHeaders = [config.rowField, ...columnLabels]
  const pivotRows = rowLabels.map((rowLabel) => [
    rowLabel,
    ...columnLabels.map((columnLabel) => aggregateCell(rowLabel, columnLabel)),
  ])

  let cells = 0
  for (const rowLabel of rowLabels) {
    for (const columnLabel of columnLabels) {
      if ((cellCounts.get(rowLabel)?.get(columnLabel) ?? 0) > 0) cells += 1
    }
  }

  return { headers: pivotHeaders, rows: pivotRows, cells, skipped }
}

/** Round to a sensible number of decimals for display. */
export function round(value: number, decimals = 4): number {
  if (!Number.isFinite(value)) return 0
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/* -------------------------------------------------------------------------- */
/* Transpose                                                                   */
/* -------------------------------------------------------------------------- */

/** The result of transposing a table. */
export interface TransposeResult {
  headers: string[]
  rows: string[][]
}

/**
 * Transpose a table so rows become columns.
 *
 * With `firstRowIsHeader` the header row stays as the header: the original
 * column labels become the first column of the result and every original
 * record becomes a column of the result.
 *
 * Without it the header row is treated as data, so the result is a plain
 * matrix transpose with one row per original column.
 */
export function transposeTable(
  headers: string[],
  rows: string[][],
  firstRowIsHeader: boolean,
): TransposeResult {
  // The records that become the columns of the result.
  const records = firstRowIsHeader ? rows : [headers, ...rows]
  const width = headers.length

  if (records.length === 0 && width === 0) return { headers: [], rows: [] }

  const columnCount = Math.max(width, ...records.map((row) => row.length))
  const newRows: string[][] = []

  for (let column = 0; column < columnCount; column += 1) {
    const line: string[] = []
    if (firstRowIsHeader) line.push(headers[column] ?? `Column ${column + 1}`)
    for (const record of records) line.push(record[column] ?? '')
    newRows.push(line)
  }

  const width2 = firstRowIsHeader ? records.length + 1 : records.length
  const newHeaders = Array.from({ length: width2 }, (_, index) =>
    index === 0 ? '' : `#${index}`,
  )

  return { headers: newHeaders, rows: newRows }
}
