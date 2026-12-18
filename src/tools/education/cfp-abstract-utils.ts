/**
 * Checks for a conference call-for-papers abstract.
 *
 * The rules are deliberately simple and explainable: they look for the pieces
 * a reviewer scans for, count the words against the usual limits, and flag
 * sentences that run long. Nothing is sent anywhere.
 */

/** The word limits conferences commonly ask for. */
export const ABSTRACT_LIMITS: { value: number; label: string; hint: string }[] = [
  { value: 150, label: '150 words', hint: 'A short lightning-style abstract' },
  { value: 250, label: '250 words', hint: 'The most common limit' },
  { value: 300, label: '300 words', hint: 'Common for full-length talks' },
  { value: 500, label: '500 words', hint: 'Used by a few longer formats' },
]

/** The parts a reviewer looks for in an abstract. */
export interface AbstractElement {
  id: string
  label: string
  hint: string
  /** Words that suggest the element is present. */
  markers: string[]
}

export const ABSTRACT_ELEMENTS: AbstractElement[] = [
  {
    id: 'problem',
    label: 'The problem',
    hint: 'What is broken, missing or hard today?',
    markers: [
      'however',
      'but ',
      'challenge',
      'problem',
      'difficult',
      'hard to',
      'painful',
      'lack',
      'struggle',
      'fail',
      'bottleneck',
      'expensive',
      'slow',
    ],
  },
  {
    id: 'approach',
    label: 'Your approach',
    hint: 'What you built, tested or measured?',
    markers: [
      'we build',
      'we built',
      'we present',
      'we introduce',
      'this talk',
      'this paper',
      'we propose',
      'we developed',
      'we develop',
      'we design',
      'our approach',
      'we show',
      'we describe',
      'we implemented',
      'we evaluated',
    ],
  },
  {
    id: 'results',
    label: 'The result',
    hint: 'What changed — with a number if you have one.',
    markers: [
      'result',
      'we found',
      'showed',
      'reduced',
      'improved',
      'faster',
      'slower',
      '%',
      'percent',
      'x faster',
      'times',
      'accuracy',
      'benchmark',
    ],
  },
  {
    id: 'takeaway',
    label: 'The takeaway',
    hint: 'What should the audience do or remember?',
    markers: [
      'takeaway',
      'in this talk you',
      'you will learn',
      'you will leave',
      'we argue',
      'we recommend',
      'the lesson',
      'conclusion',
      'in summary',
      'to conclude',
    ],
  },
]

/** A single sentence-level note about the abstract. */
export interface AbstractNote {
  id: string
  tone: 'good' | 'warn' | 'bad'
  message: string
}

/** The result of analysing an abstract. */
export interface AbstractAnalysis {
  words: number
  characters: number
  sentences: number
  limit: number
  /** How many words over the limit, or zero. */
  overBy: number
  /** The share of the limit used, from 0 to 1 (can exceed 1). */
  ratio: number
  /** Which elements appear to be present. */
  present: string[]
  /** Which elements appear to be missing. */
  missing: string[]
  notes: AbstractNote[]
  /** The longest sentence, in words. */
  longestSentence: number
}

function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0)
}

/** Analyse an abstract against the usual reviewer expectations. */
export function analyseAbstract(text: string, limit: number): AbstractAnalysis {
  const words = countWords(text)
  const characters = text.length
  const sentences = splitSentences(text)
  const lower = text.toLowerCase()

  const present: string[] = []
  const missing: string[] = []
  for (const element of ABSTRACT_ELEMENTS) {
    const found = element.markers.some((marker) => lower.includes(marker))
    if (found) present.push(element.id)
    else missing.push(element.id)
  }

  const notes: AbstractNote[] = []
  const overBy = Math.max(0, words - limit)
  const ratio = limit > 0 ? words / limit : 0

  if (words === 0) {
    notes.push({
      id: 'empty',
      tone: 'bad',
      message: 'The abstract is empty — write the problem you are trying to solve first.',
    })
  } else {
    if (overBy === 0) {
      notes.push({
        id: 'length',
        tone: 'good',
        message: `The abstract is ${words} words, which is inside the ${limit}-word limit.`,
      })
    } else if (ratio <= 1.1) {
      notes.push({
        id: 'length',
        tone: 'warn',
        message: `The abstract is ${overBy} word${overBy === 1 ? '' : 's'} over the limit — trim it a little.`,
      })
    } else {
      notes.push({
        id: 'length',
        tone: 'bad',
        message: `The abstract is ${overBy} words over the ${limit}-word limit.`,
      })
    }
  }

  const longestSentence = sentences.reduce(
    (longest, sentence) => Math.max(longest, countWords(sentence)),
    0,
  )
  if (longestSentence > 30) {
    notes.push({
      id: 'long-sentence',
      tone: 'warn',
      message: `The longest sentence runs to ${longestSentence} words. Long sentences are hard to skim in a review.`,
    })
  } else if (sentences.length > 0) {
    notes.push({
      id: 'long-sentence',
      tone: 'good',
      message: `No sentence runs past 30 words — the longest is ${longestSentence}.`,
    })
  }

  for (const id of missing) {
    const element = ABSTRACT_ELEMENTS.find((entry) => entry.id === id)
    if (!element) continue
    notes.push({
      id: `missing-${id}`,
      tone: 'warn',
      message: `No sign of ${element.label.toLowerCase()}. ${element.hint}`,
    })
  }

  for (const id of present) {
    const element = ABSTRACT_ELEMENTS.find((entry) => entry.id === id)
    if (!element) continue
    notes.push({
      id: `present-${id}`,
      tone: 'good',
      message: `${element.label} appears to be covered.`,
    })
  }

  if (!/\d/.test(text) && words > 20) {
    notes.push({
      id: 'no-number',
      tone: 'warn',
      message: 'There is no number anywhere in the abstract. One concrete figure makes the result land.',
    })
  }

  if (/\b(we think|maybe|perhaps|probably|might)\b/i.test(text)) {
    notes.push({
      id: 'hedging',
      tone: 'warn',
      message: 'The abstract hedges. State what you found rather than what you might think.',
    })
  }

  const firstPerson = /\b(we|our)\b/i.test(text)
  notes.push({
    id: 'voice',
    tone: 'good',
    message: firstPerson
      ? 'Uses "we" and "our" — the convention most CFP reviewers expect.'
      : 'No first person. Using "we" is clearer than "this paper" when you mean your own team.',
  })

  return {
    words,
    characters,
    sentences: sentences.length,
    limit,
    overBy,
    ratio,
    present,
    missing,
    notes,
    longestSentence,
  }
}

/** The plain-text block a CFP usually wants. */
export function formatAbstract(title: string, body: string, includeTitle = true): string {
  const parts: string[] = []
  if (includeTitle && title.trim()) parts.push(title.trim())
  const text = body.trim()
  if (text) parts.push(text)
  return parts.join('\n\n')
}
