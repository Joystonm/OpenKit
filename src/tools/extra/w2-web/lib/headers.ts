/**
 * HTTP header block parsing and formatting.
 *
 * The parser is deliberately forgiving: it understands a request or status
 * line, folded (multi-line) header values and a trailing body, and it reports
 * anything it cannot read instead of throwing.
 */

export interface HeaderEntry {
  name: string
  value: string
}

export interface ParsedHeaderBlock {
  /** The request or status line, when the block had one. */
  startLine: string | null
  entries: HeaderEntry[]
  errors: string[]
  body: string
  hasBody: boolean
}

const REQUEST_LINE_RE = /^[A-Z]+\s+\S+\s+HTTP\/[\d.]+$/
const STATUS_LINE_RE = /^HTTP\/[\d.]+\s+\d{3}(\s+.*)?$/

/**
 * Parse a raw HTTP header block.
 *
 * Blank lines end the header section — everything after them is the body.
 */
export function parseHeaderBlock(text: string): ParsedHeaderBlock {
  const errors: string[] = []
  const entries: HeaderEntry[] = []
  const lines = text.split(/\r\n|\r|\n/)

  let index = 0
  let startLine: string | null = null

  const first = (lines[0] ?? '').trim()
  if (first !== '') {
    if (REQUEST_LINE_RE.test(first) || STATUS_LINE_RE.test(first)) {
      startLine = first
      index = 1
    }
  }

  let body = ''
  let hasBody = false

  for (; index < lines.length; index += 1) {
    const line = lines[index]
    const lineNumber = index + 1

    if (line.trim() === '') {
      hasBody = true
      body = lines.slice(index + 1).join('\n')
      break
    }

    if (/^[ \t]/.test(line)) {
      const previous = entries[entries.length - 1]
      if (!previous) {
        errors.push(`Line ${lineNumber} is indented but no header comes before it.`)
        continue
      }
      previous.value = `${previous.value} ${line.trim()}`
      continue
    }

    const colon = line.indexOf(':')
    if (colon === -1) {
      errors.push(`Line ${lineNumber} is not a header — there is no ":" in it.`)
      continue
    }

    const name = line.slice(0, colon).trim()
    const value = line.slice(colon + 1).trim()
    if (name === '') {
      errors.push(`Line ${lineNumber} has an empty header name.`)
      continue
    }
    entries.push({ name, value })
  }

  return { startLine, entries, errors, body, hasBody }
}

/** Format headers back into a block, using CRLF or LF line endings. */
export function formatHeaderBlock(entries: HeaderEntry[], eol: '\r\n' | '\n' = '\r\n'): string {
  return entries.map((entry) => `${entry.name}: ${entry.value}`).join(eol)
}

/** Find the first header with the given name, ignoring case. */
export function findHeader(entries: HeaderEntry[], name: string): HeaderEntry | undefined {
  const wanted = name.trim().toLowerCase()
  return entries.find((entry) => entry.name.toLowerCase() === wanted)
}

/** True when the block looks like a request rather than a response. */
export function isRequestLine(line: string): boolean {
  return REQUEST_LINE_RE.test(line.trim())
}

/** True when the block looks like a response status line. */
export function isStatusLine(line: string): boolean {
  return STATUS_LINE_RE.test(line.trim())
}
