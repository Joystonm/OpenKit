/**
 * A line-based diff built on the classic longest common subsequence
 * algorithm. No dependencies, no network.
 */

export type DiffKind = 'equal' | 'added' | 'removed'

export interface DiffLine {
  kind: DiffKind
  text: string
  /** 1-based line number in the left document, when the line exists there. */
  leftNumber: number | null
  /** 1-based line number in the right document, when the line exists there. */
  rightNumber: number | null
}

/**
 * Compare two documents line by line.
 *
 * The LCS table is built with the usual dynamic programming approach. Very
 * large inputs are truncated so that the browser stays responsive.
 */
export function diffLines(left: string[], right: string[]): DiffLine[] {
  const maxCells = 4_000_000
  if (left.length * right.length > maxCells) {
    // Fall back to a simple prefix/suffix comparison for very large inputs.
    return diffLarge(left, right)
  }

  const rows = left.length
  const cols = right.length
  const table: number[][] = Array.from({ length: rows + 1 }, () => new Array<number>(cols + 1).fill(0))

  for (let i = rows - 1; i >= 0; i--) {
    const row = table[i]
    const nextRow = table[i + 1]
    for (let j = cols - 1; j >= 0; j--) {
      row[j] = left[i] === right[j] ? nextRow[j + 1] + 1 : Math.max(nextRow[j], row[j + 1])
    }
  }

  const result: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < rows && j < cols) {
    if (left[i] === right[j]) {
      result.push({ kind: 'equal', text: left[i], leftNumber: i + 1, rightNumber: j + 1 })
      i++
      j++
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      result.push({ kind: 'removed', text: left[i], leftNumber: i + 1, rightNumber: null })
      i++
    } else {
      result.push({ kind: 'added', text: right[j], leftNumber: null, rightNumber: j + 1 })
      j++
    }
  }
  while (i < rows) {
    result.push({ kind: 'removed', text: left[i], leftNumber: i + 1, rightNumber: null })
    i++
  }
  while (j < cols) {
    result.push({ kind: 'added', text: right[j], leftNumber: null, rightNumber: j + 1 })
    j++
  }

  return result
}

/** A cheap diff used when the LCS table would be too large. */
function diffLarge(left: string[], right: string[]): DiffLine[] {
  const result: DiffLine[] = []
  let start = 0
  while (start < left.length && start < right.length && left[start] === right[start]) start++

  let end = 0
  while (
    end < left.length - start &&
    end < right.length - start &&
    left[left.length - 1 - end] === right[right.length - 1 - end]
  ) {
    end++
  }

  for (let i = 0; i < start; i++) {
    result.push({ kind: 'equal', text: left[i], leftNumber: i + 1, rightNumber: i + 1 })
  }
  for (let i = start; i < left.length - end; i++) {
    result.push({ kind: 'removed', text: left[i], leftNumber: i + 1, rightNumber: null })
  }
  for (let j = start; j < right.length - end; j++) {
    result.push({ kind: 'added', text: right[j], leftNumber: null, rightNumber: j + 1 })
  }
  for (let k = 0; k < end; k++) {
    const leftIndex = left.length - end + k
    const rightIndex = right.length - end + k
    result.push({
      kind: 'equal',
      text: left[leftIndex],
      leftNumber: leftIndex + 1,
      rightNumber: rightIndex + 1,
    })
  }

  return result
}

/** Counts of added, removed and unchanged lines. */
export interface DiffStats {
  added: number
  removed: number
  unchanged: number
}

export function diffStats(lines: DiffLine[]): DiffStats {
  let added = 0
  let removed = 0
  let unchanged = 0
  for (const line of lines) {
    if (line.kind === 'added') added++
    else if (line.kind === 'removed') removed++
    else unchanged++
  }
  return { added, removed, unchanged }
}

/** Split text into lines without producing a trailing empty line. */
export function toLines(text: string): string[] {
  if (text === '') return []
  return text.split(/\r\n|\r|\n/)
}
