/**
 * Semantic Versioning 2.0.0 — parsing, comparison and range matching.
 *
 * The range grammar follows npm's node-semver closely enough for the everyday
 * cases: exact versions, comparison operators, caret and tilde ranges, `x`
 * wildcards, hyphen ranges and `||` unions.
 */

export interface SemVer {
  major: number
  minor: number
  patch: number
  prerelease: (string | number)[]
  build: string[]
  raw: string
}

/** A version that may leave parts out — `1`, `1.2`, `1.x`, `1.2.3-beta`. */
export interface PartialVersion {
  major: number | null
  minor: number | null
  patch: number | null
  prerelease?: (string | number)[]
  build?: string[]
}

export type ComparatorOp = '<' | '<=' | '>' | '>=' | '='

export interface Comparator {
  op: ComparatorOp
  version: SemVer
}

const FULL_VERSION =
  /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/

const PARTIAL_VERSION =
  /^v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/

/** Split a prerelease string into its dot-separated identifiers. */
function parsePrerelease(text: string | undefined): (string | number)[] {
  if (!text) return []
  return text.split('.').map((part) => (/^\d+$/.test(part) ? Number(part) : part))
}

/** Split a build-metadata string into its dot-separated identifiers. */
function parseBuild(text: string | undefined): string[] {
  if (!text) return []
  return text.split('.')
}

/** Parse a complete `major.minor.patch` version. Returns null when invalid. */
export function parseVersion(input: string): SemVer | null {
  const match = FULL_VERSION.exec(input.trim())
  if (!match) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: parsePrerelease(match[4]),
    build: parseBuild(match[5]),
    raw: input.trim(),
  }
}

/** Parse a version that may omit parts or use `x` wildcards. */
export function parsePartialVersion(input: string): PartialVersion | null {
  const match = PARTIAL_VERSION.exec(input.trim())
  if (!match) return null
  const part = (value: string | undefined): number | null => {
    if (value === undefined) return null
    if (value === 'x' || value === 'X' || value === '*') return null
    return Number(value)
  }
  return {
    major: part(match[1]),
    minor: part(match[2]),
    patch: part(match[3]),
    prerelease: parsePrerelease(match[4]),
    build: parseBuild(match[5]),
  }
}

/**
 * Compare prerelease identifiers the way the specification requires: numeric
 * identifiers compare numerically and always rank below alphanumeric ones.
 */
export function comparePrerelease(
  a: (string | number)[],
  b: (string | number)[],
): number {
  if (a.length === 0 && b.length === 0) return 0
  if (a.length === 0) return 1
  if (b.length === 0) return -1
  const length = Math.min(a.length, b.length)
  for (let i = 0; i < length; i++) {
    const left = a[i]
    const right = b[i]
    const leftIsNumber = typeof left === 'number'
    const rightIsNumber = typeof right === 'number'
    if (leftIsNumber && rightIsNumber) {
      if (left !== right) return left < right ? -1 : 1
      continue
    }
    if (leftIsNumber) return -1
    if (rightIsNumber) return 1
    if (left !== right) return left < right ? -1 : 1
  }
  if (a.length === b.length) return 0
  return a.length < b.length ? -1 : 1
}

/** Compare two versions. Returns -1, 0 or 1. */
export function compareVersions(a: string | SemVer, b: string | SemVer): number {
  const left = typeof a === 'string' ? parseVersion(a) : a
  const right = typeof b === 'string' ? parseVersion(b) : b
  if (!left || !right) {
    throw new Error('Both versions must be complete semantic versions.')
  }
  if (left.major !== right.major) return left.major < right.major ? -1 : 1
  if (left.minor !== right.minor) return left.minor < right.minor ? -1 : 1
  if (left.patch !== right.patch) return left.patch < right.patch ? -1 : 1
  return comparePrerelease(left.prerelease, right.prerelease)
}

/** Render a parsed version back to its canonical text. */
export function formatVersion(version: SemVer): string {
  let text = `${version.major}.${version.minor}.${version.patch}`
  if (version.prerelease.length > 0) text += `-${version.prerelease.join('.')}`
  if (version.build.length > 0) text += `+${version.build.join('.')}`
  return text
}

export type ReleaseKind =
  | 'major'
  | 'minor'
  | 'patch'
  | 'premajor'
  | 'preminor'
  | 'prepatch'
  | 'prerelease'

/**
 * Produce the next version for a release kind.
 *
 * `prerelease` keeps the current core version when it already carries a
 * pre-release tag (incrementing the last numeric identifier) and otherwise
 * bumps the patch, matching npm's `semver.inc`.
 */
export function bumpVersion(input: string, release: ReleaseKind): string | null {
  const version = parseVersion(input)
  if (!version) return null
  const { major, minor, patch, prerelease } = version

  switch (release) {
    case 'major':
      return `${major + 1}.0.0`
    case 'minor':
      return `${major}.${minor + 1}.0`
    case 'patch':
      return `${major}.${minor}.${patch + 1}`
    case 'premajor':
      return `${major + 1}.0.0-0`
    case 'preminor':
      return `${major}.${minor + 1}.0-0`
    case 'prepatch':
      return `${major}.${minor}.${patch + 1}-0`
    case 'prerelease': {
      if (prerelease.length === 0) return `${major}.${minor}.${patch + 1}-0`
      const next = [...prerelease]
      const last = next[next.length - 1]
      if (typeof last === 'number') {
        next[next.length - 1] = last + 1
      } else {
        next.push(0)
      }
      return `${major}.${minor}.${patch}-${next.join('.')}`
    }
  }
}

/** Fill a partial version's missing parts with zeroes. */
function fillVersion(partial: PartialVersion): SemVer {
  return {
    major: partial.major ?? 0,
    minor: partial.minor ?? 0,
    patch: partial.patch ?? 0,
    prerelease: partial.prerelease ?? [],
    build: partial.build ?? [],
    raw: '',
  }
}

function makeComparator(op: ComparatorOp, version: SemVer): Comparator {
  return { op, version }
}

/** `1.2.3` → an exact comparator. */
function exactComparators(partial: PartialVersion): Comparator[] {
  if (partial.major === null) return []
  if (partial.minor === null) {
    return [
      makeComparator('>=', fillVersion({ ...partial, minor: 0, patch: 0 })),
      makeComparator('<', fillVersion({ ...partial, major: partial.major + 1, minor: 0, patch: 0 })),
    ]
  }
  if (partial.patch === null) {
    return [
      makeComparator('>=', fillVersion({ ...partial, patch: 0 })),
      makeComparator('<', fillVersion({ ...partial, minor: partial.minor + 1, patch: 0 })),
    ]
  }
  return [makeComparator('=', fillVersion(partial))]
}

/** `^1.2.3` — allow changes that do not modify the left-most non-zero part. */
function caretComparators(partial: PartialVersion): Comparator[] {
  if (partial.major === null) return []
  const lower = fillVersion(partial)
  let upper: SemVer
  if (partial.major !== 0) {
    upper = fillVersion({ major: partial.major + 1, minor: 0, patch: 0 })
  } else if (partial.minor === null) {
    upper = fillVersion({ major: 1, minor: 0, patch: 0 })
  } else if (partial.minor !== 0) {
    upper = fillVersion({ major: 0, minor: partial.minor + 1, patch: 0 })
  } else if (partial.patch === null) {
    upper = fillVersion({ major: 0, minor: 1, patch: 0 })
  } else {
    upper = fillVersion({ major: 0, minor: 0, patch: partial.patch + 1 })
  }
  return [makeComparator('>=', lower), makeComparator('<', upper)]
}

/** `~1.2.3` — allow patch-level changes. */
function tildeComparators(partial: PartialVersion): Comparator[] {
  if (partial.major === null) return []
  const lower = fillVersion(partial)
  const upper =
    partial.minor === null
      ? fillVersion({ major: partial.major + 1, minor: 0, patch: 0 })
      : fillVersion({ major: partial.major, minor: partial.minor + 1, patch: 0 })
  return [makeComparator('>=', lower), makeComparator('<', upper)]
}

/** Turn one range token into the comparators it stands for. */
function expandToken(token: string): Comparator[] | null {
  const trimmed = token.trim()
  if (trimmed === '') return null
  if (trimmed === '*' || trimmed === 'x' || trimmed === 'X') return []

  const opMatch = /^(>=|<=|>|<|=|\^|~)?\s*(.+)$/.exec(trimmed)
  if (!opMatch) return null
  const op = opMatch[1] ?? ''
  const versionText = opMatch[2].trim()

  const partial = parsePartialVersion(versionText)
  if (!partial || partial.major === null) return null

  switch (op) {
    case '':
    case '=':
      return exactComparators(partial)
    case '>': {
      if (partial.minor === null) {
        return [makeComparator('>=', fillVersion({ major: partial.major + 1, minor: 0, patch: 0 }))]
      }
      if (partial.patch === null) {
        return [
          makeComparator('>=', fillVersion({ major: partial.major, minor: partial.minor + 1, patch: 0 })),
        ]
      }
      return [makeComparator('>', fillVersion(partial))]
    }
    case '>=':
      return [makeComparator('>=', fillVersion(partial))]
    case '<':
      return [makeComparator('<', fillVersion(partial))]
    case '<=': {
      if (partial.minor === null) {
        return [makeComparator('<', fillVersion({ major: partial.major + 1, minor: 0, patch: 0 }))]
      }
      if (partial.patch === null) {
        return [makeComparator('<', fillVersion({ major: partial.major, minor: partial.minor + 1, patch: 0 }))]
      }
      return [makeComparator('<=', fillVersion(partial))]
    }
    case '^':
      return caretComparators(partial)
    case '~':
      return tildeComparators(partial)
    default:
      return null
  }
}

/**
 * Parse a range into a list of alternative comparator sets.
 *
 * Each entry in the returned array is one `||` branch and holds the
 * comparators that must all hold for that branch to match. Returns null when
 * the range cannot be understood.
 */
export function parseRange(range: string): Comparator[][] | null {
  const trimmed = range.trim()
  if (trimmed === '') return null

  const branches: Comparator[][] = []
  for (const branch of trimmed.split('||')) {
    const tokens = branch.trim().split(/\s+/).filter(Boolean)
    const comparators: Comparator[] = []

    const hyphenIndex = tokens.indexOf('-')
    if (hyphenIndex > 0 && hyphenIndex < tokens.length - 1) {
      const low = parsePartialVersion(tokens[hyphenIndex - 1])
      const high = parsePartialVersion(tokens[hyphenIndex + 1])
      if (!low || !high || low.major === null || high.major === null) return null
      comparators.push(makeComparator('>=', fillVersion(low)))
      comparators.push(makeComparator('<=', fillVersion(high)))
      tokens.splice(hyphenIndex - 1, 3)
    }

    for (const token of tokens) {
      const expanded = expandToken(token)
      if (!expanded) return null
      comparators.push(...expanded)
    }

    branches.push(comparators)
  }
  return branches
}

/** True when the range can be understood. */
export function isValidRange(range: string): boolean {
  return parseRange(range) !== null
}

function satisfiesComparator(version: SemVer, comparator: Comparator): boolean {
  const result = compareVersions(version, comparator.version)
  switch (comparator.op) {
    case '=':
      return result === 0
    case '>':
      return result > 0
    case '>=':
      return result >= 0
    case '<':
      return result < 0
    case '<=':
      return result <= 0
  }
}

/**
 * Does the version satisfy every comparator in the set?
 *
 * A pre-release version only matches a range when the range itself mentions a
 * pre-release of the same `major.minor.patch`, which is the rule npm applies
 * and the one that stops `1.0.0-beta.1` from silently matching `>=1.0.0`.
 */
export function satisfiesBranch(version: SemVer, comparators: Comparator[]): boolean {
  for (const comparator of comparators) {
    if (!satisfiesComparator(version, comparator)) return false
  }
  if (version.prerelease.length > 0) {
    const allowed = comparators.some(
      (comparator) =>
        comparator.version.prerelease.length > 0 &&
        comparator.version.major === version.major &&
        comparator.version.minor === version.minor &&
        comparator.version.patch === version.patch,
    )
    if (!allowed) return false
  }
  return true
}

/**
 * Does the version satisfy the range? Returns null when either the version or
 * the range cannot be parsed, so callers can tell "no" apart from "invalid".
 */
export function satisfies(versionText: string, rangeText: string): boolean | null {
  const version = parseVersion(versionText)
  if (!version) return null
  const branches = parseRange(rangeText)
  if (!branches) return null
  return branches.some((branch) => satisfiesBranch(version, branch))
}

/** Explain, in words, which parts of a range match a version. */
export function explainRange(versionText: string, rangeText: string): string[] {
  const version = parseVersion(versionText)
  const branches = parseRange(rangeText)
  if (!version || !branches) return []
  const notes: string[] = []
  branches.forEach((branch, index) => {
    const label = branches.length > 1 ? `Branch ${index + 1}` : 'The range'
    const failed = branch.find((comparator) => !satisfiesComparator(version, comparator))
    if (!failed) {
      notes.push(`${label} matches (all ${branch.length} condition(s) hold).`)
      return
    }
    notes.push(
      `${label} does not match: needs ${failed.op} ${formatVersion(failed.version)}.`,
    )
  })
  return notes
}
