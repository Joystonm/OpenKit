/**
 * File age calculations.
 *
 * "How old is this file?" is asked in two ways: as calendar age (how long
 * since the file was last modified) and as storage age (how much space the
 * file has been holding onto over that time). Both are computed here.
 */

const MS_PER_DAY = 86_400_000
const MS_PER_HOUR = 3_600_000

export interface CalendarAge {
  /** Whole years elapsed (calendar years, not 365-day blocks). */
  years: number
  /** Whole months left over after the years. */
  months: number
  /** Whole days left over after the months. */
  days: number
  /** Total whole days between the two dates. */
  totalDays: number
  /** Total whole months, counted as 30-day blocks plus the calendar months. */
  totalMonths: number
  /** Total whole years, counted as 365-day blocks plus the calendar years. */
  totalYears: number
  /** Whole hours between the two dates. */
  totalHours: number
  /** The remainder in days, with a fraction, for a precise readout. */
  exactDays: number
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/**
 * Whole days between two dates, ignoring the time of day.
 * A negative result means `to` is before `from`.
 */
export function differenceInDays(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / MS_PER_DAY)
}

/**
 * Calendar-aware age between two dates.
 *
 * Uses real calendar months, so 31 Jan → 28 Feb is one month (the shortest
 * month wins) rather than 28/30 of a month.
 */
export function calendarAge(from: Date, to: Date): CalendarAge {
  const ms = to.getTime() - from.getTime()
  const totalHours = Math.trunc(ms / MS_PER_HOUR)
  const exactDays = ms / MS_PER_DAY

  let years = to.getFullYear() - from.getFullYear()
  let months = to.getMonth() - from.getMonth()
  let days = to.getDate() - from.getDate()

  if (days < 0) {
    months -= 1
    // Borrow the number of days from the month before the end date.
    const borrowMonth = new Date(to.getFullYear(), to.getMonth(), 0).getDate()
    days += borrowMonth
  }
  if (months < 0) {
    years -= 1
    months += 12
  }

  const totalDays = differenceInDays(from, to)
  const totalMonths = Math.trunc(totalDays / 30.44)
  const totalYears = Math.trunc(totalDays / 365.25)

  return {
    years,
    months,
    days,
    totalDays,
    totalMonths,
    totalYears,
    totalHours,
    exactDays,
  }
}

/**
 * Human label for an age, in the style of a file browser.
 *
 * `today`, `yesterday`, `3 days ago`, `2 months ago`, `1 year ago`.
 */
export function describeAge(age: CalendarAge): string {
  if (age.totalDays < 0) return 'in the future'
  if (age.totalDays === 0) return 'today'
  if (age.totalDays === 1) return 'yesterday'
  if (age.totalDays < 7) return `${age.totalDays} days ago`
  if (age.totalDays < 31) {
    const weeks = Math.floor(age.totalDays / 7)
    if (weeks === 1) return '1 week ago'
    return `${weeks} weeks ago`
  }
  if (age.totalDays < 365) {
    const months = Math.max(1, Math.floor(age.totalDays / 30.44))
    return months === 1 ? '1 month ago' : `${months} months ago`
  }
  const years = Math.max(1, Math.floor(age.totalDays / 365.25))
  if (years === 1) return '1 year ago'
  return `${years} years ago`
}

/** Label for the "last modified" line of a file listing. */
export function lastModifiedLabel(modifiedAt: Date, now: Date = new Date()): string {
  const age = calendarAge(modifiedAt, now)
  return `Last modified ${describeAge(age)}`
}

export interface FileAgeReport {
  /** The date the file was last modified. */
  modifiedAt: Date
  /** The reference date the age was measured against. */
  referenceAt: Date
  /** Calendar breakdown of the age. */
  age: CalendarAge
  /** Short human label, e.g. "3 months ago". */
  label: string
  /** Full sentence, e.g. "Last modified 3 months ago". */
  lastModified: string
  /** File size in bytes, when known. */
  sizeBytes: number | null
  /** Size in mebibytes, when known. */
  sizeMebibytes: number | null
  /**
   * Storage held over the file's lifetime: bytes × days.
   * A rough "how much space has this file been squatting on" figure.
   */
  storageDayBytes: number | null
  /** The same figure in gibibytes. */
  storageDayGibibytes: number | null
}

/**
 * Full report for one file: age since the last modification, a label for it,
 * and the storage the file has been holding onto.
 */
export function fileAgeReport(
  modifiedAt: Date,
  referenceAt: Date = new Date(),
  sizeBytes: number | null = null,
): FileAgeReport {
  const age = calendarAge(modifiedAt, referenceAt)
  const label = describeAge(age)
  const storageDayBytes =
    sizeBytes === null ? null : Math.round(sizeBytes * Math.max(0, age.totalDays))

  return {
    modifiedAt,
    referenceAt,
    age,
    label,
    lastModified: `Last modified ${label}`,
    sizeBytes,
    sizeMebibytes: sizeBytes === null ? null : sizeBytes / (1024 * 1024),
    storageDayBytes,
    storageDayGibibytes:
      storageDayBytes === null ? null : storageDayBytes / (1024 * 1024 * 1024),
  }
}

/**
 * Compare a set of files and report which ones are the oldest and newest.
 */
export interface FileAgeEntry {
  name: string
  modifiedAt: Date
  sizeBytes: number | null
}

export interface FileAgeOverview {
  entries: { entry: FileAgeEntry; report: FileAgeReport }[]
  oldest: { entry: FileAgeEntry; report: FileAgeReport } | null
  newest: { entry: FileAgeEntry; report: FileAgeReport } | null
  /** Total bytes across every file. */
  totalBytes: number
  /** Combined storage-days across every file. */
  totalStorageDayBytes: number
}

export function fileAgeOverview(
  entries: FileAgeEntry[],
  referenceAt: Date = new Date(),
): FileAgeOverview {
  const enriched = entries.map((entry) => ({
    entry,
    report: fileAgeReport(entry.modifiedAt, referenceAt, entry.sizeBytes),
  }))

  const sorted = [...enriched].sort(
    (a, b) => a.entry.modifiedAt.getTime() - b.entry.modifiedAt.getTime(),
  )

  return {
    entries: enriched,
    oldest: sorted[0] ?? null,
    newest: sorted.length > 0 ? sorted[sorted.length - 1] : null,
    totalBytes: entries.reduce((sum, entry) => sum + (entry.sizeBytes ?? 0), 0),
    totalStorageDayBytes: enriched.reduce(
      (sum, item) => sum + (item.report.storageDayBytes ?? 0),
      0,
    ),
  }
}
