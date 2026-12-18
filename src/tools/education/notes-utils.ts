/**
 * Heuristics behind the Notes Organizer and the Lecture Notes Structurer.
 *
 * Both are deliberately simple and explainable: they look for markers that a
 * student would write by hand (headings, bullets, hashtags, "key point" cues)
 * rather than guessing.
 */

import { splitParagraphs, splitSentences, splitWords } from '@/utils/text'

/* ------------------------------------------------------------------ */
/* Notes Organizer                                                     */
/* ------------------------------------------------------------------ */

export type NoteItemKind = 'bullet' | 'number' | 'paragraph'

export interface NoteItem {
  text: string
  kind: NoteItemKind
}

export interface NoteSection {
  heading: string
  /** Heading depth: 1 for "#", 2 for a detected title line, 3 for a lead-in. */
  level: number
  items: NoteItem[]
}

export interface TagCount {
  tag: string
  count: number
}

export interface OrganisedNotes {
  /** Content that appeared before the first heading. */
  lead: NoteItem[]
  sections: NoteSection[]
  tags: TagCount[]
  suggestedTags: TagCount[]
  keyPoints: string[]
  stats: {
    lines: number
    headings: number
    bullets: number
    words: number
  }
}

const STOP_WORDS = new Set([
  'about', 'after', 'again', 'against', 'also', 'and', 'any', 'are', 'because', 'been',
  'before', 'being', 'below', 'between', 'both', 'but', 'can', 'could', 'does', 'doing',
  'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', 'has', 'have',
  'having', 'here', 'how', 'into', 'its', 'just', 'like', 'make', 'many', 'more',
  'most', 'much', 'must', 'not', 'now', 'off', 'once', 'only', 'other', 'our', 'out',
  'over', 'own', 'same', 'shall', 'should', 'some', 'such', 'than', 'that', 'the',
  'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'to',
  'too', 'under', 'until', 'very', 'was', 'were', 'what', 'when', 'where', 'which',
  'while', 'who', 'why', 'will', 'with', 'would', 'you', 'your', 'they', 'their',
  'about', 'these', 'those', 'which', 'there', 'often', 'always', 'never', 'every',
  'however', 'therefore', 'because', 'example', 'examples', 'note', 'notes', 'using',
])

const KEY_POINT_CUES = [
  'important',
  'key point',
  'remember',
  'note that',
  'crucial',
  'essential',
  'remember to',
  'pay attention',
  'the main',
  'the point is',
  'keep in mind',
]

const BULLET_PATTERN = /^\s*[-*•–—]\s+(.*)$/
const NUMBER_PATTERN = /^\s*(\d+)[.)]\s+(.*)$/
const MARKDOWN_HEADING = /^(#{1,6})\s+(.*)$/
/** A short, capitalised line with no sentence punctuation reads like a title. */
const TITLE_LINE = /^[A-Z0-9][\w\s'’,()\-–—]{2,68}:?$/

function isTitleLine(text: string): boolean {
  if (TITLE_LINE.test(text) === false) return false
  if (/[.!?]$/.test(text)) return false
  const words = splitWords(text)
  if (words.length === 0 || words.length > 9) return false
  // A sentence-like line has a lower case word after the first one.
  const lowerCased = words.slice(1).filter((word) => word === word.toLowerCase() && word.length > 3)
  return lowerCased.length === 0
}

function detectTag(line: string): string | null {
  const match = line.match(/(?:^|\s)#([A-Za-z][A-Za-z0-9_-]{1,30})/)
  return match ? match[1] : null
}

/** Count hashtags and suggest tags from the most repeated meaningful words. */
function collectTags(text: string): { tags: TagCount[]; suggested: TagCount[] } {
  const tagCounts = new Map<string, number>()
  for (const line of text.split(/\r\n|\r|\n/)) {
    const tag = detectTag(line)
    if (tag) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
  }

  const wordCounts = new Map<string, number>()
  for (const word of splitWords(text.toLowerCase())) {
    if (word.length < 4) continue
    if (STOP_WORDS.has(word)) continue
    if (/^\d+$/.test(word)) continue
    wordCounts.set(word, (wordCounts.get(word) ?? 0) + 1)
  }

  const suggested: TagCount[] = [...wordCounts.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([tag, count]) => ({ tag, count }))

  const tags: TagCount[] = [...tagCounts.entries()]
    .sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]))
    .map(([tag, count]) => ({ tag, count }))

  return { tags, suggested }
}

/** Detect the structure of a block of notes and group it under headings. */
export function organiseNotes(text: string): OrganisedNotes {
  const lines = text.split(/\r\n|\r|\n/)
  const lead: NoteItem[] = []
  const sections: NoteSection[] = []
  let current: NoteSection | null = null
  let headings = 0
  let bullets = 0

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (line === '') continue

    const markdown = line.match(MARKDOWN_HEADING)
    if (markdown) {
      headings += 1
      current = { heading: markdown[2].trim(), level: markdown[1].length, items: [] }
      sections.push(current)
      continue
    }

    if (isTitleLine(line)) {
      headings += 1
      const level = line.endsWith(':') ? 3 : 2
      current = { heading: line.replace(/:$/, '').trim(), level, items: [] }
      sections.push(current)
      continue
    }

    const bullet = line.match(BULLET_PATTERN)
    if (bullet) {
      bullets += 1
      const item: NoteItem = { text: bullet[1].trim(), kind: 'bullet' }
      if (current) current.items.push(item)
      else lead.push(item)
      continue
    }

    const numbered = line.match(NUMBER_PATTERN)
    if (numbered) {
      bullets += 1
      const item: NoteItem = { text: numbered[2].trim(), kind: 'number' }
      if (current) current.items.push(item)
      else lead.push(item)
      continue
    }

    const item: NoteItem = { text: line, kind: 'paragraph' }
    if (current) current.items.push(item)
    else lead.push(item)
  }

  const keyPoints: string[] = []
  for (const line of lines) {
    const lower = line.toLowerCase()
    if (KEY_POINT_CUES.some((cue) => lower.includes(cue))) {
      const cleaned = line.replace(/^\s*[-*•–—]\s+/, '').trim()
      if (cleaned) keyPoints.push(cleaned)
    }
  }

  const { tags, suggested } = collectTags(text)

  return {
    lead,
    sections,
    tags,
    suggestedTags: suggested,
    keyPoints,
    stats: {
      lines: lines.filter((line) => line.trim() !== '').length,
      headings,
      bullets,
      words: splitWords(text).length,
    },
  }
}

/* ------------------------------------------------------------------ */
/* Lecture Notes Structurer                                             */
/* ------------------------------------------------------------------ */

export interface StructuredLecture {
  overview: string[]
  keyConcepts: string[]
  definitions: string[]
  examples: string[]
  questions: string[]
  summary: string[]
  stats: {
    sentences: number
    paragraphs: number
    words: number
  }
}

const DEFINITION_CUES = [
  ' is a ',
  ' are a ',
  ' is an ',
  ' is the ',
  ' are the ',
  'refers to',
  'is called',
  'is defined as',
  'means that',
  'describes',
  'consists of',
  'is known as',
  'stands for',
]

const EXAMPLE_CUES = [
  'for example',
  'for instance',
  'e.g.',
  'eg.',
  'such as',
  'consider',
  'imagine',
  'suppose',
  'let us say',
  "let's say",
  'take the example',
]

const OVERVIEW_CUES = [
  'today',
  'in this lecture',
  'in this session',
  'we will cover',
  "we'll cover",
  'we are going to',
  "we're going to",
  'overview',
  'agenda',
  'the aim',
  'the goal',
  'by the end',
  'outline of',
]

const CONCEPT_CUES = [
  'important',
  'key',
  'remember',
  'note that',
  'crucial',
  'essential',
  'significant',
  'fundamental',
  'principle',
  'main idea',
  'the point is',
]

const SUMMARY_CUES = [
  'to sum up',
  'in summary',
  'in conclusion',
  'to conclude',
  'overall',
  'that brings us',
  'recap',
  'in short',
  'to summarise',
  'to summarize',
]

function contains(text: string, cues: string[]): boolean {
  const lower = text.toLowerCase()
  return cues.some((cue) => lower.includes(cue))
}

/**
 * Split a lecture transcript into Overview, Key concepts, Definitions,
 * Examples, Questions to review and Summary using sentence-level cues.
 */
export function structureLecture(text: string): StructuredLecture {
  const paragraphs = splitParagraphs(text)
  const sentences: { text: string; paragraph: number }[] = []
  paragraphs.forEach((paragraph, index) => {
    for (const sentence of splitSentences(paragraph)) {
      sentences.push({ text: sentence, paragraph: index })
    }
  })

  const overview: string[] = []
  const keyConcepts: string[] = []
  const definitions: string[] = []
  const examples: string[] = []
  const questions: string[] = []
  const summary: string[] = []

  sentences.forEach((sentence) => {
    const body = sentence.text.trim()
    if (body === '') return

    if (body.endsWith('?')) {
      questions.push(body)
      return
    }
    if (contains(body, EXAMPLE_CUES)) {
      examples.push(body)
      return
    }
    if (contains(body, DEFINITION_CUES)) {
      definitions.push(body)
      return
    }
    if (contains(body, SUMMARY_CUES)) {
      summary.push(body)
      return
    }
    if (contains(body, OVERVIEW_CUES)) {
      overview.push(body)
      return
    }
    if (contains(body, CONCEPT_CUES)) {
      keyConcepts.push(body)
      return
    }
    // Anything left in the opening paragraph counts as an overview.
    if (sentence.paragraph === 0 && overview.length < 3) {
      overview.push(body)
      return
    }
    keyConcepts.push(body)
  })

  // Fall back to the closing sentences when no explicit summary cue was found.
  if (summary.length === 0 && sentences.length > 0) {
    const tail = sentences.slice(-2).map((sentence) => sentence.text.trim())
    summary.push(...tail.filter((sentence) => sentence !== ''))
  }

  return {
    overview,
    keyConcepts,
    definitions,
    examples,
    questions,
    summary,
    stats: {
      sentences: sentences.length,
      paragraphs: paragraphs.length,
      words: splitWords(text).length,
    },
  }
}
