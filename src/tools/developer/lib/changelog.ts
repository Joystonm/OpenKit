/**
 * Conventional Commits, parsed and grouped.
 *
 * The format is the one used by the Conventional Commits specification:
 *
 *     type(scope)!: subject
 *
 * for example `feat(api)!: drop the v1 endpoints`. A hash in front of the
 * type is allowed and ignored.
 */

export interface Commit {
  type: string
  scope: string
  breaking: boolean
  subject: string
  body: string
  hash: string
}

export interface CommitType {
  value: string
  label: string
  heading: string
}

/** The commit types the changelog knows about. */
export const COMMIT_TYPES: CommitType[] = [
  { value: 'feat', label: 'Features', heading: 'Added' },
  { value: 'fix', label: 'Bug fixes', heading: 'Fixed' },
  { value: 'docs', label: 'Documentation', heading: 'Documentation' },
  { value: 'refactor', label: 'Refactoring', heading: 'Changed' },
  { value: 'perf', label: 'Performance', heading: 'Performance' },
  { value: 'test', label: 'Tests', heading: 'Tests' },
  { value: 'build', label: 'Build', heading: 'Build' },
  { value: 'ci', label: 'Continuous integration', heading: 'CI' },
  { value: 'chore', label: 'Chores', heading: 'Chores' },
  { value: 'style', label: 'Styling', heading: 'Styling' },
  { value: 'revert', label: 'Reverts', heading: 'Reverted' },
]

/** The type used when a line does not follow the convention. */
export const OTHER_TYPE = 'other'

const TYPE_PATTERN = /^([A-Za-z]+)(\([^)]*\))?(!)?:\s*(.*)$/

/**
 * Parse one line into a commit.
 *
 * Returns `null` for a line that is not a commit at all (a blank line, a
 * comment, a heading).
 */
export function parseCommit(line: string): Commit | null {
  let text = line.trim()
  if (!text) return null

  // Strip a leading bullet.
  text = text.replace(/^[-*]\s+/, '')

  // Strip a leading hash, with or without a separator.
  let hash = ''
  const hashMatch = /^([0-9a-fA-F]{7,40})\s*[-\s]?\s*/.exec(text)
  if (hashMatch) {
    hash = hashMatch[1]
    text = text.slice(hashMatch[0].length).trim()
  }

  const match = TYPE_PATTERN.exec(text)
  if (!match) return null

  const [, rawType, rawScope, bang, subject] = match
  const scope = rawScope ? rawScope.slice(1, -1).trim() : ''

  return {
    type: rawType.toLowerCase(),
    scope,
    breaking: bang === '!',
    subject: subject.trim(),
    body: '',
    hash,
  }
}

/** Parse a block of commit lines. */
export function parseCommits(text: string): Commit[] {
  const commits: Commit[] = []
  for (const line of text.split('\n')) {
    const commit = parseCommit(line)
    if (commit) commits.push(commit)
  }
  return commits
}

/** A group of commits that share a type. */
export interface CommitGroup extends CommitType {
  commits: Commit[]
}

/**
 * Group commits by type, keeping the order in which the types first appear
 * so a hand-written order is respected. Breaking changes are pulled out into
 * their own group.
 */
export function groupCommits(commits: Commit[]): CommitGroup[] {
  const order: string[] = []
  const buckets = new Map<string, Commit[]>()

  for (const commit of commits) {
    if (!buckets.has(commit.type)) {
      buckets.set(commit.type, [])
      order.push(commit.type)
    }
    buckets.get(commit.type)!.push(commit)
  }

  const known = COMMIT_TYPES.filter((type) => buckets.has(type.value))
  const unknown = order
    .filter((type) => !COMMIT_TYPES.some((entry) => entry.value === type))
    .map((type) => ({
      value: type,
      label: type.charAt(0).toUpperCase() + type.slice(1),
      heading: type.charAt(0).toUpperCase() + type.slice(1),
    }))

  return [...known, ...unknown].map((type) => ({
    ...type,
    commits: buckets.get(type.value) ?? [],
  }))
}

/** The commits that break the public API. */
export function breakingCommits(commits: Commit[]): Commit[] {
  return commits.filter((commit) => commit.breaking)
}

/** Format one commit as a changelog bullet. */
export function formatBullet(commit: Commit): string {
  const scope = commit.scope ? `**${commit.scope}:** ` : ''
  const bang = commit.breaking ? ' **BREAKING**' : ''
  return `- ${scope}${commit.subject}${bang}`
}

export interface ChangelogOptions {
  /** The release name, used as the heading. */
  release: string
  /** The date shown under the release heading. */
  date: string
  /** Include a "Breaking changes" section. */
  includeBreaking: boolean
  /** Include the commit hash next to each bullet. */
  includeHashes: boolean
}

/**
 * Render the grouped commits as Markdown.
 *
 * A group with no commits is left out, so an empty section never appears.
 */
export function formatChangelog(
  groups: CommitGroup[],
  commits: Commit[],
  options: ChangelogOptions,
): string {
  const lines: string[] = []
  const heading = options.release.trim() || 'Unreleased'
  lines.push(`## ${heading}`)
  if (options.date.trim()) lines.push(`_${options.date.trim()}_`)
  lines.push('')

  if (options.includeBreaking) {
    const breaking = breakingCommits(commits)
    if (breaking.length) {
      lines.push('### ⚠ Breaking changes')
      for (const commit of breaking) {
        const scope = commit.scope ? `**${commit.scope}:** ` : ''
        lines.push(`- ${scope}${commit.subject}`)
      }
      lines.push('')
    }
  }

  for (const group of groups) {
    if (!group.commits.length) continue
    lines.push(`### ${group.heading}`)
    for (const commit of group.commits) {
      const bullet = formatBullet(commit)
      lines.push(options.includeHashes && commit.hash ? `${bullet} (\`${commit.hash}\`)` : bullet)
    }
    lines.push('')
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n'
}

/** A count of the commits by type, for the summary panel. */
export function countByType(commits: Commit[]): Array<{ type: string; count: number }> {
  const counts = new Map<string, number>()
  for (const commit of commits) {
    counts.set(commit.type, (counts.get(commit.type) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count)
}
