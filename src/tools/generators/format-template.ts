/**
 * A tiny template engine for patterned identifiers.
 *
 * Placeholders:
 *
 * - `A` — an uppercase letter
 * - `a` — a lowercase letter
 * - `N` — a digit
 * - `#` — a digit or a letter
 * - `X` — the same as `#`
 *
 * A placeholder is filled in when it stands on its own between separators (or
 * at the start or the end of the pattern), or when it appears in a run of two
 * or more identical characters. That keeps literal words such as `SN` or `TN`
 * readable while `AAAA` and `NNNN` still fill in. A backslash escapes the
 * next character and makes it literal.
 *
 * A run of `X` or `#` placeholders is given one shared character, which is how
 * several real serial formats work.
 */

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LOWER = 'abcdefghijklmnopqrstuvwxyz'
const DIGITS = '0123456789'
const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** Every character that can stand for a random value. */
const PLACEHOLDERS = 'AaNX#'

/** The hint shown next to every pattern field. */
export const TEMPLATE_HINT =
  'A = letter, N = digit, X = letter or digit. Placeholders fill in when they stand alone ' +
  'between dashes or run in pairs or more, so SN stays SN. Put a backslash before a ' +
  'character to keep it literal.'

/** A source of randomness with the API this engine needs. */
export interface TemplateRandom {
  int(max: number): number
}

/** Is this one of the placeholder characters? */
function isPlaceholder(char: string | undefined): boolean {
  return char !== undefined && PLACEHOLDERS.includes(char)
}

/** A separator is anything that is not a letter or a digit. */
function isSeparator(char: string | undefined): boolean {
  return char !== undefined && !/[A-Za-z0-9]/.test(char)
}

/** The length of the run of identical characters starting at `index`. */
function identicalRunLength(template: string, index: number): number {
  let length = 0
  while (index + length < template.length && template[index + length] === template[index]) {
    length++
  }
  return length
}

/** The length of the run of `X`/`#` placeholders starting at `index`. */
function runLength(template: string, index: number): number {
  let length = 0
  while (index + length < template.length) {
    const char = template[index + length]
    if (char !== 'X' && char !== '#') break
    length++
  }
  return length
}

/**
 * Should this isolated placeholder character be filled in?
 *
 * Only when it stands alone — bounded by separators, or by the start and the
 * end of the pattern.
 */
function isStandalone(template: string, index: number): boolean {
  return isSeparator(template[index - 1]) && isSeparator(template[index + 1])
}

/** The pool of characters a placeholder draws from. */
function poolFor(char: string): string {
  if (char === 'A') return UPPER
  if (char === 'a') return LOWER
  if (char === 'N') return DIGITS
  return ALNUM
}

/**
 * List the placeholders a template actually fills in.
 *
 * Each entry is the placeholder character for one random character, so a run
 * of `XXXX` contributes a single `X` because the run shares one character.
 */
export function activePlaceholders(template: string): string[] {
  const active: string[] = []
  let i = 0

  while (i < template.length) {
    const char = template[i]

    if (char === '\\') {
      i += 2
      continue
    }

    if (char === 'X' || char === '#') {
      const run = runLength(template, i)
      if (run > 1) {
        active.push('X')
        i += run
        continue
      }
      if (isStandalone(template, i)) {
        active.push('X')
        i += 1
        continue
      }
      i += 1
      continue
    }

    if (char === 'A' || char === 'a' || char === 'N') {
      const run = identicalRunLength(template, i)
      if (run > 1) {
        for (let k = 0; k < run; k++) active.push(char)
        i += run
        continue
      }
      if (isStandalone(template, i)) {
        active.push(char)
        i += 1
        continue
      }
      i += 1
      continue
    }

    i += 1
  }

  return active
}

/**
 * Fill a template with random characters.
 *
 * @param template The pattern to fill.
 * @param random The randomness source.
 */
export function fillTemplate(template: string, random: TemplateRandom): string {
  let out = ''
  let i = 0

  while (i < template.length) {
    const char = template[i]

    if (char === '\\') {
      const escaped = template[i + 1]
      if (escaped !== undefined) out += escaped
      i += 2
      continue
    }

    if (char === 'X' || char === '#') {
      const run = runLength(template, i)
      if (run > 1) {
        out += ALNUM[random.int(ALNUM.length)].repeat(run)
        i += run
        continue
      }
      if (isStandalone(template, i)) {
        out += ALNUM[random.int(ALNUM.length)]
        i += 1
        continue
      }
      out += char
      i += 1
      continue
    }

    if (char === 'A' || char === 'a' || char === 'N') {
      const run = identicalRunLength(template, i)
      const pool = poolFor(char)
      if (run > 1) {
        for (let k = 0; k < run; k++) out += pool[random.int(pool.length)]
        i += run
        continue
      }
      if (isStandalone(template, i)) {
        out += pool[random.int(pool.length)]
        i += 1
        continue
      }
      out += char
      i += 1
      continue
    }

    out += char
    i += 1
  }

  return out
}

/**
 * Count the placeholders in a template — the number of random characters it
 * consumes.
 */
export function countPlaceholders(template: string): number {
  return activePlaceholders(template).length
}

/**
 * Estimate how many bits of randomness a filled template carries.
 *
 * Each random character contributes the log base 2 of the size of the pool it
 * was drawn from.
 */
export function templateEntropyBits(template: string): number {
  return activePlaceholders(template).reduce(
    (total, placeholder) => total + Math.log2(poolFor(placeholder).length),
    0,
  )
}

/**
 * Escape a literal string so the engine copies it through unchanged.
 *
 * Used for the prefixes a user types in, which must never be mistaken for
 * placeholders.
 */
export function escapeTemplate(text: string): string {
  let out = ''
  for (const char of text) {
    if (char === '\\' || isPlaceholder(char)) out += '\\'
    out += char
  }
  return out
}
