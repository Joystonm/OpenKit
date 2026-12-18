/**
 * A local cron expression engine.
 *
 * Supports the standard five fields (minute, hour, day of month, month, day of
 * week) with `*`, `?`, ranges, lists, steps and the usual month / weekday
 * names. Nothing here touches the network — fire times are computed from the
 * browser's own clock.
 */

export interface CronSpec {
  /** 0–59 */
  minute: number[]
  /** 0–23 */
  hour: number[]
  /** 1–31 */
  dayOfMonth: number[]
  /** 1–12 */
  month: number[]
  /** 0–6 (Sunday = 0) */
  dayOfWeek: number[]
  /** True when the day-of-month field is anything other than `*` / `?`. */
  domRestricted: boolean
  /** True when the day-of-week field is anything other than `*` / `?`. */
  dowRestricted: boolean
  /** The raw fields, in order. */
  fields: string[]
}

export interface CronProblem {
  message: string
  /** Zero-based index of the offending field, when known. */
  fieldIndex?: number
}

export type CronParseResult =
  | { ok: true; spec: CronSpec }
  | { ok: false; problem: CronProblem }

const MONTH_NAMES = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
]

const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

const FIELD_NAMES = ['minute', 'hour', 'day of month', 'month', 'day of week']

const FIELD_RANGES: [number, number][] = [
  [0, 59],
  [0, 23],
  [1, 31],
  [1, 12],
  [0, 6],
]

/** Resolve a numeric token that may be a name (`jan`, `mon`). */
function resolveToken(token: string, fieldIndex: number): number | null {
  const trimmed = token.trim().toLowerCase()
  if (trimmed === '') return null
  if (/^\d+$/.test(trimmed)) return Number.parseInt(trimmed, 10)
  if (fieldIndex === 3) {
    const index = MONTH_NAMES.indexOf(trimmed)
    if (index >= 0) return index + 1
  }
  if (fieldIndex === 4) {
    const index = DAY_NAMES.indexOf(trimmed)
    if (index >= 0) return index
  }
  return null
}

interface FieldResult {
  values: number[]
  restricted: boolean
}

function parseField(raw: string, fieldIndex: number): FieldResult | CronProblem {
  const [min, max] = FIELD_RANGES[fieldIndex]
  const trimmed = raw.trim()
  if (trimmed === '') {
    return { message: `The ${FIELD_NAMES[fieldIndex]} field is empty.` }
  }
  if (trimmed === '*' || trimmed === '?') {
    const values: number[] = []
    for (let value = min; value <= max; value += 1) values.push(value)
    return { values, restricted: false }
  }

  const values = new Set<number>()

  for (const part of trimmed.split(',')) {
    const chunk = part.trim()
    if (chunk === '') {
      return { message: `The ${FIELD_NAMES[fieldIndex]} field has an empty item.` }
    }

    const [rangePart, stepPart, ...extra] = chunk.split('/')
    if (extra.length > 0) {
      return { message: `"${chunk}" is not valid in the ${FIELD_NAMES[fieldIndex]} field.` }
    }

    let step = 1
    if (stepPart !== undefined) {
      if (!/^\d+$/.test(stepPart.trim())) {
        return { message: `"${chunk}" has an invalid step.` }
      }
      step = Number.parseInt(stepPart.trim(), 10)
      if (step < 1) {
        return { message: `"${chunk}" has a step of zero or less.` }
      }
    }

    let start: number
    let end: number

    if (rangePart.trim() === '*') {
      start = min
      end = max
    } else if (rangePart.includes('-')) {
      const pieces = rangePart.split('-')
      if (pieces.length !== 2) {
        return { message: `"${chunk}" is not a valid range.` }
      }
      const from = resolveToken(pieces[0], fieldIndex)
      const to = resolveToken(pieces[1], fieldIndex)
      if (from === null || to === null) {
        return { message: `"${chunk}" contains a value that is not a number.` }
      }
      start = from
      end = to
    } else {
      const only = resolveToken(rangePart, fieldIndex)
      if (only === null) {
        return { message: `"${chunk}" is not a valid value for the ${FIELD_NAMES[fieldIndex]} field.` }
      }
      start = only
      end = stepPart !== undefined ? max : only
    }

    if (start < min || start > max || end < min || end > max) {
      return {
        message: `The ${FIELD_NAMES[fieldIndex]} field allows ${min}–${max}, but "${chunk}" is outside that range.`,
      }
    }
    if (end < start) {
      return {
        message: `In the ${FIELD_NAMES[fieldIndex]} field, "${chunk}" ends before it starts.`,
      }
    }

    for (let value = start; value <= end; value += step) values.add(value)
  }

  // Sunday may be written as 7 as well as 0.
  if (fieldIndex === 4 && values.has(7)) {
    values.delete(7)
    values.add(0)
  }

  const sorted = [...values].sort((a, b) => a - b)
  return { values: sorted, restricted: true }
}

function isProblem(value: FieldResult | CronProblem): value is CronProblem {
  return (value as CronProblem).message !== undefined
}

/** Parse a five-field cron expression. */
export function parseCron(expression: string): CronParseResult {
  const fields = expression.trim().split(/\s+/).filter((field) => field !== '')
  if (fields.length === 0) {
    return { ok: false, problem: { message: 'Enter a cron expression first.' } }
  }
  if (fields.length < 5) {
    return {
      ok: false,
      problem: { message: `A cron expression needs five fields — this one has ${fields.length}.` },
    }
  }
  if (fields.length > 5) {
    return {
      ok: false,
      problem: {
        message: `A cron expression has five fields — this one has ${fields.length}. (Seconds are not supported.)`,
      },
    }
  }

  const parsed: number[][] = []
  let domRestricted = false
  let dowRestricted = false

  for (let index = 0; index < 5; index += 1) {
    const result = parseField(fields[index], index)
    if (isProblem(result)) {
      return { ok: false, problem: { message: result.message, fieldIndex: index } }
    }
    if (index === 2) domRestricted = result.restricted
    if (index === 4) dowRestricted = result.restricted
    parsed.push(result.values)
  }

  return {
    ok: true,
    spec: {
      minute: parsed[0],
      hour: parsed[1],
      dayOfMonth: parsed[2],
      month: parsed[3],
      dayOfWeek: parsed[4],
      domRestricted,
      dowRestricted,
      fields,
    },
  }
}

/** True when the calendar day satisfies the day-of-month / day-of-week rules. */
export function matchesDay(spec: CronSpec, date: Date): boolean {
  if (!spec.month.includes(date.getMonth() + 1)) return false

  const dom = spec.dayOfMonth.includes(date.getDate())
  const dow = spec.dayOfWeek.includes(date.getDay())

  // Standard cron: when both day fields are restricted, either one may match.
  if (spec.domRestricted && spec.dowRestricted) return dom || dow
  if (spec.domRestricted) return dom
  if (spec.dowRestricted) return dow
  return true
}

/**
 * The next `count` fire times after `from`, in local time.
 *
 * Days are walked one at a time and, for a matching day, the allowed hours
 * and minutes are expanded — so the search stays fast even for rare
 * expressions such as `0 0 29 2 *`.
 */
export function nextFireTimes(
  spec: CronSpec,
  count: number,
  from: Date = new Date(),
): Date[] {
  const results: Date[] = []
  if (count <= 0) return results

  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate(), from.getHours(), from.getMinutes())
  start.setMinutes(start.getMinutes() + 1)

  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  const maxDays = 1500

  for (let offset = 0; offset < maxDays && results.length < count; offset += 1) {
    if (matchesDay(spec, day)) {
      for (const hour of spec.hour) {
        for (const minute of spec.minute) {
          const candidate = new Date(
            day.getFullYear(),
            day.getMonth(),
            day.getDate(),
            hour,
            minute,
          )
          if (candidate.getTime() > start.getTime()) {
            results.push(candidate)
            if (results.length >= count) break
          }
        }
        if (results.length >= count) break
      }
    }
    day.setDate(day.getDate() + 1)
  }

  return results
}

const MONTH_LABELS = [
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

const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Compress a sorted list of numbers into `a-b` style ranges. */
function compress(values: number[]): string {
  if (values.length === 0) return ''
  const parts: string[] = []
  let index = 0
  while (index < values.length) {
    const start = values[index]
    let end = start
    while (index + 1 < values.length && values[index + 1] === end + 1) {
      index += 1
      end = values[index]
    }
    parts.push(start === end ? `${start}` : `${start}-${end}`)
    index += 1
  }
  return parts.join(', ')
}

function listOrRange(values: number[]): string {
  if (values.length === 0) return 'never'
  if (values.length === 1) return `${values[0]}`
  return compress(values)
}

/** A plain-English description of one cron field. */
export function describeField(fieldIndex: number, raw: string, spec: CronSpec): string {
  const trimmed = raw.trim()
  if (trimmed === '*' || trimmed === '?') {
    switch (fieldIndex) {
      case 0:
        return 'Every minute'
      case 1:
        return 'Every hour'
      case 2:
        return 'Every day of the month'
      case 3:
        return 'Every month'
      default:
        return 'Every day of the week'
    }
  }

  const stepMatch = trimmed.match(/^(.+)\/(\d+)$/)
  const step = stepMatch ? Number.parseInt(stepMatch[2], 10) : 1
  const isStepped = stepMatch !== null

  const getValues = (): number[] => {
    switch (fieldIndex) {
      case 0:
        return spec.minute
      case 1:
        return spec.hour
      case 2:
        return spec.dayOfMonth
      case 3:
        return spec.month
      default:
        return spec.dayOfWeek
    }
  }

  const matched = getValues()

  switch (fieldIndex) {
    case 0: {
      if (isStepped) return `Every ${step} minutes (${listOrRange(matched)})`
      if (matched.length === 1) return `At ${matched[0]} minutes past every hour`
      return `At minutes ${listOrRange(matched)} past every hour`
    }
    case 1: {
      if (isStepped) return `Every ${step} hours (${listOrRange(matched)})`
      if (matched.length === 1) {
        const hour = matched[0]
        return `At ${String(hour).padStart(2, '0')}:00`
      }
      return `During hours ${listOrRange(matched)} (${matched.map((h) => String(h).padStart(2, '0')).join(', ')})`
    }
    case 2: {
      if (isStepped) return `Every ${step} days of the month (${listOrRange(matched)})`
      return `On day ${listOrRange(matched)} of the month`
    }
    case 3: {
      if (isStepped) return `Every ${step} months (${listOrRange(matched)})`
      return `In ${matched.map((m) => MONTH_LABELS[m - 1] ?? String(m)).join(', ')}`
    }
    default: {
      if (isStepped) return `Every ${step} days of the week (${listOrRange(matched)})`
      return `On ${matched.map((d) => DAY_LABELS[d] ?? String(d)).join(', ')}`
    }
  }
}

/** Format a date the way the fire-time lists show it. */
export function formatFireTime(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}
