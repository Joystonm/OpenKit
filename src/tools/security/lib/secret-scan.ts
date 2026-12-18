/**
 * Patterns that find credentials in text.
 *
 * Each detector is a regular expression with a label. The scan reports where
 * a match is and what kind of secret it looks like — never the secret itself.
 */

/** One kind of credential the scanner knows about. */
export interface Detector {
  id: string
  /** What to call it in the report. */
  label: string
  /** The pattern to match. */
  pattern: RegExp
  /** Some patterns are worth more than others. */
  severity: 'high' | 'medium'
}

/** The detectors, in the order they are reported. */
export const DETECTORS: Detector[] = [
  {
    id: 'aws-access-key',
    label: 'AWS access key ID',
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
    severity: 'high',
  },
  {
    id: 'github-token',
    label: 'GitHub token',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})\b/g,
    severity: 'high',
  },
  {
    id: 'openai-key',
    label: 'OpenAI-style API key',
    pattern: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/g,
    severity: 'high',
  },
  {
    id: 'slack-token',
    label: 'Slack token',
    pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g,
    severity: 'high',
  },
  {
    id: 'google-api-key',
    label: 'Google API key',
    pattern: /\bAIza[A-Za-z0-9_-]{35}\b/g,
    severity: 'high',
  },
  {
    id: 'stripe-key',
    label: 'Stripe live key',
    pattern: /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b/g,
    severity: 'high',
  },
  {
    id: 'private-key',
    label: 'Private key block',
    pattern: /-----BEGIN (?:[A-Z ]*)PRIVATE KEY-----/g,
    severity: 'high',
  },
  {
    id: 'jwt',
    label: 'JSON Web Token',
    pattern: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
    severity: 'medium',
  },
  {
    id: 'connection-string',
    label: 'Connection string with a password',
    pattern: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:[^\s:/@]+@[^\s/]+/gi,
    severity: 'high',
  },
  {
    id: 'aws-secret-key',
    label: 'AWS secret access key',
    pattern: /\baws_secret_access_key\s*[:=]\s*['"]?([A-Za-z0-9/+=]{40})['"]?/gi,
    severity: 'high',
  },
  {
    id: 'generic-secret',
    label: 'Named secret assignment',
    pattern:
      /\b(?:api[_-]?key|apikey|secret[_-]?key|secret|password|passwd|token|access[_-]?key|client[_-]?secret)\b\s*[:=]\s*['"]([^'"\s]{8,})['"]/gi,
    severity: 'medium',
  },
]

/** One secret found in the scanned text. */
export interface Finding {
  /** The detector that matched. */
  id: string
  label: string
  severity: 'high' | 'medium'
  /** The 1-based line the match starts on. */
  line: number
  /** The 1-based column the match starts at. */
  column: number
  /** The matched text, with most of it hidden. */
  preview: string
  /** The text that was matched, used to build a redacted copy. */
  match: string
}

/**
 * Hide all but the first three and last two characters of a secret.
 *
 * Short values are hidden completely — showing three of ten characters
 * would reveal too much of it.
 */
export function maskSecret(value: string): string {
  if (value.length < 12) return '••••••'
  return `${value.slice(0, 3)}…${value.slice(-2)}`
}

/** Work out the 1-based line and column of a character offset. */
function positionOf(text: string, offset: number): { line: number; column: number } {
  let line = 1
  let lineStart = 0
  for (let i = 0; i < offset; i += 1) {
    if (text[i] === '\n') {
      line += 1
      lineStart = i + 1
    }
  }
  return { line, column: offset - lineStart + 1 }
}

/**
 * Scan text for credentials.
 *
 * Overlapping matches are reported once — the first detector to claim a
 * stretch of text wins, so a GitHub token is not also reported as a named
 * secret assignment.
 */
export function scanText(text: string): Finding[] {
  const findings: Finding[] = []
  const claimed: Array<[number, number]> = []

  const overlaps = (start: number, end: number) =>
    claimed.some(([a, b]) => start < b && a < end)

  for (const detector of DETECTORS) {
    // A fresh regex each time: the shared ones carry the "g" flag.
    const regex = new RegExp(detector.pattern.source, detector.pattern.flags)
    let match = regex.exec(text)
    while (match !== null) {
      const start = match.index
      const end = start + match[0].length
      if (!overlaps(start, end)) {
        claimed.push([start, end])
        const { line, column } = positionOf(text, start)
        findings.push({
          id: detector.id,
          label: detector.label,
          severity: detector.severity,
          line,
          column,
          preview: maskSecret(match[0]),
          match: match[0],
        })
      }
      if (match.index === regex.lastIndex) regex.lastIndex += 1
      match = regex.exec(text)
    }
  }

  return findings.sort((a, b) => a.line - b.line || a.column - b.column)
}

/**
 * Replace every finding in the text with a marker.
 *
 * The longest match at each position wins, so a nested match is not left
 * half-replaced.
 */
export function redactFindings(text: string, findings: Finding[]): string {
  if (findings.length === 0) return text

  const sorted = [...findings].sort((a, b) => b.match.length - a.match.length)
  let out = text
  for (const finding of sorted) {
    out = out.split(finding.match).join('[REDACTED]')
  }
  return out
}
