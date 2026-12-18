/**
 * A local semantic-version implementation.
 *
 * Supports parsing, precedence comparison and npm-style range expressions
 * (`^`, `~`, `>=`, `<`, `||`, `x` wildcards, hyphen ranges). No registry is
 * contacted — every answer is computed from the strings you type.
 */

export interface SemVer {
  major: number
  minor: number
  patch: number
  /** Dot separated prerelease identifiers (empty when there is none). */
  prerelease: string[]
  /** Dot separated build identifiers (ignored for precedence). */
  build: string[]
  raw: string
}

export type ComparatorOperator = '=' | '>' | '>=' | '<' | '<='

export interface Comparator {
  operator: ComparatorOperator
  version: SemVer
  /** The text the comparator was written as. */
  source: string
}

export interface RangeBranch {
  comparators: Comparator[]
  source: string
}

export interface RangeCheck {
  /** True when the version satisfies at least one branch of the range. */
  satisfied: boolean
  /** The branch that matched, when one did. */
  matchedBranch: RangeBranch | null
  /** The branches that were checked. */
  branches: RangeBranch[]
  /** A human explanation of the outcome. */
  explanation: string
}

const NUMERIC = /^\d+$/

/** Parse a semantic version. Returns null when the string is not a version. */
export function parseSemver(input: string): SemVer | null {
  const trimmed = input.trim().replace(/^v/, '')
  const match = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/.exec(
    trimmed,
  )
  if (!match) return null

  const major = Number(match[1])
  const minor = match[2] === undefined ? 0 : Number(match[2])
  const patch = match[3] === undefined ? 0 : Number(match[3])
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) return null

  const prerelease = match[4] ? match[4].split('.').filter(Boolean) : []
  const build = match[5] ? match[5].split('.').filter(Boolean) : []

  return { major, minor, patch, prerelease, build, raw: trimmed }
}

function comparePrerelease(a: string[], b: string[]): number {
  // A version without a prerelease outranks one with it.
  if (a.length === 0 && b.length === 0) return 0
  if (a.length === 0) return 1
  if (b.length === 0) return -1

  const length = Math.max(a.length, b.length)
  for (let index = 0; index < length; index += 1) {
    const left = a[index]
    const right = b[index]
    if (left === undefined) return -1
    if (right === undefined) return 1

    const leftNumeric = NUMERIC.test(left)
    const rightNumeric = NUMERIC.test(right)

    if (leftNumeric && rightNumeric) {
      const diff = Number(left) - Number(right)
      if (diff !== 0) return diff < 0 ? -1 : 1
      continue
    }
    if (leftNumeric !== rightNumeric) return leftNumeric ? -1 : 1
    if (left !== right) return left < right ? -1 : 1
  }
  return 0
}

/** Compare two versions by semantic-version precedence. */
export function compareSemver(a: SemVer, b: SemVer): -1 | 0 | 1 {
  if (a.major !== b.major) return a.major < b.major ? -1 : 1
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1
  const pre = comparePrerelease(a.prerelease, b.prerelease)
  return pre === 0 ? 0 : pre < 0 ? -1 : 1
}

/** Compare two version strings. Returns null when either one is invalid. */
export function compareVersionStrings(a: string, b: string): -1 | 0 | 1 | null {
  const left = parseSemver(a)
  const right = parseSemver(b)
  if (!left || !right) return null
  return compareSemver(left, right)
}

/** A partial version such as `1.2` or `1.x`, with the parts that were given. */
interface Partial {
  major: number | null
  minor: number | null
  patch: number | null
  prerelease: string[]
  build: string[]
}

const WILDCARDS = new Set(['x', 'X', '*'])

function parsePartial(input: string): Partial | null {
  const trimmed = input.trim().replace(/^v/, '')
  const match = /^(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/.exec(
    trimmed,
  )
  if (!match) return null

  const read = (token: string | undefined): number | null => {
    if (token === undefined) return null
    if (WILDCARDS.has(token)) return null
    if (!NUMERIC.test(token)) return null
    return Number(token)
  }

  const major = read(match[1])
  const minor = read(match[2])
  const patch = read(match[3])

  // "1.x.3" is nonsense — a wildcard may not be followed by a concrete part.
  if (major === null && match[1] !== undefined && !WILDCARDS.has(match[1])) return null
  if (minor === null && match[2] !== undefined && !WILDCARDS.has(match[2]) && match[3] !== undefined && !WILDCARDS.has(match[3])) {
    return null
  }

  return {
    major,
    minor,
    patch,
    prerelease: match[4] ? match[4].split('.').filter(Boolean) : [],
    build: match[5] ? match[5].split('.').filter(Boolean) : [],
  }
}

function fromPartial(partial: Partial, fallback: { major: number; minor: number; patch: number }): SemVer {
  return {
    major: partial.major ?? fallback.major,
    minor: partial.minor ?? fallback.minor,
    patch: partial.patch ?? fallback.patch,
    prerelease: partial.prerelease,
    build: partial.build,
    raw: `${partial.major ?? '*'}.${partial.minor ?? '*'}.${partial.patch ?? '*'}`,
  }
}

function makeComparator(operator: ComparatorOperator, version: SemVer, source: string): Comparator {
  return { operator, version, source }
}

/**
 * Expand a single range token into the comparators it stands for.
 *
 * `^1.2.3` becomes `>=1.2.3 <2.0.0`, `~1.2.3` becomes `>=1.2.3 <1.3.0`,
 * `1.x` becomes `>=1.0.0 <2.0.0`, and so on.
 */
export function expandRangeToken(token: string): Comparator[] {
  const trimmed = token.trim()
  if (trimmed === '') return []

  if (trimmed === '*' || trimmed === 'x' || trimmed === 'X') return []

  if (trimmed.startsWith('^')) {
    const partial = parsePartial(trimmed.slice(1))
    if (!partial) return []
    const base = fromPartial(partial, { major: 0, minor: 0, patch: 0 })
    const comparators: Comparator[] = [makeComparator('>=', base, trimmed)]
    let upper: SemVer
    if (partial.major !== null && partial.major > 0) {
      upper = { ...base, major: base.major + 1, minor: 0, patch: 0, prerelease: [], raw: '' }
    } else if (partial.major === 0 && partial.minor !== null && partial.minor > 0) {
      upper = { ...base, minor: base.minor + 1, patch: 0, prerelease: [], raw: '' }
    } else if (partial.major === 0 && partial.minor === 0) {
      upper = { ...base, patch: base.patch + 1, prerelease: [], raw: '' }
    } else {
      upper = { ...base, major: base.major + 1, minor: 0, patch: 0, prerelease: [], raw: '' }
    }
    comparators.push(makeComparator('<', upper, trimmed))
    return comparators
  }

  if (trimmed.startsWith('~')) {
    const partial = parsePartial(trimmed.slice(1))
    if (!partial) return []
    const base = fromPartial(partial, { major: 0, minor: 0, patch: 0 })
    const comparators: Comparator[] = [makeComparator('>=', base, trimmed)]
    let upper: SemVer
    if (partial.minor !== null) {
      upper = { ...base, minor: base.minor + 1, patch: 0, prerelease: [], raw: '' }
    } else {
      upper = { ...base, major: base.major + 1, minor: 0, patch: 0, prerelease: [], raw: '' }
    }
    comparators.push(makeComparator('<', upper, trimmed))
    return comparators
  }

  const operatorMatch = /^(>=|<=|>|<|=)\s*(.*)$/.exec(trimmed)
  const operator = (operatorMatch ? operatorMatch[1] : '=') as ComparatorOperator
  const rest = operatorMatch ? operatorMatch[2] : trimmed

  const partial = parsePartial(rest)
  if (!partial) return []

  if (partial.minor === null) {
    // "1" or "1.x" — any minor/patch.
    const base = fromPartial(partial, { major: 0, minor: 0, patch: 0 })
    const upper = { ...base, major: base.major + 1, minor: 0, patch: 0, prerelease: [], raw: '' }
    if (operator === '=') {
      return [makeComparator('>=', base, trimmed), makeComparator('<', upper, trimmed)]
    }
    return [makeComparator(operator, operator === '>' ? upper : base, trimmed)]
  }

  if (partial.patch === null) {
    // "1.2" or "1.2.x" — any patch.
    const base = fromPartial(partial, { major: 0, minor: 0, patch: 0 })
    const upper = { ...base, minor: base.minor + 1, patch: 0, prerelease: [], raw: '' }
    if (operator === '=') {
      return [makeComparator('>=', base, trimmed), makeComparator('<', upper, trimmed)]
    }
    if (operator === '>') return [makeComparator('>=', upper, trimmed)]
    if (operator === '<=') return [makeComparator('<', upper, trimmed)]
    return [makeComparator(operator, base, trimmed)]
  }

  const exact = fromPartial(partial, { major: 0, minor: 0, patch: 0 })
  return [makeComparator(operator, exact, trimmed)]
}

/** Parse a full range expression into its `||` separated branches. */
export function parseRange(range: string): RangeBranch[] {
  const trimmed = range.trim()
  if (trimmed === '') return []

  const branches: RangeBranch[] = []

  for (const rawBranch of trimmed.split('||')) {
    const source = rawBranch.trim()
    if (source === '') continue

    // Hyphen range: "1.2.3 - 2.0.0"
    const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(source)
    if (hyphen) {
      const comparators = [
        ...expandRangeToken(`>=${hyphen[1]}`),
        ...expandRangeToken(`<=${hyphen[2]}`),
      ]
      branches.push({ comparators, source })
      continue
    }

    const comparators: Comparator[] = []
    for (const token of source.split(/\s+/)) {
      if (token === '') continue
      comparators.push(...expandRangeToken(token))
    }
    branches.push({ comparators, source })
  }

  return branches
}

function testComparator(version: SemVer, comparator: Comparator): boolean {
  const diff = compareSemver(version, comparator.version)
  switch (comparator.operator) {
    case '=':
      return diff === 0
    case '>':
      return diff > 0
    case '>=':
      return diff >= 0
    case '<':
      return diff < 0
    case '<=':
      return diff <= 0
    default:
      return false
  }
}

/** Check a version against a range expression. */
export function satisfiesRange(version: string, range: string): RangeCheck {
  const parsed = parseSemver(version)
  const branches = parseRange(range)

  if (!parsed) {
    return {
      satisfied: false,
      matchedBranch: null,
      branches,
      explanation: `"${version.trim()}" is not a valid semantic version.`,
    }
  }

  if (branches.length === 0) {
    return {
      satisfied: true,
      matchedBranch: null,
      branches,
      explanation: 'The range is empty, so every version satisfies it.',
    }
  }

  for (const branch of branches) {
    if (branch.comparators.length === 0) {
      return {
        satisfied: true,
        matchedBranch: branch,
        branches,
        explanation: 'The range contains a wildcard, so every version satisfies it.',
      }
    }

    const allMatch = branch.comparators.every((comparator) => testComparator(parsed, comparator))

    // npm-style rule: a prerelease version only satisfies a range when the
    // range mentions a prerelease of the same [major, minor, patch] tuple.
    if (allMatch && parsed.prerelease.length > 0) {
      const tupleMatches = branch.comparators.some(
        (comparator) =>
          comparator.version.prerelease.length > 0 &&
          comparator.version.major === parsed.major &&
          comparator.version.minor === parsed.minor &&
          comparator.version.patch === parsed.patch,
      )
      if (!tupleMatches) {
        continue
      }
    }

    if (allMatch) {
      const text = branch.comparators.map((c) => `${c.operator}${c.version.raw}`).join(' ')
      return {
        satisfied: true,
        matchedBranch: branch,
        branches,
        explanation: `${parsed.raw} satisfies "${branch.source}" (${text}).`,
      }
    }
  }

  return {
    satisfied: false,
    matchedBranch: null,
    branches,
    explanation: `${parsed.raw} does not satisfy "${range.trim()}".`,
  }
}

/** Describe how two versions relate to each other. */
export function describeComparison(a: string, b: string): {
  comparison: -1 | 0 | 1 | null
  text: string
} {
  const left = parseSemver(a)
  const right = parseSemver(b)
  if (!left || !right) {
    return {
      comparison: null,
      text: 'Both versions must be valid semantic versions (for example 1.4.2).',
    }
  }
  const comparison = compareSemver(left, right)
  if (comparison === 0) {
    return { comparison, text: `${left.raw} and ${right.raw} are the same version.` }
  }
  const newer = comparison > 0 ? left.raw : right.raw
  const older = comparison > 0 ? right.raw : left.raw
  return { comparison, text: `${newer} is newer than ${older}.` }
}
