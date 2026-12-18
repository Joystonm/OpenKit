/**
 * CSS selector specificity.
 *
 * The specificity of a selector is three numbers — ids, classes, elements —
 * that the browser compares left to right. This module counts them and
 * explains where each point came from.
 */

export interface Specificity {
  /** Number of id selectors. */
  a: number
  /** Number of class, attribute and pseudo-class selectors. */
  b: number
  /** Number of type selectors and pseudo-elements. */
  c: number
}

export interface SpecificityContribution {
  text: string
  kind: 'id' | 'class' | 'attribute' | 'pseudo-class' | 'pseudo-element' | 'type'
  /** The points this selector contributes, as "a b c". */
  points: Specificity
}

export interface SpecificityResult {
  specificity: Specificity
  /** The specificity as the single number browsers compare. */
  value: number
  contributions: SpecificityContribution[]
  error: string | null
}

const ZERO: Specificity = { a: 0, b: 0, c: 0 }

/** The pseudo-elements defined by CSS, counted as elements. */
const PSEUDO_ELEMENTS = new Set([
  'after',
  'backdrop',
  'before',
  'cue',
  'cue-region',
  'first-letter',
  'first-line',
  'file-selector-button',
  'grammar-error',
  'marker',
  'part',
  'placeholder',
  'selection',
  'slotted',
  'spelling-error',
  'target-text',
])

/** Pseudo-classes whose specificity comes from their arguments. */
const FUNCTIONAL_SELECTORS = new Set(['not', 'is', 'matches', 'any', 'has', 'where'])

function add(a: Specificity, b: Specificity): Specificity {
  return { a: a.a + b.a, b: a.b + b.b, c: a.c + b.c }
}

/** Compare two specificities. Returns 1, -1 or 0. */
export function compareSpecificity(a: Specificity, b: Specificity): number {
  if (a.a !== b.a) return a.a > b.a ? 1 : -1
  if (a.b !== b.b) return a.b > b.b ? 1 : -1
  if (a.c !== b.c) return a.c > b.c ? 1 : -1
  return 0
}

/** Pack specificity into the single number browsers compare. */
export function specificityValue(specificity: Specificity): number {
  return specificity.a * 10000 + specificity.b * 100 + specificity.c
}

/** Render specificity in the usual "a b c" form. */
export function formatSpecificity(specificity: Specificity): string {
  return `${specificity.a} ${specificity.b} ${specificity.c}`
}

/** Read an identifier, allowing escapes and any character except CSS syntax. */
function readIdentifier(source: string, start: number): { name: string; end: number } {
  let i = start
  let name = ''
  while (i < source.length) {
    const ch = source[i]
    if (ch === '\\') {
      name += source[i + 1] ?? ''
      i += 2
      continue
    }
    if (/[-_a-zA-Z0-9 -￿]/.test(ch)) {
      name += ch
      i++
      continue
    }
    break
  }
  return { name, end: i }
}

/** Find the index of the parenthesis that closes the one at `start`. */
function findClosingParen(source: string, start: number): number {
  let depth = 0
  for (let i = start; i < source.length; i++) {
    const ch = source[i]
    if (ch === '"' || ch === "'") {
      const quote = ch
      i++
      while (i < source.length && source[i] !== quote) {
        if (source[i] === '\\') i++
        i++
      }
      continue
    }
    if (ch === '(') depth++
    else if (ch === ')') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/**
 * Compute the specificity of one selector.
 *
 * The selector may contain several comma-separated parts; their specificities
 * are combined by taking the most specific one, which is how a selector list
 * is resolved.
 */
export function computeSpecificity(selector: string): SpecificityResult {
  const contributions: SpecificityContribution[] = []
  const trimmed = selector.trim()

  if (trimmed === '') {
    return { specificity: { ...ZERO }, value: 0, contributions, error: 'The selector is empty.' }
  }

  const parts = splitSelectorList(trimmed)
  let best: Specificity | null = null
  let bestContributions: SpecificityContribution[] = []

  for (const part of parts) {
    const partResult = countCompound(part)
    if (partResult.error) {
      return { specificity: { ...ZERO }, value: 0, contributions, error: partResult.error }
    }
    if (!best || compareSpecificity(partResult.specificity, best) > 0) {
      best = partResult.specificity
      bestContributions = partResult.contributions
    }
  }

  const specificity = best ?? { ...ZERO }
  return {
    specificity,
    value: specificityValue(specificity),
    contributions: bestContributions,
    error: null,
  }
}

/** Split a selector list on top-level commas. */
function splitSelectorList(selector: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i]
    if (ch === '"' || ch === "'") {
      const quote = ch
      current += ch
      i++
      while (i < selector.length && selector[i] !== quote) {
        current += selector[i]
        if (selector[i] === '\\') {
          i++
          current += selector[i] ?? ''
        }
        i++
      }
      current += selector[i] ?? ''
      continue
    }
    if (ch === '(' || ch === '[') depth++
    else if (ch === ')' || ch === ']') depth--
    if (ch === ',' && depth === 0) {
      parts.push(current.trim())
      current = ''
      continue
    }
    current += ch
  }
  parts.push(current.trim())
  return parts.filter((part) => part !== '')
}

interface CountResult {
  specificity: Specificity
  contributions: SpecificityContribution[]
  error: string | null
}

/**
 * Count a selector that may hold several comma-separated parts.
 *
 * The specificity of a list is the specificity of its most specific part.
 */
function countSelectorList(selector: string): CountResult {
  const parts = splitSelectorList(selector.trim())
  let best: Specificity | null = null
  let bestContributions: SpecificityContribution[] = []

  for (const part of parts) {
    const result = countCompound(part)
    if (result.error) return result
    if (!best || compareSpecificity(result.specificity, best) > 0) {
      best = result.specificity
      bestContributions = result.contributions
    }
  }

  return {
    specificity: best ?? { ...ZERO },
    contributions: bestContributions,
    error: null,
  }
}

/** Count the specificity of a single selector part. */
function countCompound(selector: string): CountResult {
  const contributions: SpecificityContribution[] = []
  let total: Specificity = { ...ZERO }
  let i = 0

  while (i < selector.length) {
    const ch = selector[i]

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '>' || ch === '+' || ch === '~' || ch === ',') {
      i++
      continue
    }

    if (ch === '*') {
      i++
      continue
    }

    if (ch === '&') {
      i++
      continue
    }

    if (ch === '#') {
      const { name, end } = readIdentifier(selector, i + 1)
      if (name === '') {
        return { specificity: total, contributions, error: 'An id selector has no name.' }
      }
      contributions.push({
        text: `#${name}`,
        kind: 'id',
        points: { a: 1, b: 0, c: 0 },
      })
      total = add(total, { a: 1, b: 0, c: 0 })
      i = end
      continue
    }

    if (ch === '.') {
      const { name, end } = readIdentifier(selector, i + 1)
      if (name === '') {
        return { specificity: total, contributions, error: 'A class selector has no name.' }
      }
      contributions.push({
        text: `.${name}`,
        kind: 'class',
        points: { a: 0, b: 1, c: 0 },
      })
      total = add(total, { a: 0, b: 1, c: 0 })
      i = end
      continue
    }

    if (ch === '[') {
      const close = selector.indexOf(']', i)
      if (close === -1) {
        return { specificity: total, contributions, error: 'An attribute selector is not closed.' }
      }
      const text = selector.slice(i, close + 1)
      contributions.push({ text, kind: 'attribute', points: { a: 0, b: 1, c: 0 } })
      total = add(total, { a: 0, b: 1, c: 0 })
      i = close + 1
      continue
    }

    if (ch === ':') {
      let cursor = i + 1
      let pseudoElement = false
      if (selector[cursor] === ':') {
        pseudoElement = true
        cursor++
      }
      const { name, end } = readIdentifier(selector, cursor)
      if (name === '') {
        return { specificity: total, contributions, error: 'A pseudo selector has no name.' }
      }
      let next = end
      if (selector[next] === '(') {
        const close = findClosingParen(selector, next)
        if (close === -1) {
          return { specificity: total, contributions, error: `The arguments of :${name} are not closed.` }
        }
        const argument = selector.slice(next + 1, close)
        next = close + 1

        if (FUNCTIONAL_SELECTORS.has(name.toLowerCase())) {
          if (name.toLowerCase() === 'where') {
            // :where() always contributes nothing.
            contributions.push({
              text: `:${name}(${argument})`,
              kind: 'pseudo-class',
              points: { ...ZERO },
            })
          } else {
            const inner = countSelectorList(argument)
            if (inner.error) {
              return { specificity: total, contributions, error: inner.error }
            }
            contributions.push({
              text: `:${name}(${argument})`,
              kind: 'pseudo-class',
              points: inner.specificity,
            })
            total = add(total, inner.specificity)
          }
        } else {
          // Any other functional pseudo-class counts as a class.
          contributions.push({
            text: `:${name}(…)`,
            kind: 'pseudo-class',
            points: { a: 0, b: 1, c: 0 },
          })
          total = add(total, { a: 0, b: 1, c: 0 })
        }
      } else {
        if (pseudoElement || PSEUDO_ELEMENTS.has(name.toLowerCase())) {
          contributions.push({
            text: `${pseudoElement ? '::' : ':'}${name}`,
            kind: 'pseudo-element',
            points: { a: 0, b: 0, c: 1 },
          })
          total = add(total, { a: 0, b: 0, c: 1 })
        } else {
          contributions.push({
            text: `:${name}`,
            kind: 'pseudo-class',
            points: { a: 0, b: 1, c: 0 },
          })
          total = add(total, { a: 0, b: 1, c: 0 })
        }
      }
      i = next
      continue
    }

    // Anything else is a type selector.
    const { name, end } = readIdentifier(selector, i)
    if (name === '') {
      return {
        specificity: total,
        contributions,
        error: `Unexpected character "${ch}" in the selector.`,
      }
    }
    contributions.push({ text: name, kind: 'type', points: { a: 0, b: 0, c: 1 } })
    total = add(total, { a: 0, b: 0, c: 1 })
    i = end
  }

  return { specificity: total, contributions, error: null }
}

/**
 * Decide which of two selectors wins when both match the same element.
 *
 * The more specific selector wins; on a tie the one that comes later in the
 * stylesheet wins, so the order of the arguments decides.
 */
export function explainWinner(
  first: SpecificityResult,
  second: SpecificityResult,
): string {
  const result = compareSpecificity(first.specificity, second.specificity)
  if (result > 0) {
    return `The first selector wins — ${formatSpecificity(first.specificity)} beats ${formatSpecificity(second.specificity)}.`
  }
  if (result < 0) {
    return `The second selector wins — ${formatSpecificity(second.specificity)} beats ${formatSpecificity(first.specificity)}.`
  }
  return `Both selectors have the same specificity (${formatSpecificity(first.specificity)}), so the one that appears later in the stylesheet wins.`
}
