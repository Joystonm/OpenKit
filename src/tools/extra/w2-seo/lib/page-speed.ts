/**
 * Page speed priority scoring.
 *
 * Each issue type has an impact formula and an effort estimate. The priority
 * score is impact divided by effort, so the biggest win for the least work
 * comes first.
 *
 * These numbers are this tool's own estimates. They are not measured by a
 * search engine and they are not a substitute for a lab test — the tool says
 * so wherever the ranking is shown.
 */

export type IssueKey =
  | 'image-size'
  | 'render-blocking'
  | 'font'
  | 'third-party'
  | 'unoptimized-css'
  | 'large-js'
  | 'dom-size'
  | 'layout-shift'
  | 'video'
  | 'cache-headers'
  | 'no-compression'

export interface IssueType {
  key: IssueKey
  label: string
  /** What the number on the right of the row means. */
  metricLabel: string
  metricUnit: string
  /** The impact points, between 0 and 50. */
  impact: (metric: number) => number
  /** The effort points, between 1 and 5. */
  effort: (metric: number) => number
  /** The action that fixes it. */
  action: string
  /** A note about what the fix might save. */
  saving?: (metric: number) => string
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

/** Every issue type the scorer understands. */
export const ISSUE_TYPES: IssueType[] = [
  {
    key: 'image-size',
    label: 'Oversized images',
    metricLabel: 'Total KB of images that are larger than they need to be',
    metricUnit: 'KB',
    impact: (metric) => clamp(Math.round(metric / 50), 0, 45),
    effort: (metric) => clamp(1 + metric / 1500, 1, 5),
    action:
      'Resize every image to the size it is displayed at, re-encode it as WebP or AVIF, and serve a smaller variant to phones.',
    saving: (metric) =>
      `Roughly ${Math.round(metric * 0.6).toLocaleString('en-GB')} KB could be removed by resizing and re-encoding.`,
  },
  {
    key: 'render-blocking',
    label: 'Render-blocking resources',
    metricLabel: 'Number of stylesheets or scripts in the head that block the first render',
    metricUnit: 'files',
    impact: (metric) => clamp(Math.round(metric * 9), 0, 40),
    effort: (metric) => (metric <= 2 ? 1 : metric <= 5 ? 2 : 3),
    action:
      'Inline the critical CSS, load the rest without blocking, and add defer or async to every script that is not needed for the first screen.',
  },
  {
    key: 'font',
    label: 'Web fonts',
    metricLabel: 'Number of font files loaded',
    metricUnit: 'files',
    impact: (metric) => clamp(Math.round(metric * 7), 0, 30),
    effort: (metric) => (metric <= 2 ? 2 : metric <= 4 ? 3 : 4),
    action:
      'Preload the main font file, set font-display: swap, subset the character set and drop the weights you do not use.',
  },
  {
    key: 'third-party',
    label: 'Third-party scripts',
    metricLabel: 'Number of third-party scripts running on the page',
    metricUnit: 'scripts',
    impact: (metric) => clamp(Math.round(metric * 8), 0, 35),
    effort: (metric) => (metric <= 3 ? 2 : metric <= 6 ? 3 : 4),
    action:
      'Load each script after the page has rendered, drop the ones that are not earning their place, and give the tag manager control of the rest.',
  },
  {
    key: 'unoptimized-css',
    label: 'Unoptimised CSS',
    metricLabel: 'KB of CSS served without minification or unused rules removed',
    metricUnit: 'KB',
    impact: (metric) => clamp(Math.round(metric / 8), 0, 25),
    effort: () => 3,
    action:
      'Minify the stylesheet, remove the rules for components the page does not use, and split the CSS so each page only loads what it needs.',
  },
  {
    key: 'large-js',
    label: 'Large JavaScript bundle',
    metricLabel: 'KB of JavaScript the page has to download and run',
    metricUnit: 'KB',
    impact: (metric) => clamp(Math.round(metric / 20), 0, 40),
    effort: () => 4,
    action:
      'Split the bundle by route, tree-shake the dependencies and move the code that is only needed after a click into a lazy-loaded chunk.',
  },
  {
    key: 'dom-size',
    label: 'Large DOM',
    metricLabel: 'Number of elements in the DOM',
    metricUnit: 'elements',
    impact: (metric) => (metric <= 1400 ? 0 : clamp(Math.round((metric - 1400) / 40), 0, 20)),
    effort: () => 4,
    action:
      'Remove the wrappers that add no meaning, paginate long lists, and render the parts of the page that are not on screen only when they are needed.',
  },
  {
    key: 'layout-shift',
    label: 'Layout shift',
    metricLabel: 'Cumulative layout shift score',
    metricUnit: 'CLS',
    impact: (metric) => clamp(Math.round(metric * 50), 0, 30),
    effort: () => 2,
    action:
      'Give images and embeds an explicit width and height, and reserve space for anything that loads late such as adverts and banners.',
  },
  {
    key: 'video',
    label: 'Embedded video',
    metricLabel: 'Number of videos embedded on the page',
    metricUnit: 'videos',
    impact: (metric) => clamp(metric * 10, 0, 20),
    effort: () => 2,
    action:
      'Replace the embedded player with a click-to-play poster image, or move the video onto its own page and link to it.',
  },
  {
    key: 'cache-headers',
    label: 'Missing cache headers',
    metricLabel: 'Number of static files served without a long cache life',
    metricUnit: 'files',
    impact: (metric) => clamp(metric * 2, 0, 15),
    effort: () => 1,
    action:
      'Serve static assets with a Cache-Control max-age of a year and add a version or a hash to the file name so the cache can be busted safely.',
  },
  {
    key: 'no-compression',
    label: 'Uncompressed text',
    metricLabel: 'KB of text assets sent without gzip or brotli',
    metricUnit: 'KB',
    impact: (metric) => clamp(Math.round(metric / 100), 0, 20),
    effort: () => 1,
    action:
      'Turn on gzip or brotli compression for HTML, CSS, JavaScript, JSON and SVG responses.',
  },
]

/** A single issue read from the pasted list. */
export interface ParsedIssue {
  key: IssueKey
  label: string
  metric: number
  metricText: string
  valid: boolean
}

export interface ScoredIssue extends ParsedIssue {
  type: IssueType
  impact: number
  effort: number
  priority: number
  action: string
  saving: string | null
}

export interface SpeedScoreResult {
  issues: ScoredIssue[]
  /** Issues that were listed but not recognised. */
  unknown: string[]
  /** The sum of the impact points. */
  totalImpact: number
  /** The total effort points. */
  totalEffort: number
  summary: string[]
}

/** Parse the pasted list. Each row is `type | label | metric`. */
export function parseIssues(text: string): ParsedIssue[] {
  const issues: ParsedIssue[] = []

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const parts = line
      .split(/\s*[|,\t]\s*/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0)

    if (parts.length === 0) continue

    const type = ISSUE_TYPES.find(
      (entry) => entry.key === parts[0].toLowerCase() || entry.label.toLowerCase() === parts[0].toLowerCase(),
    )

    if (!type) {
      issues.push({
        key: 'image-size',
        label: parts[0],
        metric: 0,
        metricText: parts.slice(1).join(' '),
        valid: false,
      })
      continue
    }

    let label = type.label
    let metric = 0
    let metricText = ''

    if (parts.length >= 3) {
      label = parts[1]
      metricText = parts[2]
      metric = Number.parseFloat(parts[2].replace(/[^0-9.\-]/g, ''))
    } else if (parts.length === 2) {
      const asNumber = Number.parseFloat(parts[1].replace(/[^0-9.\-]/g, ''))
      if (Number.isFinite(asNumber) && /\d/.test(parts[1])) {
        metric = asNumber
        metricText = parts[1]
      } else {
        label = parts[1]
        metricText = ''
      }
    }

    issues.push({
      key: type.key,
      label,
      metric: Number.isFinite(metric) ? metric : 0,
      metricText,
      valid: true,
    })
  }

  return issues
}

/** Score every parsed issue and rank the list. */
export function scoreIssues(text: string): SpeedScoreResult {
  const parsed = parseIssues(text)
  const issues: ScoredIssue[] = []
  const unknown: string[] = []

  for (const entry of parsed) {
    if (!entry.valid) {
      unknown.push(entry.label)
      continue
    }
    const type = ISSUE_TYPES.find((candidate) => candidate.key === entry.key)
    if (!type) continue

    const impact = Math.round(type.impact(entry.metric))
    const effort = Math.round(type.effort(entry.metric))
    const priority = effort === 0 ? impact : Math.round((impact / effort) * 10) / 10

    issues.push({
      ...entry,
      type,
      impact,
      effort,
      priority,
      action: type.action,
      saving: type.saving ? type.saving(entry.metric) : null,
    })
  }

  issues.sort((a, b) => b.priority - a.priority || b.impact - a.impact)

  const totalImpact = issues.reduce((total, issue) => total + issue.impact, 0)
  const totalEffort = issues.reduce((total, issue) => total + issue.effort, 0)

  const summary: string[] = []
  summary.push(`${issues.length} issue${issues.length === 1 ? '' : 's'} scored.`)
  if (unknown.length > 0) {
    summary.push(
      `${unknown.length} row${unknown.length === 1 ? ' was' : 's were'} not recognised: ${unknown.join(', ')}.`,
    )
  }
  if (issues.length > 0) {
    summary.push(`The highest priority is "${issues[0].label}" with a priority score of ${issues[0].priority}.`)
  } else {
    summary.push('Paste one issue per line to score them.')
  }
  summary.push(
    'Impact and effort are this tool\'s own estimates, not measurements from a search engine or a lab test.',
  )

  return { issues, unknown, totalImpact, totalEffort, summary }
}

/** Render the ranked list as Markdown. */
export function issuesToMarkdown(result: SpeedScoreResult): string {
  const lines: string[] = []
  lines.push('# Page speed priorities')
  lines.push('')
  lines.push('| Priority | Issue | Impact | Effort |')
  lines.push('| --- | --- | --- | --- |')
  for (const issue of result.issues) {
    lines.push(
      `| ${issue.priority} | ${issue.label} | ${issue.impact} | ${issue.effort} |`,
    )
  }
  lines.push('')
  for (const issue of result.issues) {
    lines.push(`## ${issue.label}`)
    lines.push('')
    lines.push(`- Priority score: ${issue.priority} (impact ${issue.impact} ÷ effort ${issue.effort})`)
    if (issue.metricText) lines.push(`- Measured: ${issue.metricText} ${issue.type.metricUnit}`)
    lines.push(`- Action: ${issue.action}`)
    if (issue.saving) lines.push(`- Saving: ${issue.saving}`)
    lines.push('')
  }
  return lines.join('\n')
}
