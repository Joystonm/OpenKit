/**
 * NDJSON — newline-delimited JSON.
 *
 * Every line holds one complete JSON value. It is the format log shippers,
 * event streams and large exports use because a reader can process it one
 * record at a time.
 */

export interface NdJsonIssue {
  line: number
  message: string
}

export interface NdJsonResult {
  records: unknown[]
  issues: NdJsonIssue[]
  /** Number of lines that held a complete JSON value. */
  parsed: number
  /** Number of lines that were blank. */
  blank: number
}

/** Parse a newline-delimited JSON document. */
export function parseNdJson(source: string): NdJsonResult {
  const records: unknown[] = []
  const issues: NdJsonIssue[] = []
  let blank = 0
  const lines = source.split(/\r\n|\r|\n/)

  lines.forEach((line, index) => {
    const text = line.trim()
    if (text === '') {
      blank++
      return
    }
    try {
      records.push(JSON.parse(text))
    } catch (error) {
      issues.push({
        line: index + 1,
        message: error instanceof Error ? error.message : 'Invalid JSON.',
      })
    }
  })

  return { records, issues, parsed: records.length, blank }
}

/**
 * Render records as newline-delimited JSON.
 *
 * Values that cannot be serialised (circular references, `undefined`) are
 * reported instead of throwing, so one bad record does not lose the rest.
 */
export function stringifyNdJson(
  records: unknown[],
  options: { pretty?: boolean } = {},
): { text: string; issues: NdJsonIssue[] } {
  const issues: NdJsonIssue[] = []
  const lines: string[] = []

  records.forEach((record, index) => {
    try {
      const serialised = JSON.stringify(record, null, options.pretty ? 2 : 0)
      if (serialised === undefined) {
        issues.push({ line: index + 1, message: 'The value cannot be represented as JSON.' })
        return
      }
      lines.push(serialised)
    } catch (error) {
      issues.push({
        line: index + 1,
        message: error instanceof Error ? error.message : 'The value cannot be represented as JSON.',
      })
    }
  })

  return { text: lines.join('\n'), issues }
}

/**
 * Convert a JSON document to NDJSON.
 *
 * A top-level array becomes one record per element. Any other top-level value
 * becomes a single record, because NDJSON holds one value per line.
 */
export function jsonToNdJson(source: string): { text: string; error?: string } {
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch (error) {
    return { text: '', error: error instanceof Error ? error.message : 'Invalid JSON.' }
  }
  const records = Array.isArray(parsed) ? parsed : [parsed]
  const { text } = stringifyNdJson(records)
  return { text }
}

/**
 * Convert NDJSON to a JSON document.
 *
 * Records are wrapped in an array unless the source held exactly one record,
 * in which case the value is emitted on its own.
 */
export function ndJsonToJson(source: string): { text: string; error?: string; count: number } {
  const result = parseNdJson(source)
  if (result.issues.length > 0) {
    const first = result.issues[0]
    return {
      text: '',
      error: `Line ${first.line}: ${first.message}`,
      count: result.parsed,
    }
  }
  const single = result.records.length === 1
  const text = JSON.stringify(single ? result.records[0] : result.records, null, 2)
  return { text, count: result.records.length }
}

/** Summarise the shape of a set of records for the stats panel. */
export interface NdJsonStats {
  records: number
  fields: string[]
  types: Record<string, number>
  keysPerRecord: number
}

export function summariseRecords(records: unknown[]): NdJsonStats {
  const fields = new Set<string>()
  const types: Record<string, number> = {}
  let keyTotal = 0

  for (const record of records) {
    if (record && typeof record === 'object' && !Array.isArray(record)) {
      for (const [key, value] of Object.entries(record)) {
        fields.add(key)
        keyTotal++
        const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value
        types[type] = (types[type] ?? 0) + 1
      }
    }
  }

  return {
    records: records.length,
    fields: [...fields].sort(),
    types,
    keysPerRecord: records.length > 0 ? Math.round((keyTotal / records.length) * 100) / 100 : 0,
  }
}
