/**
 * SERP text measurement.
 *
 * Google truncates titles and descriptions by pixel width, not by character
 * count, so a "60 character" rule of thumb is only an approximation. The
 * table below holds the Adobe/PostScript advance width of every ASCII glyph
 * in Arial — the metric-compatible face Google uses for SERP text — in
 * 1/1000 of an em. Multiplying the sum by the font size gives the rendered
 * width in pixels.
 *
 * These are the published glyph metrics, not measurements of a live SERP, so
 * the numbers are a close approximation rather than an exact promise. The UI
 * says so.
 */

/** Advance widths in 1/1000 em, from the Arial (Helvetica) AFM metrics. */
const ARIAL_ADVANCE: Record<string, number> = {
  ' ': 278,
  '!': 278,
  '"': 355,
  '#': 556,
  $: 556,
  '%': 889,
  '&': 667,
  "'": 191,
  '(': 333,
  ')': 333,
  '*': 389,
  '+': 584,
  ',': 278,
  '-': 333,
  '.': 278,
  '/': 278,
  '0': 556,
  '1': 556,
  '2': 556,
  '3': 556,
  '4': 556,
  '5': 556,
  '6': 556,
  '7': 556,
  '8': 556,
  '9': 556,
  ':': 278,
  ';': 278,
  '<': 584,
  '=': 584,
  '>': 584,
  '?': 556,
  '@': 1015,
  A: 667,
  B: 667,
  C: 722,
  D: 722,
  E: 667,
  F: 611,
  G: 778,
  H: 722,
  I: 278,
  J: 500,
  K: 667,
  L: 556,
  M: 833,
  N: 722,
  O: 778,
  P: 667,
  Q: 778,
  R: 722,
  S: 667,
  T: 611,
  U: 722,
  V: 667,
  W: 944,
  X: 667,
  Y: 667,
  Z: 611,
  '[': 278,
  '\\': 278,
  ']': 278,
  '^': 469,
  _: 556,
  '`': 333,
  a: 556,
  b: 556,
  c: 500,
  d: 556,
  e: 556,
  f: 278,
  g: 556,
  h: 556,
  i: 222,
  j: 222,
  k: 500,
  l: 222,
  m: 833,
  n: 556,
  o: 556,
  p: 556,
  q: 556,
  r: 333,
  s: 500,
  t: 278,
  u: 556,
  v: 500,
  w: 722,
  x: 500,
  y: 500,
  z: 500,
  '{': 334,
  '|': 260,
  '}': 334,
  '~': 584,
}

/** Average lowercase advance, used for glyphs that are not in the table. */
const FALLBACK_ADVANCE = 556

/** Font size Google renders desktop SERP titles at. */
export const TITLE_FONT_SIZE = 20
/** Font size Google renders desktop SERP descriptions at. */
export const DESCRIPTION_FONT_SIZE = 14

/**
 * Desktop SERP title cut-off in pixels. Google truncates a desktop title
 * once it no longer fits on one line at 20px.
 */
export const TITLE_PIXEL_LIMIT = 600
/** Desktop SERP description cut-off in pixels. */
export const DESCRIPTION_PIXEL_LIMIT = 920

/** Mobile SERP title cut-off in pixels (smaller viewport, same font size). */
export const TITLE_MOBILE_PIXEL_LIMIT = 480

/** Rendered width of `text` in pixels at `fontSize`. */
export function measurePixels(text: string, fontSize: number): number {
  let units = 0
  for (const char of text) {
    units += ARIAL_ADVANCE[char] ?? FALLBACK_ADVANCE
  }
  return (units / 1000) * fontSize
}

/** Round a pixel measurement to one decimal place. */
export function roundPx(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * Cut `text` so that it fits inside `limitPx` pixels, breaking on a word
 * boundary where possible. Returns the visible text and whether anything was
 * removed.
 */
export function truncateToPixels(
  text: string,
  limitPx: number,
  fontSize: number,
): { text: string; truncated: boolean } {
  const clean = text.trim()
  if (measurePixels(clean, fontSize) <= limitPx) return { text: clean, truncated: false }

  const words = clean.split(/\s+/)
  const kept: string[] = []
  for (const word of words) {
    const candidate = kept.length ? `${kept.join(' ')} ${word}` : word
    if (measurePixels(candidate, fontSize) > limitPx) break
    kept.push(word)
  }

  if (kept.length === 0) {
    // A single word longer than the budget: cut by characters.
    let slice = ''
    for (const char of clean) {
      if (measurePixels(slice + char, fontSize) > limitPx) break
      slice += char
    }
    return { text: slice, truncated: true }
  }

  return { text: kept.join(' '), truncated: true }
}

/** Lower-case word tokens, letters and digits only. */
export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
}

/** Lower-case word tokens of at least `minLength` characters. */
export function contentTokens(text: string, minLength = 3): string[] {
  return tokenize(text).filter((token) => token.length >= minLength)
}

/**
 * Similarity of two strings in the range 0–1, based on the Jaccard overlap
 * of their token sets. Used for duplicate detection.
 */
export function tokenSimilarity(a: string, b: string): number {
  const setA = new Set(tokenize(a))
  const setB = new Set(tokenize(b))
  if (setA.size === 0 || setB.size === 0) return 0
  let shared = 0
  for (const token of setA) if (setB.has(token)) shared += 1
  return shared / (setA.size + setB.size - shared)
}

/** True when the phrase appears in the text, ignoring case and word order noise. */
export function containsPhrase(text: string, phrase: string): boolean {
  const needle = tokenize(phrase).join(' ')
  if (!needle) return false
  return tokenize(text).join(' ').includes(needle)
}

/** The zero-based word index at which `phrase` starts, or -1 when absent. */
export function phraseWordIndex(text: string, phrase: string): number {
  const haystack = tokenize(text)
  const needle = tokenize(phrase)
  if (needle.length === 0) return -1
  for (let index = 0; index + needle.length <= haystack.length; index += 1) {
    if (needle.every((token, offset) => haystack[index + offset] === token)) return index
  }
  return -1
}

/** Split a title into segments on the separators publishers normally use. */
export function splitSegments(text: string): string[] {
  return text
    .split(/\s*[|•·—–]\s*|\s+-\s+|\s+–\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
}
