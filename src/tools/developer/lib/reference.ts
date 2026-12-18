/**
 * Reference calculators: number bases, cron expressions, IPv4 subnets and
 * Unix file permissions.
 */

/* -------------------------------------------------------- number bases --- */

export const BASE_DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'

export interface BaseConversion {
  base: number
  value: string
}

/**
 * Convert a number between the supported bases. Uses BigInt so that large
 * integers keep their precision.
 */
export function convertBases(input: string, fromBase: number): {
  results: BaseConversion[]
  error?: string
} {
  const cleaned = input.trim().replace(/^[-+]/, '')
  if (cleaned === '') {
    return { results: bases(fromBase).map((base) => ({ base, value: '' })) }
  }

  if (!/^[0-9a-zA-Z]+$/.test(cleaned)) {
    return {
      results: [],
      error: 'Enter a valid number: only digits and letters are allowed.',
    }
  }

  const negative = input.trim().startsWith('-')
  const digits = cleaned.toLowerCase()

  let value: bigint
  try {
    value = parseWithBase(digits, fromBase)
  } catch {
    return {
      results: [],
      error: `"${input}" is not a valid base-${fromBase} number.`,
    }
  }

  const signed = negative ? -value : value

  return {
    results: bases(fromBase).map((base) => ({ base, value: formatWithBase(signed, base) })),
  }
}

/** Parse a digit string in an arbitrary base (2–36) into a BigInt. */
function parseWithBase(digits: string, base: number): bigint {
  let value = 0n
  const bigBase = BigInt(base)
  for (const ch of digits) {
    const digit = BASE_DIGITS.indexOf(ch)
    if (digit === -1 || digit >= base) {
      throw new Error('Invalid digit')
    }
    value = value * bigBase + BigInt(digit)
  }
  return value
}

/** Format a BigInt in an arbitrary base (2–36). */
export function formatWithBase(value: bigint, base: number): string {
  if (value === 0n) return '0'
  const negative = value < 0n
  let remaining = negative ? -value : value
  const bigBase = BigInt(base)
  let out = ''
  while (remaining > 0n) {
    out = BASE_DIGITS[Number(remaining % bigBase)] + out
    remaining /= bigBase
  }
  return negative ? `-${out}` : out
}

/** The bases the converter supports. */
export function bases(_from: number): number[] {
  return [2, 8, 10, 16, 32, 36]
}

/* --------------------------------------------------------------- cron --- */

const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

interface CronField {
  values: Set<number>
  /** True when the field was a plain `*`, i.e. it covers every value. */
  wildcard: boolean
  /** The step used by the field, or 1 when the field had none. */
  step: number
}

export class CronError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CronError'
  }
}

export interface CronSchedule {
  minute: CronField
  hour: CronField
  dayOfMonth: CronField
  month: CronField
  dayOfWeek: CronField
  /** The five fields, in order. */
  fields: string[]
}

/** Parse a five-field cron expression. */
export function parseCron(expression: string): CronSchedule {
  const fields = expression.trim().split(/\s+/).filter(Boolean)
  if (fields.length !== 5) {
    throw new CronError(
      `A cron expression needs exactly 5 fields (minute hour day-of-month month day-of-week). This one has ${fields.length}.`,
    )
  }

  const minute = parseField(fields[0], 0, 59, null, 'minute')
  const hour = parseField(fields[1], 0, 23, null, 'hour')
  const dayOfMonth = parseField(fields[2], 1, 31, null, 'day of month')
  const month = parseField(fields[3], 1, 12, MONTH_NAMES, 'month')
  const dayOfWeek = parseField(fields[4], 0, 7, DAY_NAMES, 'day of week')

  return { minute, hour, dayOfMonth, month, dayOfWeek, fields }
}

function parseField(
  raw: string,
  min: number,
  max: number,
  names: string[] | null,
  label: string,
): CronField {
  const values = new Set<number>()
  let wildcard = false
  let fieldStep = 1

  for (const part of raw.split(',')) {
    const token = part.trim()
    if (token === '') {
      throw new CronError(`The ${label} field contains an empty entry.`)
    }

    let rangePart = token
    let step = 1
    const stepIndex = token.indexOf('/')
    if (stepIndex !== -1) {
      rangePart = token.slice(0, stepIndex)
      const stepText = token.slice(stepIndex + 1)
      if (!/^\d+$/.test(stepText)) {
        throw new CronError(`"${token}" is not a valid ${label} value: the step must be a number.`)
      }
      step = Number(stepText)
      if (step < 1) {
        throw new CronError(`"${token}" is not a valid ${label} value: the step must be 1 or more.`)
      }
      if (fieldStep === 1 || step < fieldStep) fieldStep = step
    }

    let start: number
    let end: number

    if (rangePart === '*' || rangePart === '?') {
      start = min
      end = max
      // A plain `*` means "every value"; `*/n` is a step and is not the same
      // thing, so it is tracked through `step` instead.
      if (stepIndex === -1) wildcard = true
    } else if (rangePart.includes('-')) {
      const bounds = rangePart.split('-')
      if (bounds.length !== 2) {
        throw new CronError(`"${token}" is not a valid ${label} range.`)
      }
      start = toNumber(bounds[0], names, label)
      end = toNumber(bounds[1], names, label)
    } else {
      start = toNumber(rangePart, names, label)
      end = stepIndex !== -1 ? max : start
    }

    if (start < min || end > max || start > end) {
      throw new CronError(
        `"${token}" is out of range for the ${label} field (allowed values: ${min}-${max}).`,
      )
    }

    for (let value = start; value <= end; value += step) {
      values.add(value)
    }
  }

  if (values.size === 0) {
    throw new CronError(`The ${label} field does not match any value.`)
  }

  return { values, wildcard, step: fieldStep }
}

function toNumber(text: string, names: string[] | null, label: string): number {
  const trimmed = text.trim()
  if (names) {
    const index = names.indexOf(trimmed.toLowerCase())
    if (index !== -1) {
      return label === 'month' ? index + 1 : index
    }
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new CronError(`"${trimmed}" is not a valid ${label} value.`)
  }
  return Number(trimmed)
}

/** Full day names, indexed the way cron numbers them (0 = Sunday). */
const DAY_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]

/** Full month names, indexed from January. */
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

/** Describe one cron field in plain English. */
function describeField(field: CronField, min: number, max: number, label: string): string {
  const values = [...field.values].sort((a, b) => a - b)

  if (field.step > 1) {
    return `every ${field.step} ${label}s`
  }
  if (field.wildcard && values.length === max - min + 1) {
    return `every ${label}`
  }
  if (values.length === 1) {
    return `${label} ${values[0]}`
  }
  if (values.length === max - min + 1) {
    return `every ${label}`
  }
  return `${label}s ${values.join(', ')}`
}

/** Describe the day-of-week field using weekday names. */
function describeDayOfWeek(field: CronField): string {
  const values = [...field.values].sort((a, b) => a - b)
  // 0 and 7 both mean Sunday, so treat them as the same day.
  const unique = [...new Set(values.map((value) => (value === 7 ? 0 : value)))]

  if (field.wildcard && unique.length === 7) return 'every day'
  if (unique.length === 1) return `every ${DAY_LABELS[unique[0]]}`
  if (unique.length === 7) return 'every day'

  const isRange = unique.every((value, index) => index === 0 || value === unique[index - 1] + 1)
  if (isRange) return `${DAY_LABELS[unique[0]]} to ${DAY_LABELS[unique[unique.length - 1]]}`

  return unique.map((value) => DAY_LABELS[value]).join(', ')
}

/** Describe the day-of-month field. */
function describeDayOfMonth(field: CronField): string {
  const values = [...field.values].sort((a, b) => a - b)
  if (values.length === 31) return 'every day'
  if (values.length === 1) return `day ${values[0]}`
  return `days ${values.join(', ')}`
}

/** Describe the month field using month names. */
function describeMonth(field: CronField): string {
  const values = [...field.values].sort((a, b) => a - b)
  if (values.length === 12) return 'every month'
  if (values.length === 1) return MONTH_LABELS[values[0] - 1]
  return values.map((value) => MONTH_LABELS[value - 1]).join(', ')
}

/** A plain-English explanation of a cron expression. */
export function explainCron(schedule: CronSchedule): string {
  const parts: string[] = []
  const minute = [...schedule.minute.values].sort((a, b) => a - b)
  const hour = [...schedule.hour.values].sort((a, b) => a - b)

  const runsEveryMinute = minute.length === 60
  // "Every hour at minute N" only makes sense when a single minute is picked.
  const runsEveryHour = hour.length === 24 && minute.length === 1

  if (runsEveryMinute && schedule.dayOfMonth.wildcard && schedule.month.wildcard && schedule.dayOfWeek.wildcard) {
    parts.push('Runs every minute, every hour, every day.')
  } else if (runsEveryHour && schedule.dayOfMonth.wildcard && schedule.month.wildcard && schedule.dayOfWeek.wildcard) {
    parts.push(`Runs every hour at minute ${minute[0]}.`)
  } else {
    parts.push(`Runs at ${describeField(schedule.minute, 0, 59, 'minute')}.`)
    parts.push(`Runs at ${describeField(schedule.hour, 0, 23, 'hour')}.`)
    parts.push(`Runs on ${describeDayOfMonth(schedule.dayOfMonth)}.`)
    parts.push(`Runs in ${describeMonth(schedule.month)}.`)
    parts.push(`Runs on ${describeDayOfWeek(schedule.dayOfWeek)}.`)
  }

  return parts.join(' ')
}

/** The next `count` run times for a schedule, starting after `from`. */
export function nextRuns(schedule: CronSchedule, from: Date, count = 5): Date[] {
  const results: Date[] = []
  const cursor = new Date(from.getTime())
  cursor.setSeconds(0, 0)
  cursor.setMinutes(cursor.getMinutes() + 1)

  // Day-of-week 7 and 0 both mean Sunday.
  const dayOfWeek = new Set(schedule.dayOfWeek.values)
  if (dayOfWeek.has(7)) dayOfWeek.add(0)

  // A limit so that an impossible schedule cannot loop forever.
  const limit = 5 * 366 * 24 * 60
  let steps = 0

  while (results.length < count && steps < limit) {
    steps++
    const month = cursor.getMonth() + 1
    const dayOfMonth = cursor.getDate()
    const weekday = cursor.getDay()

    if (!schedule.month.values.has(month)) {
      // Jump to the first minute of the next month.
      cursor.setMonth(cursor.getMonth() + 1, 1)
      cursor.setHours(0, 0, 0, 0)
      continue
    }

    const dayMatches =
      schedule.dayOfMonth.wildcard && schedule.dayOfWeek.wildcard
        ? true
        : schedule.dayOfMonth.wildcard
          ? dayOfWeek.has(weekday)
          : schedule.dayOfWeek.wildcard
            ? schedule.dayOfMonth.values.has(dayOfMonth)
            : schedule.dayOfMonth.values.has(dayOfMonth) || dayOfWeek.has(weekday)

    if (!dayMatches) {
      cursor.setDate(cursor.getDate() + 1)
      cursor.setHours(0, 0, 0, 0)
      continue
    }

    if (!schedule.hour.values.has(cursor.getHours())) {
      cursor.setHours(cursor.getHours() + 1, 0, 0, 0)
      continue
    }

    if (!schedule.minute.values.has(cursor.getMinutes())) {
      cursor.setMinutes(cursor.getMinutes() + 1, 0, 0)
      continue
    }

    results.push(new Date(cursor.getTime()))
    cursor.setMinutes(cursor.getMinutes() + 1, 0, 0)
  }

  return results
}

/* ------------------------------------------------------------- subnet --- */

export interface SubnetInfo {
  address: string
  cidr: number
  netmask: string
  wildcard: string
  network: string
  broadcast: string
  firstHost: string
  lastHost: string
  totalAddresses: number
  usableHosts: number
  binaryAddress: string
  binaryNetmask: string
  binaryNetwork: string
  binaryBroadcast: string
  isPrivate: boolean
}

function ipToInt(ip: string): number {
  const parts = ip.split('.')
  if (parts.length !== 4) throw new Error('An IPv4 address needs four octets.')
  let value = 0
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      throw new Error(`"${part}" is not a valid octet.`)
    }
    const octet = Number(part)
    if (octet > 255) {
      throw new Error(`"${part}" is not a valid octet (the maximum is 255).`)
    }
    value = value * 256 + octet
  }
  return value
}

function intToIp(value: number): string {
  return [
    Math.floor(value / 16777216) % 256,
    Math.floor(value / 65536) % 256,
    Math.floor(value / 256) % 256,
    value % 256,
  ].join('.')
}

function intToBinary(value: number): string {
  return value.toString(2).padStart(32, '0')
}

/** Validate an IPv4 address and return its numeric form. */
export function parseIpv4(input: string): number {
  return ipToInt(input.trim())
}

/** Calculate the details of an IPv4 subnet. */
export function calculateSubnet(input: string): SubnetInfo {
  const trimmed = input.trim()
  const slashIndex = trimmed.indexOf('/')

  let addressPart = trimmed
  let cidr = 32

  if (slashIndex !== -1) {
    addressPart = trimmed.slice(0, slashIndex)
    const cidrText = trimmed.slice(slashIndex + 1)
    if (!/^\d{1,2}$/.test(cidrText)) {
      throw new Error('The prefix length must be a number between 0 and 32.')
    }
    cidr = Number(cidrText)
    if (cidr < 0 || cidr > 32) {
      throw new Error('The prefix length must be between 0 and 32.')
    }
  }

  const addressValue = ipToInt(addressPart)
  const maskValue = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0
  const networkValue = (addressValue & maskValue) >>> 0
  const broadcastValue = (networkValue | (~maskValue >>> 0)) >>> 0
  const totalAddresses = 2 ** (32 - cidr)
  const usableHosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : Math.max(0, totalAddresses - 2)

  const firstHostValue = cidr >= 31 ? networkValue : networkValue + 1
  const lastHostValue = cidr >= 31 ? broadcastValue : broadcastValue - 1

  return {
    address: intToIp(addressValue),
    cidr,
    netmask: intToIp(maskValue),
    wildcard: intToIp(~maskValue >>> 0),
    network: intToIp(networkValue),
    broadcast: intToIp(broadcastValue),
    firstHost: intToIp(firstHostValue),
    lastHost: intToIp(lastHostValue),
    totalAddresses,
    usableHosts,
    binaryAddress: intToBinary(addressValue),
    binaryNetmask: intToBinary(maskValue),
    binaryNetwork: intToBinary(networkValue),
    binaryBroadcast: intToBinary(broadcastValue),
    isPrivate: isPrivateNetwork(addressValue, maskValue),
  }
}

function isPrivateNetwork(addressValue: number, maskValue: number): boolean {
  const privateRanges = [
    [ipToInt('10.0.0.0'), 8],
    [ipToInt('172.16.0.0'), 12],
    [ipToInt('192.168.0.0'), 16],
  ]
  for (const [base, bits] of privateRanges) {
    const mask = (0xffffffff << (32 - bits)) >>> 0
    if ((addressValue & mask) >>> 0 === base) return true
  }
  void maskValue
  return false
}

/* -------------------------------------------------------------- chmod --- */

/** A permission triplet for one of the user, group or other classes. */
export interface PermissionTriple {
  read: boolean
  write: boolean
  execute: boolean
  /** setuid, setgid or sticky bit. */
  special: boolean
}

export interface ChmodInfo {
  /** The numeric mode, e.g. `755`. */
  numeric: string
  /** The symbolic mode, e.g. `rwxr-xr-x`. */
  symbolic: string
  user: PermissionTriple
  group: PermissionTriple
  other: PermissionTriple
  /** The individual permission letters, e.g. `rwx`. */
  userLetters: string
  groupLetters: string
  otherLetters: string
  description: string
}

/** Common permission presets offered by the tool. */
export const CHMOD_PRESETS = [
  '644', '600', '755', '750', '700', '664', '666', '775', '777', '444', '555', '400',
]

function tripleFromBits(bits: number, specialBit: number): PermissionTriple {
  return {
    read: (bits & 4) !== 0,
    write: (bits & 2) !== 0,
    execute: (bits & 1) !== 0,
    special: (specialBit & 0o7000) !== 0,
  }
}

function letters(triple: PermissionTriple): string {
  return `${triple.read ? 'r' : '-'}${triple.write ? 'w' : '-'}${triple.execute ? 'x' : '-'}`
}

function describe(triple: PermissionTriple, label: string): string {
  const parts: string[] = []
  parts.push(triple.read ? `${label} can read` : `${label} cannot read`)
  parts.push(triple.write ? `${label} can write` : `${label} cannot write`)
  parts.push(triple.execute ? `${label} can execute` : `${label} cannot execute`)
  if (triple.special) parts.push(`${label} has the special bit set`)
  return parts.join(', ')
}

/** Convert an octal mode into its symbolic breakdown. */
export function chmodFromNumeric(input: string): ChmodInfo {
  const cleaned = input.trim().replace(/^0o/i, '')
  if (!/^[0-7]{1,4}$/.test(cleaned)) {
    throw new Error('Enter an octal mode such as 755 (digits 0-7 only).')
  }

  // A four digit mode carries the special bit in its leading digit.
  const hasSpecialDigit = cleaned.length === 4
  const specialDigit = hasSpecialDigit ? Number(cleaned[0]) : 0
  const permissions = (hasSpecialDigit ? cleaned.slice(1) : cleaned).padStart(3, '0')
  const userBits = Number(permissions[0])
  const groupBits = Number(permissions[1])
  const otherBits = Number(permissions[2])

  const user = tripleFromBits(userBits, specialDigit & 4 ? 0o4000 : 0)
  const group = tripleFromBits(groupBits, specialDigit & 2 ? 0o2000 : 0)
  const other = tripleFromBits(otherBits, specialDigit & 1 ? 0o1000 : 0)

  const userLetters = letters(user)
  const groupLetters = letters(group)
  const otherLetters = letters(other)

  let symbolic = `${userLetters}${groupLetters}${otherLetters}`
  if (specialDigit !== 0) {
    // The special marker replaces the execute letter of the relevant class.
    const chars = symbolic.split('')
    if (specialDigit & 4) chars[2] = user.execute ? 's' : 'S'
    if (specialDigit & 2) chars[5] = group.execute ? 's' : 'S'
    if (specialDigit & 1) chars[8] = other.execute ? 't' : 'T'
    symbolic = chars.join('')
  }

  return {
    numeric: cleaned,
    symbolic,
    user,
    group,
    other,
    userLetters,
    groupLetters,
    otherLetters,
    description: [
      describe(user, 'The owner'),
      describe(group, 'The group'),
      describe(other, 'Others'),
    ].join('. '),
  }
}

/** Convert a symbolic mode such as `rwxr-xr-x` into its numeric form. */
export function chmodFromSymbolic(input: string): ChmodInfo {
  const cleaned = input.trim()
  if (!/^[rwxstST-]{9}$/.test(cleaned)) {
    throw new Error('Enter a symbolic mode such as rwxr-xr-x (nine characters).')
  }

  const parse = (chunk: string, special: boolean): PermissionTriple => {
    const executeChar = chunk[2]
    // A lowercase s or t means the execute bit is set as well.
    const execute = executeChar === 'x' || executeChar === 's' || executeChar === 't'
    return {
      read: chunk[0] === 'r',
      write: chunk[1] === 'w',
      execute,
      special: special && /[sSt]/.test(executeChar),
    }
  }

  const user = parse(cleaned.slice(0, 3), true)
  const group = parse(cleaned.slice(3, 6), true)
  const other = parse(cleaned.slice(6, 9), true)

  const bits = (triple: PermissionTriple) =>
    (triple.read ? 4 : 0) | (triple.write ? 2 : 0) | (triple.execute ? 1 : 0)

  let numeric = `${bits(user)}${bits(group)}${bits(other)}`
  const special =
    (user.special ? 4 : 0) | (group.special ? 2 : 0) | (other.special ? 1 : 0)
  if (special !== 0) numeric = `${special}${numeric}`

  const userLetters = letters(user)
  const groupLetters = letters(group)
  const otherLetters = letters(other)

  let symbolic = `${userLetters}${groupLetters}${otherLetters}`
  if (special !== 0) {
    const chars = symbolic.split('')
    if (special & 4) chars[2] = user.execute ? 's' : 'S'
    if (special & 2) chars[5] = group.execute ? 's' : 'S'
    if (special & 1) chars[8] = other.execute ? 't' : 'T'
    symbolic = chars.join('')
  }

  return {
    numeric,
    symbolic,
    user,
    group,
    other,
    userLetters,
    groupLetters,
    otherLetters,
    description: [
      describe(user, 'The owner'),
      describe(group, 'The group'),
      describe(other, 'Others'),
    ].join('. '),
  }
}
