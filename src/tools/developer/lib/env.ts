/**
 * A small parser for `.env` files.
 *
 * It understands the conventions that are common in practice: `KEY=value`,
 * optional `export` prefixes, single or double quoted values, `#` comments and
 * blank lines. It reports the problems it finds instead of silently ignoring
 * them.
 */

/** One variable found in an environment file. */
export interface EnvEntry {
  key: string
  value: string
  /** The line the variable came from, 1-based. */
  line: number
  /** True when the value was written in quotes. */
  quoted: boolean
  /** True when the line used an `export` prefix. */
  exported: boolean
}

/** A problem found while parsing an environment file. */
export interface EnvIssue {
  line: number
  message: string
  severity: 'error' | 'warning'
}

/** The result of parsing an environment file. */
export interface EnvParseResult {
  entries: EnvEntry[]
  issues: EnvIssue[]
}

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/

/** Unescape the contents of a double-quoted value. */
function unescapeDouble(value: string): string {
  return value
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
}

/**
 * Parse the text of an environment file.
 *
 * Lines that cannot be understood are reported as issues; the rest of the
 * file is still parsed.
 */
export function parseEnv(source: string): EnvParseResult {
  const entries: EnvEntry[] = []
  const issues: EnvIssue[] = []
  const seen = new Map<string, number>()

  const rawLines = source.split(/\r\n|\r|\n/)

  rawLines.forEach((raw, index) => {
    const lineNo = index + 1
    const trimmed = raw.trim()
    if (trimmed === '' || trimmed.startsWith('#')) return

    const withoutExport = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed
    const separator = withoutExport.indexOf('=')
    if (separator === -1) {
      issues.push({
        line: lineNo,
        message: `Line ${lineNo} has no "=" so it is not a variable.`,
        severity: 'error',
      })
      return
    }

    const key = withoutExport.slice(0, separator).trim()
    let value = withoutExport.slice(separator + 1).trim()

    if (key === '') {
      issues.push({
        line: lineNo,
        message: `Line ${lineNo} has an empty variable name.`,
        severity: 'error',
      })
      return
    }
    if (!KEY_PATTERN.test(key)) {
      issues.push({
        line: lineNo,
        message: `"${key}" is not a valid variable name. Use letters, digits and underscores, and do not start with a digit.`,
        severity: 'warning',
      })
    }

    let quoted = false
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
      quoted = true
      value = unescapeDouble(value.slice(1, -1))
    } else if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
      quoted = true
      value = value.slice(1, -1)
    } else {
      // An unquoted value ends at an inline comment.
      const comment = value.indexOf(' #')
      if (comment !== -1) value = value.slice(0, comment).trim()
    }

    const previous = seen.get(key)
    if (previous !== undefined) {
      issues.push({
        line: lineNo,
        message: `"${key}" is defined again — it was already set on line ${previous}. The later value wins.`,
        severity: 'warning',
      })
    } else {
      seen.set(key, lineNo)
    }

    if (value === '') {
      issues.push({
        line: lineNo,
        message: `"${key}" has no value.`,
        severity: 'warning',
      })
    }

    entries.push({
      key,
      value,
      line: lineNo,
      quoted,
      exported: trimmed.startsWith('export '),
    })
  })

  return { entries, issues }
}

/** Quote a value when it needs quoting to survive a round trip. */
export function quoteEnvValue(value: string): string {
  if (value === '') return '""'
  if (!/[\s"'#=]/.test(value)) return value
  return `"${value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')}"`
}

/** Write the entries back out as a clean environment file. */
export function formatEnv(entries: EnvEntry[]): string {
  return entries
    .map((entry) => `${entry.exported ? 'export ' : ''}${entry.key}=${quoteEnvValue(entry.value)}`)
    .join('\n')
}
