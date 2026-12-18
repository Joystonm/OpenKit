import { defineTools } from '../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Date and time tools.
 *
 * All of them work on the browser's own clock and calendar — no date is ever
 * sent anywhere. Day arithmetic is done on calendar components so daylight
 * saving never shifts a count by one.
 */
export const dateTimeTools: ToolMeta[] = defineTools([
  {
    id: 'timestamp-converter',
    name: 'Timestamp Converter',
    slug: 'timestamp-converter',
    description:
      'Convert a Unix timestamp into a readable date and time, or turn any date into a timestamp.',
    categoryId: 'datetime',
    icon: 'Binary',
    keywords: ['epoch', 'unix time', 'milliseconds', 'seconds', 'iso'],
    tags: ['datetime', 'timestamp', 'unix'],
    aliases: [
      'convert 1700000000 to a date',
      'what date is this timestamp',
      'turn a unix timestamp into human readable time',
    ],
    featured: true,
    popular: true,
    load: () => import('./timestamp-converter'),
  },
  {
    id: 'date-formatter',
    name: 'Date Formatter',
    slug: 'date-formatter',
    description:
      'Format a date with pattern tokens like YYYY-MM-DD, RFC 2822, RFC 3339 and HTTP date headers.',
    categoryId: 'datetime',
    icon: 'TextCursorInput',
    keywords: ['format', 'pattern', 'rfc 2822', 'rfc 3339', 'strftime'],
    tags: ['datetime', 'formatting', 'patterns'],
    aliases: [
      'format a date as yyyy-mm-dd',
      'turn a date into an rfc 3339 string',
      'custom date format',
    ],
    featured: true,
    popular: true,
    load: () => import('./date-formatter'),
  },
  {
    id: 'unix-time-converter',
    name: 'Unix Time Converter',
    slug: 'unix-time-converter',
    description:
      'Convert Unix epoch seconds or milliseconds into dates, and dates back into epoch timestamps.',
    categoryId: 'datetime',
    icon: 'Terminal',
    keywords: ['epoch', 'unix time', 'posix', 'seconds since 1970', 'negative'],
    tags: ['datetime', 'unix', 'timestamp'],
    aliases: [
      'convert unix time to a date',
      'turn a date into epoch seconds',
      'what is the unix timestamp now',
    ],
    popular: true,
    load: () => import('./unix-time-converter'),
  },
  {
    id: 'iso-8601-converter',
    name: 'ISO 8601 Converter',
    slug: 'iso-8601-converter',
    description:
      'Convert a date into ISO 8601 calendar, ordinal, week and basic formats, and parse an ISO string.',
    categoryId: 'datetime',
    icon: 'Code2',
    keywords: ['rfc3339', 'calendar date', 'ordinal date', 'week date', 'basic format'],
    tags: ['datetime', 'iso', 'standards'],
    aliases: [
      'convert a date to iso 8601',
      'parse an iso 8601 timestamp',
      'iso week date format',
    ],
    load: () => import('./iso-8601-converter'),
  },
  {
    id: 'duration-calculator',
    name: 'Duration Calculator',
    slug: 'duration-calculator',
    description:
      'Calculate the duration between two dates and times in days, hours, minutes and seconds.',
    categoryId: 'datetime',
    icon: 'Timer',
    keywords: ['elapsed', 'time between', 'interval', 'span', 'difference'],
    tags: ['datetime', 'duration', 'difference'],
    aliases: [
      'how much time is between two dates and times',
      'calculate the duration between two timestamps',
      'time elapsed calculator',
    ],
    popular: true,
    load: () => import('./duration-calculator'),
  },
  {
    id: 'business-days-calculator',
    name: 'Business Days Calculator',
    slug: 'business-days-calculator',
    description:
      'Count the working days between two dates, excluding weekends and a holiday list you define.',
    categoryId: 'datetime',
    icon: 'ClipboardCheck',
    keywords: ['working days', 'holidays', 'weekends', 'office days', 'exclude'],
    tags: ['datetime', 'business', 'working days'],
    aliases: [
      'count business days between two dates',
      'working days calculator with holidays',
      'how many weekdays are left this month',
    ],
    popular: true,
    load: () => import('./business-days-calculator'),
  },
  {
    id: 'week-number-finder',
    name: 'Week Number Finder',
    slug: 'week-number-finder',
    description:
      'Find the ISO week number and week-numbering year for a date, plus the seven days that week covers.',
    categoryId: 'datetime',
    icon: 'Grid3x3',
    keywords: ['iso week', 'week number', 'week-year', 'week 1', 'weekday'],
    tags: ['datetime', 'week', 'iso'],
    aliases: [
      'what week number is it',
      'find the iso week of a date',
      'which week is this date in',
    ],
    load: () => import('./week-number-finder'),
  },
  {
    id: 'day-of-year-finder',
    name: 'Day of Year Finder',
    slug: 'day-of-year-finder',
    description:
      'Find the ordinal day number of a date, the days left in that year, and the date of any day number.',
    categoryId: 'datetime',
    icon: 'ListOrdered',
    keywords: ['day number', 'ordinal date', 'days remaining', 'day 200', 'leap year'],
    tags: ['datetime', 'year', 'ordinal'],
    aliases: [
      'what day of the year is it',
      'which date is day 100 of the year',
      'how many days are left this year',
    ],
    load: () => import('./day-of-year-finder'),
  },
  {
    id: 'month-calculator',
    name: 'Month Calculator',
    slug: 'month-calculator',
    description:
      'Show how many days a month has, the weekday it starts on, a calendar grid and the date months later.',
    categoryId: 'datetime',
    icon: 'Grid2x2',
    keywords: ['days in month', 'calendar grid', 'add months', 'month length', 'first day'],
    tags: ['datetime', 'month', 'calendar'],
    aliases: [
      'how many days are in this month',
      'add three months to a date',
      'what day does the month start on',
    ],
    load: () => import('./month-calculator'),
  },
  {
    id: 'date-range-calculator',
    name: 'Date Range Calculator',
    slug: 'date-range-calculator',
    description:
      'Explore a date range: its length in days, weeks and months, working days, and every day inside it.',
    categoryId: 'datetime',
    icon: 'Move',
    keywords: ['interval', 'span', 'listing', 'every day', 'month by month'],
    tags: ['datetime', 'range', 'listing'],
    aliases: [
      'list every date between two dates',
      'how long is this date range',
      'how many working days in this period',
    ],
    load: () => import('./date-range-calculator'),
  },
  {
    id: 'time-zone-converter',
    name: 'Time Zone Converter',
    slug: 'time-zone-converter',
    description:
      'Convert a wall-clock time between IANA time zones and see both offsets and the UTC instant.',
    categoryId: 'datetime',
    icon: 'Globe',
    keywords: ['iana', 'utc offset', 'dst', 'world clock', 'timezone'],
    tags: ['datetime', 'time zone', 'world clock'],
    aliases: [
      'what time is it in tokyo',
      'convert a time from london to new york',
      'time zone offset converter',
    ],
    featured: true,
    popular: true,
    load: () => import('./time-zone-converter'),
  },
  {
    id: 'random-date-generator',
    name: 'Random Date Generator',
    slug: 'random-date-generator',
    description:
      'Pick random dates inside a range with a cryptographically secure source, unique or repeating.',
    categoryId: 'datetime',
    icon: 'Sparkles',
    keywords: ['random date', 'pick a date', 'unique', 'secure random', 'range'],
    tags: ['datetime', 'random', 'generator'],
    aliases: [
      'pick a random date this year',
      'generate random dates in a range',
      'choose a random day',
    ],
    load: () => import('./random-date-generator'),
  },
  {
    id: 'julian-date-converter',
    name: 'Julian Date Converter',
    slug: 'julian-date-converter',
    description:
      'Convert a Gregorian date to a Julian Day Number and back again, with the Modified Julian Date.',
    categoryId: 'datetime',
    icon: 'Moon',
    keywords: ['julian day', 'jdn', 'modified julian date', 'mjd', 'astronomy'],
    tags: ['datetime', 'julian', 'astronomy'],
    aliases: [
      'convert a date to a julian day number',
      'what julian date is today',
      'julian day number lookup',
    ],
    load: () => import('./julian-date-converter'),
  },
  {
    id: 'quarter-calculator',
    name: 'Quarter Calculator',
    slug: 'quarter-calculator',
    description:
      'Find which quarter a date falls in, when the quarter starts and ends, and how much of it is left.',
    categoryId: 'datetime',
    icon: 'BarChart3',
    keywords: ['q1', 'q2', 'q3', 'q4', 'fiscal quarter', 'quarter dates'],
    tags: ['datetime', 'quarter', 'calendar'],
    aliases: [
      'which quarter is this date in',
      'when does the quarter end',
      'quarter start and end dates',
    ],
    load: () => import('./quarter-calculator'),
  },
  {
    id: 'fiscal-year-calculator',
    name: 'Fiscal Year Calculator',
    slug: 'fiscal-year-calculator',
    description:
      'Work out the fiscal year a date belongs to, its start and end dates, and the fiscal quarters inside it.',
    categoryId: 'datetime',
    icon: 'Building2',
    keywords: ['fy', 'financial year', 'accounting year', 'start month', 'fiscal quarters'],
    tags: ['datetime', 'fiscal year', 'accounting'],
    aliases: [
      'what fiscal year is this date in',
      'my company financial year starts in april',
      'fiscal year start and end dates',
    ],
    load: () => import('./fiscal-year-calculator'),
  },
  {
    id: 'date-difference-planner',
    name: 'Date Difference Planner',
    slug: 'date-difference-planner',
    description:
      'Move a date forwards or backwards by days, weeks, months, years or working days.',
    categoryId: 'datetime',
    icon: 'GitCompare',
    keywords: ['add days', 'subtract', 'deadline', 'working days forward', 'plan'],
    tags: ['datetime', 'planner', 'arithmetic'],
    aliases: [
      'add 10 working days to today',
      'what date is 3 weeks from now',
      'go back 2 months from a date',
    ],
    featured: true,
    load: () => import('./date-difference-planner'),
  },
])
