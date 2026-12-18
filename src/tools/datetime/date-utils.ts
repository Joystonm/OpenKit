/**
 * Date helpers shared by the date-time tools and the date-based utilities.
 *
 * Everything here works on the browser's local time zone unless a function
 * explicitly says otherwise. Day arithmetic is done on "wall clock" calendar
 * components (via `Date.UTC`) so that daylight-saving transitions never
 * shift a day count by one.
 */

export const MS_PER_SECOND = 1000
export const MS_PER_MINUTE = 60_000
export const MS_PER_HOUR = 3_600_000
export const MS_PER_DAY = 86_400_000

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export const MONTH_SHORT = MONTH_NAMES.map((m) => m.slice(0, 3))

export function pad(value: number, width = 2): string {
  return String(Math.trunc(value)).padStart(width, '0')
}

/** `YYYY-MM-DD` for the local calendar day of `date`. */
export function toDateInputValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * `YYYY-MM-DDTHH:MM` for the local wall clock of `date`.
 *
 * The `T` separator is required: a `datetime-local` input only accepts a value
 * in this exact form, and a space makes the field read as empty.
 */
export function toDateTimeInputValue(date: Date): string {
  return `${toDateInputValue(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * Parse a user-entered date.
 *
 * `YYYY-MM-DD` is parsed as a local calendar date (not UTC), and anything
 * else falls through to the native parser. Returns `null` when the value is
 * not a usable date.
 */
export function parseDateInput(value: string): Date | null {
  const trimmed = value.trim()
  if (trimmed === '') return null

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (iso) {
    const year = Number(iso[1])
    const month = Number(iso[2])
    const day = Number(iso[3])
    const date = new Date(year, month - 1, day)
    if (
      date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
    ) {
      return date
    }
    return null
  }

  const parsed = new Date(trimmed)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/** Parse a `YYYY-MM-DD` value, throwing a friendly message when invalid. */
export function requireDateInput(value: string, label: string): Date {
  const date = parseDateInput(value)
  if (!date) throw new Error(`${label} is not a valid date. Use the YYYY-MM-DD format.`)
  return date
}

export function formatDate(date: Date): string {
  return toDateInputValue(date)
}

export function formatTime(date: Date, withSeconds = true): string {
  const base = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return withSeconds ? `${base}:${pad(date.getSeconds())}` : base
}

export function formatDateTime(date: Date): string {
  return `${formatDate(date)} ${formatTime(date)}`
}

export function weekdayName(date: Date): string {
  return WEEKDAY_NAMES[date.getDay()]
}

/** `YYYY-MM-DD HH:MM:SS` for the UTC wall clock of an instant. */
export function formatUtcDateTime(date: Date): string {
  const day = `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`
  return `${day} ${time}`
}

/** The weekday name of an instant in UTC. */
export function weekdayNameUtc(date: Date): string {
  return WEEKDAY_NAMES[date.getUTCDay()]
}

export function monthName(date: Date): string {
  return MONTH_NAMES[date.getMonth()]
}

/** Local midnight of the given date. */
export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/** Local midnight `days` after (or before) `date`. */
export function addDaysTo(date: Date, days: number): Date {
  const result = new Date(date.getTime())
  result.setDate(result.getDate() + days)
  return result
}

/** Add months, clamping to the end of the target month (31 Jan + 1 month → 28/29 Feb). */
export function addMonthsTo(date: Date, months: number): Date {
  const result = new Date(date.getTime())
  const day = result.getDate()
  result.setDate(1)
  result.setMonth(result.getMonth() + months)
  const daysInTarget = daysInMonth(result.getFullYear(), result.getMonth())
  result.setDate(Math.min(day, daysInTarget))
  return result
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate()
}

export function isWeekendDate(date: Date): boolean {
  const day = date.getDay()
  return day === 0 || day === 6
}

/** Calendar days between two dates (b - a), ignoring the time of day. */
export function daysBetween(a: Date, b: Date): number {
  const aUtc = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const bUtc = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((bUtc - aUtc) / MS_PER_DAY)
}

/** Every calendar day from `start` to `end` inclusive. */
export function eachDayInclusive(start: Date, end: Date): Date[] {
  const days: Date[] = []
  const step = daysBetween(start, end) >= 0 ? 1 : -1
  let cursor = startOfLocalDay(start)
  const last = startOfLocalDay(end)
  let guard = 0
  while (guard < 100_000) {
    days.push(cursor)
    if (cursor.getTime() === last.getTime()) break
    cursor = addDaysTo(cursor, step)
    guard += 1
  }
  return days
}

/**
 * Working days between two dates (inclusive of both ends), skipping weekends
 * and any date present in `holidays` (a set of `YYYY-MM-DD` strings).
 *
 * Pass `excludeWeekends: false` to count every day that is not a holiday.
 */
export function businessDaysBetween(
  a: Date,
  b: Date,
  holidays: Set<string> = new Set(),
  excludeWeekends = true,
): number {
  let count = 0
  for (const day of eachDayInclusive(a, b)) {
    if (excludeWeekends && isWeekendDate(day)) continue
    if (holidays.has(toDateInputValue(day))) continue
    count += 1
  }
  return count
}

/** Weekend days between two dates (inclusive of both ends). */
export function weekendDaysBetween(a: Date, b: Date): number {
  let count = 0
  for (const day of eachDayInclusive(a, b)) {
    if (isWeekendDate(day)) count += 1
  }
  return count
}

/** Add (or subtract) business days, skipping weekends and holidays. */
export function addBusinessDays(
  date: Date,
  count: number,
  holidays: Set<string> = new Set(),
): Date {
  const step = count >= 0 ? 1 : -1
  let remaining = Math.abs(count)
  let cursor = startOfLocalDay(date)
  while (remaining > 0) {
    cursor = addDaysTo(cursor, step)
    if (isWeekendDate(cursor)) continue
    if (holidays.has(toDateInputValue(cursor))) continue
    remaining -= 1
  }
  return cursor
}

/** Whole calendar months between two dates (fractional part dropped). */
export function monthsBetween(a: Date, b: Date): number {
  const months =
    (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
  const anchor = new Date(b.getFullYear(), b.getMonth(), Math.min(a.getDate(), daysInMonth(b.getFullYear(), b.getMonth())))
  return b.getTime() < anchor.getTime() ? months - 1 : months
}

/** Whole calendar years between two dates (fractional part dropped). */
export function yearsBetween(a: Date, b: Date): number {
  const years = b.getFullYear() - a.getFullYear()
  const anniversary = new Date(b.getFullYear(), a.getMonth(), Math.min(a.getDate(), daysInMonth(b.getFullYear(), a.getMonth())))
  return b.getTime() < anniversary.getTime() ? years - 1 : years
}

/**
 * Exact age broken into years / months / days.
 *
 * Calendar months are counted the same way `addMonthsTo` counts them: the day
 * of the month is kept and clamped to the last day of a shorter month, so
 * 31 January plus one month is 28 (or 29) February.
 */
export function ageParts(from: Date, to: Date): { years: number; months: number; days: number } {
  const totalMonths = monthsBetween(from, to)
  const anchor = addMonthsTo(from, totalMonths)
  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days: daysBetween(anchor, to),
  }
}

/** A human duration such as `3 days 4 hours 5 minutes 6 seconds`. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms))
  const days = Math.floor(total / MS_PER_DAY)
  const hours = Math.floor((total % MS_PER_DAY) / MS_PER_HOUR)
  const minutes = Math.floor((total % MS_PER_HOUR) / MS_PER_MINUTE)
  const seconds = Math.floor((total % MS_PER_MINUTE) / MS_PER_SECOND)
  const parts: string[] = []
  if (days) parts.push(`${days} day${days === 1 ? '' : 's'}`)
  if (hours) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`)
  if (minutes) parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`)
  if (seconds || parts.length === 0) parts.push(`${seconds} second${seconds === 1 ? '' : 's'}`)
  return parts.join(' ')
}

/**
 * ISO-8601 week number and week-numbering year for a calendar date.
 *
 * The date is given as plain calendar parts so the answer never depends on
 * the browser's time zone.
 */
export function isoWeekOfUtc(
  year: number,
  month: number,
  day: number,
): { year: number; week: number } {
  const target = new Date(Date.UTC(year, month - 1, day))
  // Shift to the Thursday of the current week — the ISO rule anchors on it.
  const dayNumber = (target.getUTCDay() + 6) % 7
  target.setUTCDate(target.getUTCDate() - dayNumber + 3)
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4))
  const firstDayNumber = (firstThursday.getUTCDay() + 6) % 7
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNumber + 3)
  const week = 1 + Math.round((target.getTime() - firstThursday.getTime()) / (7 * MS_PER_DAY))
  return { year: target.getUTCFullYear(), week }
}

/** ISO-8601 week number and week-numbering year of a local date. */
export function isoWeekOf(date: Date): { year: number; week: number } {
  return isoWeekOfUtc(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

/** The Monday that starts the ISO week containing `date`. */
export function startOfIsoWeek(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const dayNumber = (result.getDay() + 6) % 7
  result.setDate(result.getDate() - dayNumber)
  return result
}

/** The Sunday that ends the ISO week containing `date`. */
export function endOfIsoWeek(date: Date): Date {
  const start = startOfIsoWeek(date)
  return addDaysTo(start, 6)
}

/** 1-based day of the year for plain calendar parts. */
export function dayOfYearUtc(year: number, month: number, day: number): number {
  const start = Date.UTC(year, 0, 1)
  const current = Date.UTC(year, month - 1, day)
  return Math.round((current - start) / MS_PER_DAY) + 1
}

/** 1-based day of the year of a local date. */
export function dayOfYear(date: Date): number {
  return dayOfYearUtc(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

/** The calendar quarter a date falls in. */
export function quarterOf(date: Date): { quarter: number; start: Date; end: Date } {
  const quarter = Math.floor(date.getMonth() / 3) + 1
  const start = new Date(date.getFullYear(), (quarter - 1) * 3, 1)
  const end = new Date(date.getFullYear(), quarter * 3, 0)
  return { quarter, start, end }
}

/**
 * The fiscal year a date falls in, given the month the fiscal year starts in
 * (1 = January … 12 = December).
 */
export function fiscalYearOf(
  date: Date,
  startMonth: number,
): { label: string; start: Date; end: Date; startYear: number; endYear: number } {
  const startIndex = startMonth - 1
  const month = date.getMonth()
  const startYear = month >= startIndex ? date.getFullYear() : date.getFullYear() - 1
  const start = new Date(startYear, startIndex, 1)
  const end = new Date(startYear + 1, startIndex, 0)
  const label =
    startMonth === 1
      ? `FY${startYear}`
      : `FY${startYear}/${String(startYear + 1).slice(2)}`
  return { label, start, end, startYear, endYear: startYear + 1 }
}

/** Julian Day Number for the start of the given local calendar day. */
export function julianDayNumber(date: Date): number {
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  let y = year
  let m = month
  if (m <= 2) {
    y -= 1
    m += 12
  }
  const a = Math.floor(y / 100)
  const b = 2 - a + Math.floor(a / 4)
  const jd =
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    b -
    1524.5
  return jd
}

/** The Gregorian date for a Julian Day Number (fractional part ignored). */
export function dateFromJulianDayNumber(jdn: number): Date {
  const z = Math.floor(jdn + 0.5)
  const alpha = Math.floor((z - 1867216.25) / 36524.25)
  const a = z + 1 + alpha - Math.floor(alpha / 4)
  const b = a + 1524
  const c = Math.floor((b - 122.1) / 365.25)
  const d = Math.floor(365.25 * c)
  const e = Math.floor((b - d) / 30.6001)
  const day = b - d - Math.floor(30.6001 * e)
  // `month` is 1-based here: 14 means January of the following year.
  const month = e < 14 ? e - 1 : e - 13
  const year = month > 2 ? c - 4716 : c - 4715
  return new Date(year, month - 1, day)
}

/** `3 minutes ago` / `in 2 hours` style relative time. */
export function relativeTime(date: Date, now: Date = new Date()): string {
  const diff = date.getTime() - now.getTime()
  const abs = Math.abs(diff)
  const suffix = diff < 0 ? 'ago' : 'from now'
  if (abs < MS_PER_MINUTE) return 'just now'
  if (abs < MS_PER_HOUR) return `${Math.floor(abs / MS_PER_MINUTE)} min ${suffix}`
  if (abs < MS_PER_DAY) return `${Math.floor(abs / MS_PER_HOUR)} hr ${suffix}`
  if (abs < MS_PER_DAY * 30) return `${Math.floor(abs / MS_PER_DAY)} day${Math.floor(abs / MS_PER_DAY) === 1 ? '' : 's'} ${suffix}`
  if (abs < MS_PER_DAY * 365) return `${Math.floor(abs / (MS_PER_DAY * 30))} mo ${suffix}`
  return `${Math.floor(abs / (MS_PER_DAY * 365))} yr ${suffix}`
}

/* ------------------------------------------------------------------ */
/* IANA time zone helpers                                              */
/* ------------------------------------------------------------------ */

export interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

const formatterCache = new Map<string, Intl.DateTimeFormat>()

function zoneFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    formatterCache.set(timeZone, formatter)
  }
  return formatter
}

/** The wall-clock components of an instant in a given IANA time zone. */
export function partsInZone(instant: Date, timeZone: string): ZonedParts {
  const parts = zoneFormatter(timeZone).formatToParts(instant)
  const lookup: Record<string, number> = {}
  for (const part of parts) {
    if (part.type !== 'literal') lookup[part.type] = Number(part.value)
  }
  return {
    year: lookup.year ?? 1970,
    month: lookup.month ?? 1,
    day: lookup.day ?? 1,
    hour: lookup.hour ?? 0,
    minute: lookup.minute ?? 0,
    second: lookup.second ?? 0,
  }
}

/**
 * The UTC offset of a time zone at a given instant, in milliseconds.
 * Positive means the zone is ahead of UTC.
 */
export function zoneOffsetMs(instant: Date, timeZone: string): number {
  const p = partsInZone(instant, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return asUtc - instant.getTime()
}

/**
 * Convert a wall-clock time in a time zone into the instant it refers to.
 *
 * The offset depends on the instant (daylight saving), so this iterates until
 * the offset settles — usually after one or two rounds.
 */
export function wallClockToInstant(
  wall: { year: number; month: number; day: number; hour: number; minute: number; second?: number },
  timeZone: string,
): Date {
  const second = wall.second ?? 0
  const target = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, second)
  let guess = target - zoneOffsetMs(new Date(target), timeZone)
  for (let i = 0; i < 6; i += 1) {
    const offset = zoneOffsetMs(new Date(guess), timeZone)
    const next = target - offset
    if (next === guess) break
    guess = next
  }
  return new Date(guess)
}

/** A short `UTC+05:30` label for a zone's current offset. */
export function zoneOffsetLabel(instant: Date, timeZone: string): string {
  const offsetMinutes = Math.round(zoneOffsetMs(instant, timeZone) / MS_PER_MINUTE)
  const sign = offsetMinutes < 0 ? '-' : '+'
  const abs = Math.abs(offsetMinutes)
  return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

/** All IANA time zones supported by the browser. */
export function listTimeZones(): string[] {
  const supported = (
    Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
  ).supportedValuesOf
  if (typeof supported === 'function') {
    try {
      return supported('timeZone')
    } catch {
      /* fall through to the manual list */
    }
  }
  return [
    'UTC',
    'Africa/Cairo',
    'Africa/Johannesburg',
    'Africa/Lagos',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Mexico_City',
    'America/New_York',
    'America/Sao_Paulo',
    'Asia/Dubai',
    'Asia/Hong_Kong',
    'Asia/Jakarta',
    'Asia/Kolkata',
    'Asia/Manila',
    'Asia/Seoul',
    'Asia/Shanghai',
    'Asia/Singapore',
    'Asia/Tokyo',
    'Australia/Melbourne',
    'Australia/Sydney',
    'Europe/Amsterdam',
    'Europe/Berlin',
    'Europe/Istanbul',
    'Europe/Lisbon',
    'Europe/London',
    'Europe/Madrid',
    'Europe/Moscow',
    'Europe/Paris',
    'Europe/Rome',
    'Europe/Warsaw',
    'Pacific/Auckland',
    'Pacific/Honolulu',
  ]
}
