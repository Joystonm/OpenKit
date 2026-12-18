/**
 * Conversions between the plain-text formats handled by the batch converter.
 *
 * Everything is local — no network calls, no uploads.
 */
import { parse as parseRaw, unparse as unparseRaw } from 'papaparse'
import { markdownToHtml, stripMarkdown } from '@/utils/text'
import { escapeXml, htmlToMarkdown, htmlToText, textToHtml } from './doc-utils'

export type Format = 'txt' | 'md' | 'csv' | 'json' | 'html'

export const FORMAT_OPTIONS: { value: Format; label: string; extension: string }[] = [
  { value: 'txt', label: 'Plain text (.txt)', extension: 'txt' },
  { value: 'md', label: 'Markdown (.md)', extension: 'md' },
  { value: 'csv', label: 'CSV (.csv)', extension: 'csv' },
  { value: 'json', label: 'JSON array (.json)', extension: 'json' },
  { value: 'html', label: 'HTML (.html)', extension: 'html' },
]

/** Guess the format of a file from its name and contents. */
export function detectFormat(filename: string, content: string): Format {
  const extension = filename.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1]
  if (extension === 'md' || extension === 'markdown') return 'md'
  if (extension === 'csv' || extension === 'tsv') return 'csv'
  if (extension === 'json') return 'json'
  if (extension === 'html' || extension === 'htm') return 'html'
  if (extension === 'txt' || extension === 'log') return 'txt'

  const sample = content.trim()
  if (sample.startsWith('{') || sample.startsWith('[')) {
    try {
      JSON.parse(sample)
      return 'json'
    } catch {
      /* not JSON — keep looking */
    }
  }
  if (/^<\s*(!doctype\s+html|html)/i.test(sample)) return 'html'
  if (/^\|.*\|$/m.test(sample) && /^\|[\s:-]+\|$/m.test(sample)) return 'md'
  return 'txt'
}

/** Split text into rows using a delimiter, keeping quoted fields intact. */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const result = parseRaw<string[]>(text.replace(/^﻿/, ''), {
    delimiter,
    skipEmptyLines: 'greedy',
  })
  const data = result.data ?? []
  if (data.length === 0) return []
  const width = Math.max(...data.map((row) => row.length))
  return data.map((row) => Array.from({ length: width }, (_, index) => row[index] ?? ''))
}

/** Guess the delimiter used by a plain-text file. */
export function guessDelimiter(text: string): string {
  const lines = text
    .split(/\r\n|\r|\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, 8)
  if (lines.length === 0) return ','
  let best = ','
  let bestScore = -1
  for (const delimiter of [',', '\t', ';', '|']) {
    const first = lines[0].split(delimiter).length - 1
    if (first === 0) continue
    const consistent = lines.filter((line) => line.split(delimiter).length - 1 === first).length
    const score = first * consistent
    if (score > bestScore) {
      bestScore = score
      best = delimiter
    }
  }
  return best
}

/** Build CSV text from a matrix of rows. */
export function rowsToCsv(rows: string[][]): string {
  if (rows.length === 0) return ''
  return unparseRaw(rows, { newline: '\r\n' })
}

/** Find the first Markdown table in a document and return its rows. */
export function markdownTableToRows(markdown: string): string[][] {
  const rows: string[][] = []
  for (const line of markdown.split(/\r\n|\r|\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('|')) {
      if (rows.length > 0) break
      continue
    }
    const cells = trimmed
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim().replace(/\\\|/g, '|'))
    if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) continue
    rows.push(cells)
  }
  return rows
}

/** Build a Markdown table from a matrix of rows. */
export function rowsToMarkdown(rows: string[][]): string {
  if (rows.length === 0) return ''
  const escape = (value: string) => value.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br />')
  const lines: string[] = []
  lines.push(`| ${rows[0].map(escape).join(' | ')} |`)
  lines.push(`| ${rows[0].map(() => '---').join(' | ')} |`)
  for (const row of rows.slice(1)) {
    lines.push(`| ${row.map(escape).join(' | ')} |`)
  }
  return lines.join('\n')
}

/** Find the first HTML table in a document and return its rows. */
export function htmlTableToRows(html: string): string[][] {
  const tableMatch = html.match(/<table\b[\s\S]*?<\/table\s*>/i)
  if (!tableMatch) return []
  const table = tableMatch[0]
  const rows: string[][] = []
  const rowPattern = /<tr\b[\s\S]*?<\/tr\s*>/gi
  let rowMatch: RegExpExecArray | null
  while ((rowMatch = rowPattern.exec(table)) !== null) {
    const cells: string[] = []
    const cellPattern = /<(td|th)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi
    let cellMatch: RegExpExecArray | null
    while ((cellMatch = cellPattern.exec(rowMatch[0])) !== null) {
      cells.push(htmlToText(cellMatch[2]).trim())
    }
    if (cells.length > 0) rows.push(cells)
  }
  return rows
}

/** Build an HTML table from a matrix of rows. */
export function rowsToHtml(rows: string[][], title?: string): string {
  if (rows.length === 0) return ''
  const head = `<thead><tr>${rows[0]
    .map((cell) => `<th>${escapeXml(cell)}</th>`)
    .join('')}</tr></thead>`
  const body = rows
    .slice(1)
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeXml(cell)}</td>`).join('')}</tr>`)
    .join('\n')
  const table = `<table>\n${head}\n<tbody>\n${body}\n</tbody>\n</table>`
  if (!title) return table
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeXml(title)}</title>
</head>
<body>
${table}
</body>
</html>`
}

/** Flatten a nested object into dotted keys. */
export function flattenRecord(
  value: Record<string, unknown>,
  prefix = '',
  out: Record<string, string> = {},
): Record<string, string> {
  for (const [key, raw] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (raw === null || raw === undefined) out[path] = ''
    else if (Array.isArray(raw)) out[path] = JSON.stringify(raw)
    else if (typeof raw === 'object') {
      const nested = raw as Record<string, unknown>
      if (Object.keys(nested).length === 0) out[path] = ''
      else flattenRecord(nested, path, out)
    } else if (typeof raw === 'string') out[path] = raw
    else out[path] = String(raw)
  }
  return out
}

/** Turn any JSON value into a list of flat records. */
export function jsonToRecords(value: unknown): Record<string, string>[] {
  const items = Array.isArray(value) ? value : [value]
  return items.map((item) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      return flattenRecord(item as Record<string, unknown>)
    }
    return { value: typeof item === 'string' ? item : JSON.stringify(item ?? null) }
  })
}

/** Turn a list of flat records into CSV text. */
export function recordsToCsv(records: Record<string, string>[]): string {
  if (records.length === 0) return ''
  const headers: string[] = []
  const seen = new Set<string>()
  for (const record of records) {
    for (const key of Object.keys(record)) {
      if (!seen.has(key)) {
        seen.add(key)
        headers.push(key)
      }
    }
  }
  const rows = records.map((record) => headers.map((header) => record[header] ?? ''))
  return rowsToCsv([headers, ...rows])
}

/** Split a Markdown document into simple blocks for the JSON conversion. */
function markdownToBlocks(markdown: string): { type: string; text: string }[] {
  const blocks: { type: string; text: string }[] = []
  let paragraph: string[] = []

  const flush = () => {
    if (paragraph.length === 0) return
    blocks.push({ type: 'paragraph', text: paragraph.join(' ').trim() })
    paragraph = []
  }

  for (const raw of markdown.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (line === '') {
      flush()
      continue
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      flush()
      blocks.push({ type: `heading${heading[1].length}`, text: heading[2].trim() })
      continue
    }
    const bullet = line.match(/^[-*+]\s+(.*)$/)
    if (bullet) {
      flush()
      blocks.push({ type: 'list', text: bullet[1].trim() })
      continue
    }
    paragraph.push(line)
  }
  flush()
  return blocks
}

/**
 * Convert a document from one text format to another.
 *
 * Throws an error when the source cannot be understood.
 */
export function convertContent(
  text: string,
  from: Format,
  to: Format,
  options: { title?: string } = {},
): string {
  if (from === to) return text

  switch (to) {
    case 'txt': {
      if (from === 'md') return stripMarkdown(text)
      if (from === 'csv') {
        const rows = parseDelimited(text, guessDelimiter(text))
        return rows.map((row) => row.join('\t')).join('\n')
      }
      if (from === 'json') {
        try {
          return JSON.stringify(JSON.parse(text) as unknown, null, 2)
        } catch {
          throw new Error('The file does not contain valid JSON.')
        }
      }
      if (from === 'html') return htmlToText(text)
      return text
    }
    case 'md': {
      if (from === 'csv') {
        const rows = parseDelimited(text, guessDelimiter(text))
        return rowsToMarkdown(rows)
      }
      if (from === 'json') {
        let value: unknown
        try {
          value = JSON.parse(text) as unknown
        } catch {
          throw new Error('The file does not contain valid JSON.')
        }
        const records = jsonToRecords(value)
        const hasKeys = records.some((record) => Object.keys(record).length > 1)
        if (hasKeys) {
          const headers: string[] = []
          const seen = new Set<string>()
          for (const record of records) {
            for (const key of Object.keys(record)) {
              if (!seen.has(key)) {
                seen.add(key)
                headers.push(key)
              }
            }
          }
          const rows = records.map((record) => headers.map((header) => record[header] ?? ''))
          return rowsToMarkdown([headers, ...rows])
        }
        return `\`\`\`json\n${JSON.stringify(value, null, 2)}\n\`\`\``
      }
      if (from === 'html') return htmlToMarkdown(text)
      return text
    }
    case 'html': {
      if (from === 'md') return markdownToHtml(text)
      if (from === 'csv') {
        const rows = parseDelimited(text, guessDelimiter(text))
        return rowsToHtml(rows, options.title)
      }
      if (from === 'json') {
        let value: unknown
        try {
          value = JSON.parse(text) as unknown
        } catch {
          throw new Error('The file does not contain valid JSON.')
        }
        return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeXml(options.title ?? 'Document')}</title>
</head>
<body>
<pre>${escapeXml(JSON.stringify(value, null, 2))}</pre>
</body>
</html>`
      }
      if (from === 'txt') return textToHtml(text, { fullDocument: true, title: options.title })
      return text
    }
    case 'csv': {
      if (from === 'txt') {
        const rows = parseDelimited(text, guessDelimiter(text))
        return rowsToCsv(rows)
      }
      if (from === 'md') {
        const rows = markdownTableToRows(text)
        if (rows.length === 0) throw new Error('No Markdown table was found in that file.')
        return rowsToCsv(rows)
      }
      if (from === 'json') {
        let value: unknown
        try {
          value = JSON.parse(text) as unknown
        } catch {
          throw new Error('The file does not contain valid JSON.')
        }
        return recordsToCsv(jsonToRecords(value))
      }
      if (from === 'html') {
        const rows = htmlTableToRows(text)
        if (rows.length === 0) throw new Error('No HTML table was found in that file.')
        return rowsToCsv(rows)
      }
      return text
    }
    case 'json': {
      if (from === 'csv') {
        const rows = parseDelimited(text, guessDelimiter(text))
        if (rows.length === 0) return '[]'
        const headers = rows[0]
        const records = rows.slice(1).map((row) => {
          const record: Record<string, unknown> = {}
          headers.forEach((header, index) => {
            record[header] = row[index] ?? ''
          })
          return record
        })
        return JSON.stringify(records, null, 2)
      }
      if (from === 'md') {
        const rows = markdownTableToRows(text)
        if (rows.length > 1) {
          const headers = rows[0]
          const records = rows.slice(1).map((row) => {
            const record: Record<string, unknown> = {}
            headers.forEach((header, index) => {
              record[header] = row[index] ?? ''
            })
            return record
          })
          return JSON.stringify(records, null, 2)
        }
        return JSON.stringify(markdownToBlocks(text), null, 2)
      }
      if (from === 'html') {
        const rows = htmlTableToRows(text)
        if (rows.length > 1) {
          const headers = rows[0]
          const records = rows.slice(1).map((row) => {
            const record: Record<string, unknown> = {}
            headers.forEach((header, index) => {
              record[header] = row[index] ?? ''
            })
            return record
          })
          return JSON.stringify(records, null, 2)
        }
        return JSON.stringify([{ text: htmlToText(text) }], null, 2)
      }
      if (from === 'txt') return JSON.stringify([{ text }], null, 2)
      return text
    }
    default:
      return text
  }
}
