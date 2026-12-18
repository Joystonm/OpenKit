/**
 * Pure parsing helpers for the capture tools.
 *
 * Two tools live here: the inbox processor (sorting a capture list with
 * user-defined keyword rules) and the meeting-notes action item extractor.
 * Everything is deterministic and free of React so the behaviour can be
 * unit-tested without a browser.
 */
import { addDays, addMonths, addWeeks, endOfMonth, endOfWeek, nextDay } from 'date-fns'
import type { Day } from 'date-fns'

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

/** A date phrase the user typed, resolved against a reference day. */
export interface ResolvedDate {
  /** The phrase exactly as it was written. */
  label: string
  /** The calendar date the phrase points at. */
  date: Date
}

const WEEKDAYS: Array<{ name: string; day: Day }> = [
  { name: 'sunday', day: 0 },
  { name: 'monday', day: 1 },
  { name: 'tuesday', day: 2 },
  { name: 'wednesday', day: 3 },
  { name: 'thursday', day: 4 },
  { name: 'friday', day: 5 },
  { name: 'saturday', day: 6 },
]

/** Build a local date, rejecting impossible ones such as 31 February. */
export function localDate(year: number, month: number, day: number): Date | null {
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
  const date = new Date(year, month - 1, day)
  if (Number.isNaN(date.getTime())) return null
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date
}

/**
 * Turn a phrase such as "tomorrow", "next Friday" or "2026-12-04" into a real
 * date. Returns null when the phrase holds nothing we understand.
 */
export function resolveDatePhrase(phrase: string, reference: Date): ResolvedDate | null {
  const text = phrase.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!text) return null

  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (iso) {
    const date = localDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))
    if (date) return { label: phrase.trim(), date }
  }

  if (/\btoday\b/.test(text)) return { label: 'today', date: reference }
  if (/\btonight\b/.test(text)) return { label: 'tonight', date: reference }
  if (/\btomorrow\b/.test(text)) return { label: 'tomorrow', date: addDays(reference, 1) }
  if (/\beod\b|end of day/.test(text)) return { label: 'end of day', date: reference }
  if (/\beow\b|end of week/.test(text)) {
    return { label: 'end of week', date: endOfWeek(reference, { weekStartsOn: 1 }) }
  }
  if (/\beom\b|end of month/.test(text)) {
    return { label: 'end of month', date: endOfMonth(reference) }
  }
  if (/\bnext week\b/.test(text)) return { label: 'next week', date: addWeeks(reference, 1) }
  if (/\bnext month\b/.test(text)) return { label: 'next month', date: addMonths(reference, 1) }

  const inDays = text.match(/\bin (\d{1,3}) days?\b/)
  if (inDays) {
    return { label: `in ${inDays[1]} days`, date: addDays(reference, Number(inDays[1])) }
  }

  for (const weekday of WEEKDAYS) {
    if (new RegExp(`\\b${weekday.name}\\b`).test(text)) {
      return { label: weekday.name, date: nextDay(reference, weekday.day) }
    }
  }

  return null
}

/**
 * Find the due date mentioned in a line of text.
 *
 * Looks for an explicit ISO date first, then a "by Friday" style phrase and
 * finally a bare date word anywhere in the line.
 */
export function extractDue(text: string, reference: Date): ResolvedDate | null {
  const iso = text.match(/\b(\d{4}-\d{1,2}-\d{1,2})\b/)
  if (iso) {
    const parts = iso[1].split('-').map(Number)
    const date = localDate(parts[0], parts[1], parts[2])
    if (date) return { label: iso[1], date }
  }

  const byPhrase = text.match(/\b(?:by|due|before|on)\s+([A-Za-z0-9][A-Za-z0-9 ,]{0,28})/i)
  if (byPhrase) {
    const cleaned = byPhrase[1].replace(/[.,;!?].*$/, '').trim()
    const resolved = resolveDatePhrase(cleaned, reference)
    if (resolved) return resolved
  }

  return resolveDatePhrase(text, reference)
}

/* ------------------------------------------------------------------ */
/* Inbox processor                                                     */
/* ------------------------------------------------------------------ */

/** The four destinations a captured item can end up in. */
export type InboxBucket = 'action' | 'reference' | 'waiting' | 'calendar'

/** Display names for the buckets, in the order they are shown. */
export const BUCKET_LABELS: Record<InboxBucket, string> = {
  action: 'Action',
  reference: 'Reference',
  waiting: 'Waiting for',
  calendar: 'Calendar',
}

/** The order buckets appear in the results. */
export const BUCKET_ORDER: InboxBucket[] = ['action', 'waiting', 'calendar', 'reference']

/** A user-defined keyword rule. */
export interface InboxRule {
  keyword: string
  bucket: InboxBucket
}

/** Words that map onto a bucket when a rule names one. */
const BUCKET_ALIASES: Record<string, InboxBucket> = {
  action: 'action',
  a: 'action',
  todo: 'action',
  next: 'action',
  reference: 'reference',
  ref: 'reference',
  r: 'reference',
  read: 'reference',
  note: 'reference',
  waiting: 'waiting',
  wait: 'waiting',
  w: 'waiting',
  calendar: 'calendar',
  cal: 'calendar',
  c: 'calendar',
  schedule: 'calendar',
  event: 'calendar',
}

/** One classified line of the capture list. */
export interface InboxItem {
  /** 1-based line number in the capture list. */
  line: number
  /** The line with its bullet removed. */
  text: string
  /** Where the item was filed. */
  bucket: InboxBucket
  /** Which rule decided that — shown next to the item. */
  rule: string
  /** An `@mention` or a named person the item is waiting on. */
  owner: string | null
  /** A date mentioned for the item. */
  due: ResolvedDate | null
  /** The first link found in the line. */
  url: string | null
}

/** Remove a leading bullet, dash or number from a line. */
export function stripBullet(line: string): string {
  return line.replace(/^\s*(?:[-*•·–—>]|\d+[.)])\s*/, '').trim()
}

/**
 * Read the rule block.
 *
 * Each rule is `keyword = bucket` (or `keyword | bucket`). A keyword of `*`
 * matches everything and acts as a catch-all rule.
 */
export function parseRules(text: string): { rules: InboxRule[]; errors: string[] } {
  const rules: InboxRule[] = []
  const errors: string[] = []

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const match = line.match(/^(.+?)\s*[=|]\s*(.+)$/)
    if (!match) {
      errors.push(`"${line}" is not a rule — use "keyword = bucket".`)
      continue
    }

    const keyword = match[1].trim().toLowerCase()
    const bucketName = match[2].trim().toLowerCase()
    const bucket = BUCKET_ALIASES[bucketName]
    if (!bucket) {
      errors.push(`"${bucketName}" is not a bucket — use action, reference, waiting or calendar.`)
      continue
    }
    if (!keyword) {
      errors.push(`"${line}" has no keyword.`)
      continue
    }

    rules.push({ keyword, bucket })
  }

  return { rules, errors }
}

/** Escape a keyword so it can be used inside a regular expression. */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Find the person an item is about. */
export function extractOwner(text: string): string | null {
  const mention = text.match(/@([A-Za-z][\w.'-]*)/)
  if (mention) return mention[1]

  const waiting = text.match(/\bwaiting (?:for|on)\s+([A-Z][a-z]+)/)
  if (waiting) return waiting[1]

  const from = text.match(/\bfrom\s+([A-Z][a-z]+)/)
  if (from) return from[1]

  return null
}

/** Find the first link in a line. */
export function extractUrl(text: string): string | null {
  const match = text.match(/\bhttps?:\/\/[^\s]+|\bwww\.[^\s]+/i)
  return match ? match[0] : null
}

/**
 * Sort captured lines into the four buckets using the supplied rules.
 *
 * The first rule whose keyword appears in a line wins. Lines that match no
 * rule fall back to a link check (reference) and then to action.
 */
export function classifyInbox(
  capture: string,
  rules: InboxRule[],
  reference: Date,
): { items: InboxItem[]; errors: string[] } {
  const items: InboxItem[] = []
  const errors: string[] = []

  const lines = capture.split(/\r\n|\r|\n/)

  lines.forEach((raw, index) => {
    const text = stripBullet(raw)
    if (!text) return

    const forced = text.match(/^\[(action|reference|ref|waiting|wait|calendar|cal|a|r|w|c)\]\s*(.*)$/i)
    let body = text
    let bucket: InboxBucket | null = null
    let rule = ''

    if (forced) {
      bucket = BUCKET_ALIASES[forced[1].toLowerCase()] ?? null
      body = forced[2].trim()
      rule = 'forced tag'
    }

    if (!bucket) {
      for (const ruleDef of rules) {
        if (ruleDef.keyword === '*') {
          bucket = ruleDef.bucket
          rule = 'catch-all rule'
          break
        }
        const pattern = new RegExp(`\\b${escapeRegExp(ruleDef.keyword)}\\b`, 'i')
        if (pattern.test(body)) {
          bucket = ruleDef.bucket
          rule = `rule: ${ruleDef.keyword}`
          break
        }
      }
    }

    const url = extractUrl(body)
    if (!bucket) {
      if (url) {
        bucket = 'reference'
        rule = 'contains a link'
      } else {
        bucket = 'action'
        rule = 'default (action)'
      }
    } else if (url && bucket !== 'reference') {
      rule = `${rule} + link`
    }

    items.push({
      line: index + 1,
      text: body,
      bucket,
      rule,
      owner: extractOwner(body),
      due: extractDue(body, reference),
      url,
    })
  })

  return { items, errors }
}

/* ------------------------------------------------------------------ */
/* Action item extractor                                               */
/* ------------------------------------------------------------------ */

/** A commitment found in meeting notes. */
export interface ActionItem {
  /** The action text, cleaned of labels and markers. */
  text: string
  /** Who owns it, when the notes name somebody. */
  owner: string | null
  /** When it is due, when the notes give a date. */
  due: ResolvedDate | null
  /** The original line the action came from. */
  source: string
  /** How the action was recognised. */
  kind: 'checklist' | 'statement'
}

/** Verbs that start a real action. */
const ACTION_VERBS = new Set([
  'send', 'email', 'write', 'draft', 'update', 'review', 'fix', 'ship', 'deploy', 'publish',
  'schedule', 'book', 'arrange', 'create', 'build', 'add', 'remove', 'delete', 'confirm',
  'check', 'verify', 'test', 'prepare', 'share', 'gather', 'collect', 'invoice', 'migrate',
  'refactor', 'document', 'plan', 'design', 'implement', 'resolve', 'follow', 'chase',
  'escalate', 'track', 'measure', 'monitor', 'prioritise', 'prioritize', 'brief', 'onboard',
  'reply', 'respond', 'call', 'meet', 'finish', 'complete', 'close', 'start', 'continue',
  'clean', 'file', 'submit', 'approve', 'sign', 'order', 'buy', 'cancel', 'coordinate',
  'liaise', 'sync', 'align', 'benchmark', 'budget', 'reconcile', 'rewrite', 'audit',
  'negotiate', 'renew', 'onwards', 'integrate', 'benchmark',
])

/** Labels that look like a name but are really headings. */
const NOT_OWNERS = new Set([
  'action', 'actions', 'todo', 'todos', 'note', 'notes', 'agenda', 'decision', 'decisions',
  'attendees', 'next', 'risks', 'issues', 'items', 'follow', 'summary', 'update', 'updates',
  'review', 'discussed', 'meeting', 'reminder', 'blocker', 'blockers', 'question', 'questions',
])

/** Pull an owner out of a sentence. */
export function extractOwnerFromSentence(text: string): string | null {
  const mention = text.match(/@([A-Za-z][\w.'-]*)/)
  if (mention) return mention[1]

  const labelled = text.match(/^\s*(?:owner|assigned to|by)\s*[:\-]\s*([A-Z][a-z]+)/i)
  if (labelled && !NOT_OWNERS.has(labelled[1].toLowerCase())) return labelled[1]

  const colon = text.match(/^\s*([A-Z][a-z]+)\s*:\s*/)
  if (colon && !NOT_OWNERS.has(colon[1].toLowerCase())) return colon[1]

  const subject = text.match(
    /^\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:will|shall|to|should|must|is to|is responsible for|owns|needs to)\b/,
  )
  if (subject && !NOT_OWNERS.has(subject[1].split(' ')[0].toLowerCase())) return subject[1]

  const anywhere = text.match(/\b([A-Z][a-z]+)\s+(?:will|shall|is to|needs to)\b/)
  if (anywhere && !NOT_OWNERS.has(anywhere[1].toLowerCase())) return anywhere[1]

  return null
}

/** Does this sentence read like a commitment? */
export function looksLikeAction(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed.length < 4) return false
  if (trimmed.endsWith('?')) return false

  if (/\b(action item|action needed|action required|todo|to-do|needs? to|should|must|responsible for|follow[- ]?up|assign)\b/i.test(trimmed)) {
    return true
  }

  const words = trimmed.toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/\s+/)
  const first = words.find((word) => word.length > 2)
  if (first && ACTION_VERBS.has(first)) return true

  const future = trimmed.match(/\b(?:will|shall)\s+([a-z]+)/i)
  if (future && ACTION_VERBS.has(future[1].toLowerCase())) return true

  return false
}

/** Strip labels, bullets and checkbox markers off an action. */
export function cleanActionText(text: string): string {
  return text
    .replace(/^\s*(?:[-*•·]\s*)?(?:\[[ xX~]\]\s*)?/, '')
    .replace(/^\s*(?:action(?: item)?|todo|to-do|action needed|next step)\s*[:\-]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Pull action items out of pasted meeting notes.
 *
 * Checkbox lines are taken whole; every other line is split into sentences
 * and each sentence is tested for commitment language.
 */
export function extractActionItems(notes: string, reference: Date): ActionItem[] {
  const items: ActionItem[] = []

  for (const raw of notes.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line) continue

    const checkbox = line.match(/^\s*(?:[-*•·]\s*)?\[([ xX~])\]\s*(.+)$/)
    if (checkbox) {
      const text = cleanActionText(checkbox[2])
      if (text) {
        items.push({
          text,
          owner: extractOwnerFromSentence(text),
          due: extractDue(text, reference),
          source: line,
          kind: 'checklist',
        })
      }
      continue
    }

    const sentences = line
      .split(/(?<=[.!?])\s+(?=[A-Z@])/)
      .map((sentence) => sentence.trim())
      .filter(Boolean)

    for (const sentence of sentences) {
      const text = cleanActionText(sentence)
      if (!text || !looksLikeAction(text)) continue

      items.push({
        text,
        owner: extractOwnerFromSentence(text),
        due: extractDue(text, reference),
        source: line,
        kind: 'statement',
      })
    }
  }

  return items
}
