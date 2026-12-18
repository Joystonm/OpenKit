import { INTENT_PAGE_FORMAT, INTENT_SIGNALS } from './seo-data'
import type { SearchIntent } from './seo-data'
import { tokenize } from './text-measure'

/**
 * Search intent classification.
 *
 * The classifier looks for the modifier patterns people actually put in
 * queries — "best", "how to", "buy", "login" — and adds up their weights per
 * intent. The weights are this tool's own judgement. It is not a model of
 * what a search engine infers; it is a transparent checklist of the signals
 * that fired, so you can see why a query landed where it did.
 */

export interface FiredSignal {
  pattern: string
  intent: SearchIntent
  weight: number
  label: string
  /** The exact text in the query that matched. */
  matched: string
}

export interface IntentResult {
  query: string
  /** The winning intent, or null when nothing scored strongly. */
  intent: SearchIntent | null
  /** The runner-up intent, when there is one. */
  secondary: SearchIntent | null
  scores: Record<SearchIntent, number>
  signals: FiredSignal[]
  /** A 0–1 confidence based on how far ahead the winner is. */
  confidence: number
  recommendedFormat: string
  notes: string[]
}

const INTENTS: SearchIntent[] = ['informational', 'navigational', 'commercial', 'transactional']

/** Classify a keyword or headline. */
export function classifyIntent(query: string): IntentResult {
  const clean = query.trim()
  const lower = clean.toLowerCase()
  const scores: Record<SearchIntent, number> = {
    informational: 0,
    navigational: 0,
    commercial: 0,
    transactional: 0,
  }
  const signals: FiredSignal[] = []

  for (const signal of INTENT_SIGNALS) {
    const regex = new RegExp(signal.pattern, 'i')
    const match = lower.match(regex)
    if (!match) continue
    scores[signal.intent] += signal.weight
    signals.push({
      pattern: signal.pattern,
      intent: signal.intent,
      weight: signal.weight,
      label: signal.label,
      matched: match[0],
    })
  }

  const ranked = INTENTS.map((intent) => ({ intent, score: scores[intent] })).sort(
    (a, b) => b.score - a.score,
  )
  const top = ranked[0]
  const runnerUp = ranked[1]

  const notes: string[] = []
  let intent: SearchIntent | null = null
  let secondary: SearchIntent | null = null
  let confidence = 0

  if (clean.length === 0) {
    notes.push('Type a keyword or headline to classify it.')
  } else if (top.score === 0) {
    notes.push(
      'None of the modifier patterns matched, so the intent is unclear. Add a qualifier such as "how to", "best", "buy" or "login" to sharpen it.',
    )
  } else {
    intent = top.intent
    confidence = top.score === 0 ? 0 : Math.min(1, top.score / (top.score + runnerUp.score + 1))
    if (runnerUp.score > 0 && top.score - runnerUp.score <= 1) {
      secondary = runnerUp.intent
      notes.push(
        `The top two intents are close (${top.score} against ${runnerUp.score}), so this query mixes ${top.intent} and ${runnerUp.intent}.`,
      )
    }
    if (signals.length === 1 && top.score <= 2) {
      notes.push('Only one weak signal matched — treat this as a starting point, not a verdict.')
    }
  }

  return {
    query: clean,
    intent,
    secondary,
    scores,
    signals: signals.sort((a, b) => b.weight - a.weight),
    confidence,
    recommendedFormat: intent ? INTENT_PAGE_FORMAT[intent] : 'Decide the format from the page you are building.',
    notes,
  }
}

/** A short label for an intent. */
export function intentLabel(intent: SearchIntent | null): string {
  if (!intent) return 'Unclear'
  return intent.charAt(0).toUpperCase() + intent.slice(1)
}

/** The words in a query, for display. */
export function queryWords(query: string): string[] {
  return tokenize(query)
}
