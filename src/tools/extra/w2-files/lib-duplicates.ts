/**
 * Duplicate and near-duplicate file name detection.
 *
 * "Near duplicate" means two names that differ only in noise that file
 * managers add: `report.pdf` / `report (1).pdf`, `IMG_2034.JPG` /
 * `IMG_2034 (edited).JPG`, `notes-final.txt` / `notes final draft.txt`.
 */

/** Words that file managers and people append without changing the content. */
const NOISE_WORDS = [
  'copy',
  'copie',
  'final',
  'draft',
  'backup',
  'bak',
  'new',
  'old',
  'untitled',
  'document',
  'file',
  'version',
  'v',
  'edited',
  'duplicate',
  'temp',
  'tmp',
]

export interface DuplicateGroup {
  /** The key that grouped these names together. */
  key: string
  /** Every name in the group, in input order. */
  names: string[]
  /** How many names the group holds. */
  count: number
  /** The names with the noise removed. */
  normalised: string[]
}

export interface DuplicateReport {
  /** Names that are byte-for-byte identical. */
  exact: DuplicateGroup[]
  /** Names that only differ in case. */
  caseInsensitive: DuplicateGroup[]
  /** Names that differ only by noise words, copy counters or separators. */
  near: DuplicateGroup[]
  /** Total number of names that were analysed. */
  totalNames: number
  /** Number of names involved in at least one duplicate group. */
  involvedNames: number
  /** Number of redundant copies that could be removed. */
  redundantCopies: number
}

/** Strip the extension from a file name (dotfiles keep their name). */
export function stripExtension(name: string): string {
  const slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'))
  const base = slash >= 0 ? name.slice(slash + 1) : name
  const dot = base.lastIndexOf('.')
  if (dot <= 0) return base
  return base.slice(0, dot)
}

/** Get the extension of a file name, lower-cased and without the dot. */
export function fileExtension(name: string): string {
  const slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'))
  const base = slash >= 0 ? name.slice(slash + 1) : name
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}

/**
 * Reduce a name to its "content": lower-case, without extension, without
 * copy counters, without noise words and without separators.
 */
export function normaliseName(name: string): string {
  let base = stripExtension(name)
    .toLowerCase()
    .replace(/\((?:\d+)\)/g, ' ')
    .replace(/[\s._\-]+/g, ' ')

  const words = base
    .split(' ')
    .filter((word) => word.length > 0)
    .filter((word) => !NOISE_WORDS.includes(word))

  const kept = words.join(' ')
  return kept.length > 0 ? kept : base.trim()
}

/** Group a list of names by an exact key. */
function groupBy(names: string[], keyOf: (name: string) => string): DuplicateGroup[] {
  const map = new Map<string, string[]>()
  for (const name of names) {
    const key = keyOf(name)
    if (!key) continue
    const bucket = map.get(key)
    if (bucket) bucket.push(name)
    else map.set(key, [name])
  }
  return Array.from(map.entries())
    .filter(([, group]) => group.length > 1)
    .map(([key, group]) => ({
      key,
      names: group,
      count: group.length,
      normalised: group.map(normaliseName),
    }))
}

/**
 * Analyse a list of file names and report the duplicates.
 *
 * The three passes are deliberately independent: an exact duplicate is also a
 * case-insensitive duplicate, so the UI shows the exact group first and then
 * the case and near-duplicate groups that are *not* already reported.
 */
export function findDuplicates(names: string[]): DuplicateReport {
  const cleaned = names.map((name) => name.trim()).filter((name) => name.length > 0)

  const exact = groupBy(cleaned, (name) => name)
  const exactKeys = new Set(exact.map((group) => group.key))

  const caseInsensitive = groupBy(
    cleaned.filter((name) => !exactKeys.has(name)),
    (name) => name.toLowerCase(),
  ).filter((group) => new Set(group.names.map((name) => name.toLowerCase())).size < group.names.length)

  const alreadyCovered = new Set<string>()
  for (const group of exact) alreadyCovered.add(group.names[0].toLowerCase())
  for (const group of caseInsensitive) alreadyCovered.add(group.names[0].toLowerCase())

  // Only report near-duplicates between names that are not already identical
  // or case-only variants.
  const nearCandidates = cleaned.filter((name) => !alreadyCovered.has(name.toLowerCase()))
  const nearAll = groupBy(nearCandidates, normaliseName).filter(
    (group) => new Set(group.names.map((name) => name.toLowerCase())).size > 1,
  )

  const involved = new Set<string>()
  for (const group of [...exact, ...caseInsensitive, ...nearAll]) {
    for (const name of group.names) involved.add(name)
  }

  const redundantCopies =
    exact.reduce((sum, group) => sum + group.count - 1, 0) +
    caseInsensitive.reduce((sum, group) => sum + group.count - 1, 0) +
    nearAll.reduce((sum, group) => sum + group.count - 1, 0)

  return {
    exact,
    caseInsensitive,
    near: nearAll,
    totalNames: cleaned.length,
    involvedNames: involved.size,
    redundantCopies,
  }
}
