/**
 * Pure helpers for the wave-two card and question tools.
 *
 * The MCQ distractor generator works entirely with rules — numeric
 * perturbation for numbers, spelling near-misses and structural traps for
 * text. There is no model behind it and the UI says so plainly.
 */

import { toWords } from './lib-teaching'

/* ------------------------------------------------------- MCQ distractors */

/** Words that give a wrong option away the moment a student reads it. */
const GIVEAWAY_PHRASES = [
  'none of the above',
  'all of the above',
  'none of these',
  'all of these',
  'no answer',
  'not sure',
  "i don't know",
  'i do not know',
  'it depends',
  'depends on the context',
  'anything',
  'everything',
  'always',
  'never',
]

/** Fillers that pad an option out rather than answering it. */
const FILLER_PHRASES = [
  'the same as above',
  'as previously stated',
  'to be determined',
  'not covered in this section',
  'see the textbook',
]

export type DistractorKind = 'numeric' | 'spelling' | 'negation' | 'trap' | 'custom'

export interface Distractor {
  text: string
  kind: DistractorKind
  /** 0–100: how likely this option is to be spotted as wrong immediately. */
  obviousness: number
  /** Why the option was flagged (empty when it looks plausible). */
  reasons: string[]
  /** True when the option is too obvious to use. */
  tooObvious: boolean
  /** Where the option came from. */
  origin: 'generated' | 'your own'
}

export interface DistractorReport {
  /** Every candidate option, best first, each marked usable or too obvious. */
  distractors: Distractor[]
  /** The `count` most convincing options that survived the check. */
  recommended: Distractor[]
  /** How many candidates survived the obviousness check. */
  usable: number
  /** How many candidates were flagged as too obvious. */
  flagged: number
}

const VOWELS = 'aeiou'

/** Produce a spelling near-miss of a word — a classic distractor trick. */
function spellingVariant(word: string): string | null {
  if (word.length < 5) return null
  const index = Math.floor(word.length / 2)
  const chars = word.split('')

  // Swap two adjacent letters near the middle.
  const swap = [...chars]
  ;[swap[index], swap[index + 1]] = [swap[index + 1], swap[index]]
  const swapped = swap.join('')
  if (swapped !== word) return swapped

  // Double a letter.
  const doubled = word.slice(0, index) + word[index] + word.slice(index)
  if (doubled !== word) return doubled

  // Drop a letter.
  return word.slice(0, index) + word.slice(index + 1)
}

/** Pull the first number out of a string, if there is one. */
export function firstNumber(text: string): number | null {
  const match = /-?\d+(?:\.\d+)?/.exec(text)
  if (!match) return null
  const value = Number(match[0])
  return Number.isFinite(value) ? value : null
}

/**
 * Build numeric near-misses around a correct numeric answer: percentage
 * shifts, doubling, halving, a digit transposition and a sign flip.
 */
export function numericDistractors(answer: string): string[] {
  const value = firstNumber(answer)
  if (value === null) return []
  const decimals = /\.\d+/.test(answer) ? (answer.match(/\.(\d+)/)?.[1].length ?? 0) : 0
  const format = (n: number) => {
    const rounded = Math.round(n * 10 ** decimals) / 10 ** decimals
    return String(rounded)
  }

  const variants: string[] = [
    format(value * 1.1),
    format(value * 0.9),
    format(value * 1.25),
    format(value * 0.75),
    format(value * 2),
    format(value / 2),
    format(-value),
    format(value * 1.5),
  ]

  const seen = new Set<string>([answer.trim()])
  const out: string[] = []
  for (const variant of variants) {
    if (seen.has(variant)) continue
    seen.add(variant)
    out.push(variant)
  }
  return out
}

/**
 * Build text near-misses around a correct answer: a spelling variant of the
 * key word, a negated key word, a swapped pair of key words and a couple of
 * structural traps.
 */
export function textDistractors(answer: string): string[] {
  const words = answer.trim().split(/\s+/)
  if (words.length === 0) return []

  // The key word is the longest word that carries a vowel.
  let keyIndex = -1
  let keyLength = 0
  words.forEach((word, index) => {
    const clean = word.replace(/[^a-z]/gi, '')
    if (clean.length > keyLength && VOWELS.includes(clean.toLowerCase()[0] ?? '')) {
      keyIndex = index
      keyLength = clean.length
    }
  })

  const out: string[] = []
  const seen = new Set<string>([answer.trim().toLowerCase()])

  const push = (value: string) => {
    const key = value.trim().toLowerCase()
    if (key.length === 0 || seen.has(key)) return
    seen.add(key)
    out.push(value)
  }

  if (keyIndex >= 0) {
    const variant = spellingVariant(words[keyIndex])
    if (variant) {
      const copy = [...words]
      copy[keyIndex] = variant
      push(copy.join(' '))
    }

    push(words.map((word, index) => (index === keyIndex ? `not ${word}` : word)).join(' '))
    push(words.map((word, index) => (index === keyIndex ? `${word}s` : word)).join(' '))
  }

  if (words.length >= 2) {
    const copy = [...words]
    ;[copy[0], copy[1]] = [copy[1], copy[0]]
    push(copy.join(' '))
  }

  push(`None of the above`)
  push(`All of the above`)

  return out
}

/** A cheap measure of how much vocabulary two strings share. */
function sharedWordRatio(a: string, b: string): number {
  const left = new Set(toWords(a))
  const right = new Set(toWords(b))
  if (left.size === 0 || right.size === 0) return 0
  let shared = 0
  for (const word of left) if (right.has(word)) shared += 1
  return shared / Math.min(left.size, right.size)
}

/**
 * Score one candidate option against the correct answer.
 *
 * The score is a 0–100 "how obvious is this" estimate built from four
 * signals: giveaway phrases, leaked answers, odd length and, for numbers,
 * how far the value has drifted.
 */
export function scoreDistractor(
  option: string,
  answer: string,
  question: string,
): { obviousness: number; reasons: string[] } {
  const reasons: string[] = []
  let score = 0
  const optionText = option.trim()
  const optionLower = optionText.toLowerCase()
  const answerLower = answer.trim().toLowerCase()
  const questionLower = question.toLowerCase()

  if (optionLower.length === 0) {
    return { obviousness: 100, reasons: ['The option is empty.'] }
  }

  // A giveaway phrase.
  const giveaway = GIVEAWAY_PHRASES.find((phrase) => optionLower === phrase || optionLower.startsWith(`${phrase} `))
  if (giveaway) {
    score += 55
    reasons.push(`Uses the giveaway phrase "${giveaway}".`)
  }

  // The option repeats the correct answer.
  if (optionLower !== answerLower && answerLower.length >= 4 && optionLower.includes(answerLower)) {
    score += 50
    reasons.push('Repeats the correct answer, so it is not a distractor at all.')
  }

  // Filler padding.
  if (FILLER_PHRASES.some((phrase) => optionLower.includes(phrase))) {
    score += 30
    reasons.push('Reads as filler rather than an answer.')
  }

  // Length mismatch against the correct answer.
  const answerWords = answer.trim().split(/\s+/).filter(Boolean).length
  const optionWords = optionText.split(/\s+/).filter(Boolean).length
  if (answerWords >= 3 && optionWords < Math.ceil(answerWords / 2)) {
    score += 25
    reasons.push(`Much shorter than the correct answer (${optionWords} vs ${answerWords} words).`)
  }
  if (answerWords >= 3 && optionWords > answerWords * 3) {
    score += 20
    reasons.push(`Much longer than the correct answer (${optionWords} vs ${answerWords} words).`)
  }

  // Numeric drift.
  const optionValue = firstNumber(optionText)
  const answerValue = firstNumber(answer)
  if (optionValue !== null && answerValue !== null && answerValue !== 0) {
    const ratio = Math.abs(optionValue - answerValue) / Math.abs(answerValue)
    if (ratio > 0.75) {
      score += 35
      reasons.push(
        `The value is ${Math.round(ratio * 100)}% away from the correct answer, which students spot easily.`,
      )
    } else if (ratio > 0.4) {
      score += 15
      reasons.push('The value drifts a long way from the correct answer.')
    }
    if (Math.sign(optionValue) !== Math.sign(answerValue) && answerValue !== 0) {
      score += 10
      reasons.push('Flips the sign of the correct answer.')
    }
  }

  // Nothing in common with the question at all — but only meaningful when
  // the option is made of words. A numeric option legitimately shares none.
  const hasRealWords = optionText.split(/\s+/).some((word) => /[a-z]{3,}/i.test(word))
  const overlap = sharedWordRatio(optionText, questionLower)
  if (hasRealWords && question.trim().length > 12 && overlap === 0) {
    score += 30
    reasons.push('Shares no vocabulary with the question.')
  }

  if (optionLower === answerLower) {
    score = 100
    reasons.push('This is the correct answer.')
  }

  return { obviousness: Math.max(0, Math.min(100, Math.round(score))), reasons }
}

/**
 * Produce distractor options for a question and mark the ones that are too
 * obvious to be useful.
 *
 * Every candidate is scored, then ranked: the ones that survived the check
 * come first, ordered from most to least convincing. The `recommended` list
 * holds the `count` best usable options.
 *
 * `ownOptions` are the wrong answers the user already has; they are scored
 * with exactly the same rules as the generated ones and are always kept.
 */
export function buildDistractors(
  question: string,
  answer: string,
  count: number,
  ownOptions: string[] = [],
): DistractorReport {
  const trimmedAnswer = answer.trim()
  const seen = new Set<string>([trimmedAnswer.toLowerCase()])
  const all: Distractor[] = []

  const score = (text: string, kind: DistractorKind, origin: 'generated' | 'your own') => {
    const key = text.trim().toLowerCase()
    if (key.length === 0 || seen.has(key)) return
    seen.add(key)
    const { obviousness, reasons } = scoreDistractor(text, trimmedAnswer, question)
    all.push({
      text: text.trim(),
      kind,
      obviousness,
      reasons,
      tooObvious: obviousness >= 45,
      origin,
    })
  }

  const target = Math.max(1, Math.floor(count))

  for (const option of ownOptions) {
    if (option.trim().length === 0) continue
    score(option, 'custom', 'your own')
  }

  for (const text of numericDistractors(trimmedAnswer)) {
    score(text, 'numeric', 'generated')
  }
  for (const text of textDistractors(trimmedAnswer)) {
    score(text, 'spelling', 'generated')
  }

  // Usable options first, then the most convincing of those.
  const ranked = [...all].sort((a, b) => {
    if (a.tooObvious !== b.tooObvious) return a.tooObvious ? 1 : -1
    return a.obviousness - b.obviousness
  })

  const usable = ranked.filter((item) => !item.tooObvious)
  const own = ranked.filter((item) => item.origin === 'your own')
  const recommended = [...own, ...usable.filter((item) => item.origin === 'generated')].slice(0, target)

  return {
    distractors: ranked,
    recommended,
    usable: usable.length,
    flagged: ranked.filter((item) => item.tooObvious).length,
  }
}

/* ------------------------------------------------------- vocabulary cards */

export interface VocabCard {
  term: string
  definition: string
}

export interface VocabDuplicate {
  term: string
  /** The other entries that share this term. */
  matches: string[]
}

export interface VocabParse {
  cards: VocabCard[]
  /** Terms that appear more than once. */
  duplicates: VocabDuplicate[]
  /** Lines that could not be split into a term and a definition. */
  skipped: string[]
  /** Pairs where the same definition is attached to two different terms. */
  reversed: { definition: string; terms: string[] }[]
}

const SEPARATORS = [' - ', ' – ', ' — ', ': ', '\t', ' :: ', '=>', ' = ']

/**
 * Parse a vocabulary list into term/definition pairs.
 *
 * Separators tried in order: ` - `, ` – `, ` — `, `: `, tab, ` :: `,
 * `=>`, ` = `.
 */
export function parseVocabulary(text: string): VocabParse {
  const cards: VocabCard[] = []
  const skipped: string[] = []

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed.length === 0) continue
    if (/^#/.test(trimmed)) continue

    let term = ''
    let definition = ''
    let found = false
    for (const separator of SEPARATORS) {
      const index = trimmed.indexOf(separator)
      if (index > 0) {
        term = trimmed.slice(0, index).trim()
        definition = trimmed.slice(index + separator.length).trim()
        found = true
        break
      }
    }

    if (!found) {
      skipped.push(trimmed)
      continue
    }
    if (term.length === 0 || definition.length === 0) {
      skipped.push(trimmed)
      continue
    }
    cards.push({ term, definition })
  }

  const byTerm = new Map<string, string[]>()
  for (const card of cards) {
    const key = card.term.toLowerCase()
    const list = byTerm.get(key) ?? []
    list.push(card.definition)
    byTerm.set(key, list)
  }
  const duplicates: VocabDuplicate[] = []
  for (const [term, matches] of byTerm) {
    if (matches.length > 1) {
      const original = cards.find((card) => card.term.toLowerCase() === term)
      duplicates.push({ term: original?.term ?? term, matches })
    }
  }

  const byDefinition = new Map<string, string[]>()
  for (const card of cards) {
    const key = card.definition.toLowerCase()
    const list = byDefinition.get(key) ?? []
    list.push(card.term)
    byDefinition.set(key, list)
  }
  const reversed: { definition: string; terms: string[] }[] = []
  for (const [definition, terms] of byDefinition) {
    if (terms.length > 1) reversed.push({ definition, terms })
  }

  return { cards, duplicates, skipped, reversed }
}

/** Sort cards alphabetically by term, case-insensitively. */
export function sortCards(cards: VocabCard[]): VocabCard[] {
  return [...cards].sort((a, b) => a.term.toLowerCase().localeCompare(b.term.toLowerCase()))
}

/** Remove repeated terms, keeping the first definition seen. */
export function dedupeCards(cards: VocabCard[]): VocabCard[] {
  const seen = new Set<string>()
  const out: VocabCard[] = []
  for (const card of cards) {
    const key = card.term.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(card)
  }
  return out
}

/** The cards as a CSV document. */
export function cardsToCsv(cards: VocabCard[]): string {
  const escape = (value: string) => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
  return ['Term,Definition', ...cards.map((card) => `${escape(card.term)},${escape(card.definition)}`)].join('\n')
}

/** The cards as a Markdown document. */
export function cardsToMarkdown(cards: VocabCard[]): string {
  const lines: string[] = ['# Flashcards', '']
  for (const card of cards) {
    lines.push(`- **${card.term}** — ${card.definition}`)
  }
  lines.push('', `_${cards.length} cards_`)
  return lines.join('\n')
}
