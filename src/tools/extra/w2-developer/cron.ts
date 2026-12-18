/**
 * A small, local cron engine.
 *
 * Supports the standard five fields (minute, hour, day of month, month, day of
 * week) with `*`, `?`, ranges, lists, steps and the usual month / weekday
 * names. Fire times are computed from the browser's own clock — no server is
 * involved anywhere.
 */

export interface CronFields {
  minute: string
  hour: string
  dayOfMonth: string
  month: string
  dayOfWeek: string
}

export interface CronFieldExplanation {
  /** The field name in plain English. */
  field: string
  /** The raw field text. */
  value: string
  /** What the field means. */
  meaning: string
}

export interface ParsedCronField {
  values: Set<number>
  /** True when the field is anything other than `*` or `?`. */
  restricted: boolean
}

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

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

const MONTH_SHORT = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const WEEKDAY_SHORT = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

/** Join a list of words the way English does: "a, b and c". */
export function joinWords(items: string[]): string {
  if (items.length === 0) return ''
  if (items.length === 1) return items[0]
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

function resolveToken(token: string, min: number, max: number, names?: string[]): number {
  const cleaned = token.trim().toLowerCase()
  if (names) {
    const index = names.indexOf(cleaned)
    if (index >= 0) return index + min
  }
  if (!/^\d+$/.test(cleaned)) {
    throw new Error(`"${token}" is not a valid number`)
  }
  const value = Number(cleaned)
  if (value < min || value > max) {
    throw new Error(`${value} is outside the allowed range ${min}–${max}`)
  }
  return value
}

/** Parse one cron field into the set of values it matches. */
export function parseCronField(
  field: string,
  min: number,
  max: number,
  names?: string[],
): ParsedCronField {
  const raw = field.trim()
  const values = new Set<number>()

  if (raw === '' || raw === '*' || raw === '?') {
    for (let value = min; value <= max; value += 1) values.add(value)
    return { values, restricted: false }
  }

  for (const part of raw.split(',')) {
    const trimmed = part.trim()
    if (trimmed === '') throw new Error('empty list item')

    const slash = trimmed.indexOf('/')
    const rangePart = slash === -1 ? trimmed : trimmed.slice(0, slash)
    const stepPart = slash === -1 ? undefined : trimmed.slice(slash + 1)

    let step = 1
    if (stepPart !== undefined) {
      if (!/^\d+$/.test(stepPart.trim()) || Number(stepPart) < 1) {
        throw new Error(`"${stepPart}" is not a valid step`)
      }
      step = Number(stepPart)
    }

    let start: number
    let end: number

    if (rangePart === '*' || rangePart === '?') {
      start = min
      end = max
    } else if (rangePart.includes('-')) {
      const [from, to] = rangePart.split('-')
      start = resolveToken(from, min, max, names)
      end = resolveToken(to, min, max, names)
      if (end < start) throw new Error(`range ${rangePart} ends before it starts`)
    } else {
      start = resolveToken(rangePart, min, max, names)
      end = slash === -1 ? start : max
    }

    for (let value = start; value <= end; value += step) values.add(value)
  }

  return { values, restricted: true }
}

/**
 * Turn one month / weekday token into a readable name.
 *
 * Accepts numbers (`1`, `5`), short names (`jan`, `mon`) and returns null
 * when the token cannot be understood.
 */
function resolveNameToken(
  token: string,
  names: string[],
  shortNames: string[],
  offset: number,
): string | null {
  const cleaned = token.trim().toLowerCase()
  if (cleaned === '') return null

  if (/^\d+$/.test(cleaned)) {
    const value = Number(cleaned) - offset
    if (value < 0 || value >= names.length) return null
    return names[value]
  }

  const index = shortNames.findIndex((name) => name === cleaned)
  if (index >= 0) return names[index]

  return null
}

/** Describe the month or weekday field in plain English. */
function describeNamedField(raw: string, kind: 'month' | 'dayOfWeek'): string {
  const names = kind === 'month' ? MONTH_NAMES : WEEKDAY_NAMES
  const shortNames = kind === 'month' ? MONTH_SHORT : WEEKDAY_SHORT
  const offset = kind === 'month' ? 1 : 0
  const unit = kind === 'month' ? 'month' : 'day of the week'

  const described: string[] = []

  for (const rawPart of raw.split(',')) {
    const part = rawPart.trim()
    if (part === '') continue

    const stepped = part.match(/^(.+)\/(\d+)$/)
    if (stepped) {
      const base = stepped[1].trim()
      const step = Number(stepped[2])
      if (base === '*' || base === '?') {
        described.push(`every ${step} ${unit}s`)
      } else {
        const from = resolveNameToken(base, names, shortNames, offset)
        described.push(
          from
            ? `every ${step} ${unit}s starting from ${from}`
            : `every ${step} ${unit}s starting from ${base}`,
        )
      }
      continue
    }

    if (part.includes('-')) {
      const [from, to] = part.split('-')
      const fromName = resolveNameToken(from, names, shortNames, offset)
      const toName = resolveNameToken(to, names, shortNames, offset)
      described.push(fromName && toName ? `${fromName} to ${toName}` : part)
      continue
    }

    const name = resolveNameToken(part, names, shortNames, offset)
    described.push(name ?? part)
  }

  if (described.length === 0) return `Runs on every ${unit}.`
  return `Runs on ${joinWords(described)}.`
}

function fieldMeaning(raw: string, kind: 'minute' | 'hour' | 'dayOfMonth' | 'month' | 'dayOfWeek'): string {
  const trimmed = raw.trim()

  if (trimmed === '*' || trimmed === '?') {
    switch (kind) {
      case 'minute':
        return 'Every minute.'
      case 'hour':
        return 'Every hour.'
      case 'dayOfMonth':
        return 'Every day of the month.'
      case 'month':
        return 'Every month of the year.'
      default:
        return 'Every day of the week.'
    }
  }

  if (kind === 'month' || kind === 'dayOfWeek') {
    return describeNamedField(trimmed, kind)
  }

  const step = trimmed.match(/\/(\d+)$/)
  if (step) {
    const interval = Number(step[1])
    const base = trimmed.slice(0, trimmed.indexOf('/'))
    if (base === '*' || base === '?') {
      return kind === 'minute'
        ? `Every ${interval} minutes (0, ${interval}, ${interval * 2}, …).`
        : `Every ${interval} hours.`
    }
    return `Starting from ${base}, every ${interval} ${kind === 'minute' ? 'minutes' : 'hours'}.`
  }

  if (trimmed.includes('-')) {
    const [from, to] = trimmed.split('-')
    return kind === 'minute'
      ? `Minutes ${from} through ${to} of every hour.`
      : `Hours ${from} through ${to} of every day.`
  }

  if (kind === 'minute') return `At minute ${trimmed} past every hour.`
  if (kind === 'hour') return `At ${trimmed}:00 on the matching days.`
  return `Day ${trimmed} of the month.`
}

/** Explain every field of a five-field cron expression in plain English. */
export function explainCron(expression: string): CronFieldExplanation[] {
  const fields = expression.trim().split(/\s+/).filter(Boolean)
  const names = ['Minute', 'Hour', 'Day of month', 'Month', 'Day of week']
  const kinds: ('minute' | 'hour' | 'dayOfMonth' | 'month' | 'dayOfWeek')[] = [
    'minute',
    'hour',
    'dayOfMonth',
    'month',
    'dayOfWeek',
  ]

  return fields.slice(0, 5).map((value, index) => ({
    field: names[index],
    value,
    meaning: fieldMeaning(value, kinds[index]),
  }))
}

/** Build a five-field cron expression from its parts. */
export function buildCronExpression(fields: CronFields): string {
  return [
    fields.minute.trim(),
    fields.hour.trim(),
    fields.dayOfMonth.trim(),
    fields.month.trim(),
    fields.dayOfWeek.trim(),
  ].join(' ')
}

function sortedValues(field: ParsedCronField): number[] {
  return [...field.values].sort((a, b) => a - b)
}

/**
 * Compute the next `count` fire times of a cron expression, starting after
 * `from`.
 */
export function nextRunTimes(expression: string, from: Date, count: number): Date[] {
  const fields = expression.trim().split(/\s+/).filter(Boolean)
  if (fields.length !== 5) {
    throw new Error('A cron expression needs exactly five fields.')
  }

  const minute = parseCronField(fields[0], 0, 59)
  const hour = parseCronField(fields[1], 0, 23)
  const dayOfMonth = parseCronField(fields[2], 1, 31)
  const month = parseCronField(fields[3], 1, 12, MONTH_SHORT)
  const dayOfWeek = parseCronField(fields[4], 0, 6, WEEKDAY_SHORT)

  const hours = sortedValues(hour)
  const minutes = sortedValues(minute)
  const results: Date[] = []
  const start = from.getTime()

  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate())

  for (let offset = 0; offset < 366 * 5 && results.length < count; offset += 1) {
    const day = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + offset)
    if (!month.values.has(day.getMonth() + 1)) continue

    const domMatch = dayOfMonth.values.has(day.getDate())
    const dowMatch = dayOfWeek.values.has(day.getDay())

    let dayMatches: boolean
    if (!dayOfMonth.restricted && !dayOfWeek.restricted) dayMatches = true
    else if (!dayOfMonth.restricted) dayMatches = dowMatch
    else if (!dayOfWeek.restricted) dayMatches = domMatch
    else dayMatches = domMatch || dowMatch

    if (!dayMatches) continue

    for (const h of hours) {
      for (const m of minutes) {
        const candidate = new Date(
          day.getFullYear(),
          day.getMonth(),
          day.getDate(),
          h,
          m,
          0,
          0,
        )
        if (candidate.getTime() > start) {
          results.push(candidate)
          if (results.length >= count) return results
        }
      }
    }
  }

  return results
}

/** A human readable timestamp such as `Mon 08 Dec 2026, 09:30`. */
export function formatRunTime(date: Date): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${days[date.getDay()]} ${pad(date.getDate())} ${MONTH_NAMES[date.getMonth()].slice(0, 3)} ${date.getFullYear()}, ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

/** A plain-English summary of how often a schedule fires. */
export function describeFrequency(expression: string): string {
  const fields = expression.trim().split(/\s+/).filter(Boolean)
  if (fields.length !== 5) return 'Not a five-field cron expression.'
  const minute = parseCronField(fields[0], 0, 59)
  const hour = parseCronField(fields[1], 0, 23)

  const minuteCount = minute.values.size
  const hourCount = hour.values.size

  if (minuteCount === 1 && hourCount === 24) return 'Once every minute.'
  if (minuteCount === 60 && hourCount === 24) return 'Once a minute, every day.'
  if (minuteCount > 1 && hourCount === 24) {
    const step = fields[0].includes('/') ? Number(fields[0].split('/')[1]) : 1
    return `Every ${step} minute${step === 1 ? '' : 's'}.`
  }
  if (minuteCount === 1 && hourCount === 1) return 'Once a day, at the same time.'
  if (minuteCount === 1) return 'Once an hour, on the matching hours.'
  return 'On the matching minutes and hours.'
}
