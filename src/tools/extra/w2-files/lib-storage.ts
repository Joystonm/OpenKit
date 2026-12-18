/**
 * Storage planner.
 *
 * Given a list of files and a list of storage targets (drives, quotas, cloud
 * buckets), work out how the files fit: which file lands on which target, how
 * much space each target uses, how much is left, and what does not fit at all.
 *
 * Packing uses first-fit-decreasing: sort the files largest first, then put
 * each one on the first target that still has room. That keeps the number of
 * used targets low and the leftovers large.
 */

/** A file to be placed. */
export interface PlannedFile {
  name: string
  /** Size in bytes. */
  size: number
}

/** A destination the files may be written to. */
export interface StorageTarget {
  name: string
  /** Total capacity in bytes. */
  capacity: number
}

/** One file placed on one target. */
export interface Placement {
  file: PlannedFile
  targetName: string
}

export interface TargetUsage {
  name: string
  capacity: number
  /** Bytes used by the files placed here. */
  used: number
  /** Capacity minus used. */
  free: number
  /** Percentage of the capacity used, 0–100. */
  usedPercent: number
  /** Files placed on this target. */
  files: PlannedFile[]
}

export interface StoragePlan {
  placements: Placement[]
  usage: TargetUsage[]
  /** Files that fit on no target. */
  unplaced: PlannedFile[]
  /** Total size of all files. */
  totalFileBytes: number
  /** Total capacity of all targets. */
  totalCapacity: number
  /** Capacity left across all targets after placement. */
  totalFree: number
  /** Percentage of the total capacity used. */
  overallUsedPercent: number
  /** True when every file was placed. */
  complete: boolean
}

/**
 * Place files onto targets using first-fit-decreasing.
 *
 * Files larger than every target are reported as unplaced rather than being
 * silently dropped.
 */
export function planStorage(files: PlannedFile[], targets: StorageTarget[]): StoragePlan {
  const ordered = [...files].sort((a, b) => b.size - a.size)

  const state = targets.map((target) => ({
    name: target.name,
    capacity: Math.max(0, target.capacity),
    used: 0,
    files: [] as PlannedFile[],
  }))

  const placements: Placement[] = []
  const unplaced: PlannedFile[] = []

  for (const file of ordered) {
    const target = state.find((candidate) => candidate.capacity - candidate.used >= file.size)
    if (!target) {
      unplaced.push(file)
      continue
    }
    target.used += file.size
    target.files.push(file)
    placements.push({ file, targetName: target.name })
  }

  const totalFileBytes = files.reduce((sum, file) => sum + file.size, 0)
  const totalCapacity = state.reduce((sum, target) => sum + target.capacity, 0)
  const totalUsed = state.reduce((sum, target) => sum + target.used, 0)

  return {
    placements,
    usage: state.map((target) => ({
      name: target.name,
      capacity: target.capacity,
      used: target.used,
      free: target.capacity - target.used,
      usedPercent:
        target.capacity === 0 ? 0 : Math.min(100, (target.used / target.capacity) * 100),
      files: target.files,
    })),
    unplaced,
    totalFileBytes,
    totalCapacity,
    totalFree: totalCapacity - totalUsed,
    overallUsedPercent:
      totalCapacity === 0 ? 0 : Math.min(100, (totalUsed / totalCapacity) * 100),
    complete: unplaced.length === 0,
  }
}

/**
 * Parse a human size such as `512 GB`, `4.5mb` or `1024`.
 *
 * Binary units are used (1 KB = 1024 bytes) to match how operating systems
 * report drive sizes. Returns `null` when the text cannot be understood.
 */
export function parseSize(input: string): number | null {
  const text = input.trim().toLowerCase().replace(/,/g, '')
  if (!text) return null

  const match = /^(-?\d+(?:\.\d+)?)\s*([a-z]*)$/.exec(text)
  if (!match) return null

  const value = Number.parseFloat(match[1])
  if (!Number.isFinite(value)) return null

  const unit = match[2]
  const multipliers: Record<string, number> = {
    '': 1,
    b: 1,
    byte: 1,
    bytes: 1,
    k: 1024,
    kb: 1024,
    kib: 1024,
    m: 1024 ** 2,
    mb: 1024 ** 2,
    mib: 1024 ** 2,
    g: 1024 ** 3,
    gb: 1024 ** 3,
    gib: 1024 ** 3,
    t: 1024 ** 4,
    tb: 1024 ** 4,
    tib: 1024 ** 4,
    p: 1024 ** 5,
    pb: 1024 ** 5,
    pib: 1024 ** 5,
  }

  const multiplier = multipliers[unit]
  if (multiplier === undefined) return null
  return Math.round(value * multiplier)
}

/**
 * Split a line into a name and a trailing size.
 *
 * Handles both `report.pdf 12 MB` (number and unit as two tokens) and
 * `report.pdf 12582912` (a plain byte count). Returns `null` when the line
 * carries no size at all.
 */
function splitNameAndSize(line: string): { name: string; sizeText: string } | null {
  const tokens = line.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return null

  const last = tokens[tokens.length - 1]
  const secondLast = tokens[tokens.length - 2]

  // A bare unit after a number: `12 MB`.
  if (
    tokens.length >= 2 &&
    /^[a-z]+$/i.test(last) &&
    /^\d+(?:\.\d+)?$/.test(secondLast) &&
    parseSize(`${secondLast} ${last}`) !== null
  ) {
    return {
      name: tokens.slice(0, -2).join(' '),
      sizeText: `${secondLast} ${last}`,
    }
  }

  // A single token that is itself a size: `12582912`.
  if (tokens.length >= 2 && /\d/.test(last) && parseSize(last) !== null) {
    return { name: tokens.slice(0, -1).join(' '), sizeText: last }
  }

  return null
}

/**
 * Parse lines of `name size` into files.
 *
 * The size may be a plain number of bytes or a human size such as `12 MB`.
 * A line with no size is treated as an empty file.
 */
export function parseFileList(input: string): PlannedFile[] {
  const files: PlannedFile[] = []

  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim().replace(/^["']|["']$/g, '')
    if (!line) continue

    const parts = splitNameAndSize(line)
    if (!parts) {
      files.push({ name: line, size: 0 })
      continue
    }

    files.push({
      name: parts.name || line,
      size: parseSize(parts.sizeText) ?? 0,
    })
  }

  return files
}

/**
 * Parse lines of `name capacity` into targets.
 *
 * A line with no capacity is skipped, because a target without a capacity
 * cannot be planned for.
 */
export function parseTargetList(input: string): StorageTarget[] {
  const targets: StorageTarget[] = []

  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim().replace(/^["']|["']$/g, '')
    if (!line) continue

    const parts = splitNameAndSize(line)
    if (!parts) continue

    const capacity = parseSize(parts.sizeText)
    if (capacity === null) continue

    targets.push({
      name: parts.name || `Target ${targets.length + 1}`,
      capacity,
    })
  }

  return targets
}
