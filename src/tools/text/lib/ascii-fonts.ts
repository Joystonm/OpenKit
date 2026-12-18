/**
 * ASCII banner fonts.
 *
 * A single 5-row glyph set is drawn out below. Three styles are produced from
 * it: solid blocks, a slanted version (each row shifted to the right as it
 * goes up) and a shadow version (each lit pixel echoed down and to the right).
 */

export type BannerStyle = 'block' | 'slant' | 'shadow'

export const BANNER_STYLES: Array<{ value: BannerStyle; label: string; hint: string }> = [
  { value: 'block', label: 'Block', hint: 'Solid blocks — the classic look' },
  { value: 'slant', label: 'Slanted', hint: 'Italic lean, one row at a time' },
  { value: 'shadow', label: 'Shadow', hint: 'A dim pixel behind every block' },
]

interface Glyph {
  rows: string[]
}

/**
 * The glyph set: five rows tall, drawn with `#` for "on" and `.` for "off".
 * The width of each glyph is whatever the widest row needs.
 */
const GLYPHS: Record<string, Glyph> = {
  A: { rows: ['.##.', '#..#', '####', '#..#', '#..#'] },
  B: { rows: ['###.', '#..#', '###.', '#..#', '###.'] },
  C: { rows: ['.###', '#...', '#...', '#...', '.###'] },
  D: { rows: ['###.', '#..#', '#..#', '#..#', '###.'] },
  E: { rows: ['####', '#...', '###.', '#...', '####'] },
  F: { rows: ['####', '#...', '###.', '#...', '#...'] },
  G: { rows: ['.###', '#...', '#.##', '#..#', '.###'] },
  H: { rows: ['#..#', '#..#', '####', '#..#', '#..#'] },
  I: { rows: ['###', '.#.', '.#.', '.#.', '###'] },
  J: { rows: ['..##', '...#', '...#', '#..#', '.##.'] },
  K: { rows: ['#..#', '#.#.', '##..', '#.#.', '#..#'] },
  L: { rows: ['#...', '#...', '#...', '#...', '####'] },
  M: { rows: ['#...#', '##.##', '#.#.#', '#...#', '#...#'] },
  N: { rows: ['#..#', '##.#', '#.##', '#..#', '#..#'] },
  O: { rows: ['.##.', '#..#', '#..#', '#..#', '.##.'] },
  P: { rows: ['###.', '#..#', '###.', '#...', '#...'] },
  Q: { rows: ['.##.', '#..#', '#..#', '#.#.', '.#.#'] },
  R: { rows: ['###.', '#..#', '###.', '#.#.', '#..#'] },
  S: { rows: ['.###', '#...', '.##.', '...#', '###.'] },
  T: { rows: ['#####', '..#..', '..#..', '..#..', '..#..'] },
  U: { rows: ['#..#', '#..#', '#..#', '#..#', '.##.'] },
  V: { rows: ['#...#', '#...#', '#...#', '.#.#.', '..#..'] },
  W: { rows: ['#...#', '#...#', '#.#.#', '##.##', '#...#'] },
  X: { rows: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'] },
  Y: { rows: ['#...#', '.#.#.', '..#..', '..#..', '..#..'] },
  Z: { rows: ['####', '...#', '.##.', '#...', '####'] },
  '0': { rows: ['.##.', '#..#', '#.##', '##.#', '.##.'] },
  '1': { rows: ['.#.', '##.', '.#.', '.#.', '###'] },
  '2': { rows: ['.##.', '#..#', '..#.', '.#..', '####'] },
  '3': { rows: ['###.', '...#', '.##.', '...#', '###.'] },
  '4': { rows: ['#..#', '#..#', '####', '...#', '...#'] },
  '5': { rows: ['####', '#...', '###.', '...#', '###.'] },
  '6': { rows: ['.##.', '#...', '###.', '#..#', '.##.'] },
  '7': { rows: ['####', '...#', '..#.', '.#..', '.#..'] },
  '8': { rows: ['.##.', '#..#', '.##.', '#..#', '.##.'] },
  '9': { rows: ['.##.', '#..#', '.###', '...#', '.##.'] },
  ' ': { rows: ['...', '...', '...', '...', '...'] },
  '.': { rows: ['..', '..', '..', '..', '#.'] },
  ',': { rows: ['..', '..', '..', '#.', '#.'] },
  '!': { rows: ['#', '#', '#', '..', '#'] },
  '?': { rows: ['.##', '##.', '..#', '...', '..#'] },
  ':': { rows: ['#', '..', '..', '..', '#'] },
  '-': { rows: ['..', '..', '##', '..', '..'] },
  '_': { rows: ['..', '..', '..', '..', '##'] },
  '+': { rows: ['.#.', '###', '.#.', '...', '...'] },
  '/': { rows: ['..#', '..#', '.#.', '#..', '#..'] },
  '=': { rows: ['...', '###', '...', '###', '...'] },
  '*': { rows: ['#.#', '.#.', '###', '.#.', '#.#'] },
  '#': { rows: ['#.#', '###', '#.#', '###', '#.#'] },
  '(': { rows: ['..#', '.#.', '.#.', '.#.', '..#'] },
  ')': { rows: ['#..', '.#.', '.#.', '.#.', '#..'] },
  '[': { rows: ['##', '#.', '#.', '#.', '##'] },
  ']': { rows: ['##', '.#', '.#', '.#', '##'] },
  '{': { rows: ['.##', '..#', '.#.', '..#', '.##'] },
  '}': { rows: ['##.', '#..', '.#.', '#..', '##.'] },
  '<': { rows: ['..#', '.#.', '#..', '.#.', '..#'] },
  '>': { rows: ['#..', '.#.', '..#', '.#.', '#..'] },
  "'": { rows: ['#', '#', '..', '..', '..'] },
  '"': { rows: ['#.#', '#.#', '...', '...', '...'] },
  '@': { rows: ['.##.', '#..#', '#.##', '#...', '.###'] },
  '%': { rows: ['##.#', '##.#', '..#.', '#..#', '#.##'] },
  '&': { rows: ['.#.', '#.#', '.#.', '#.#', '.##'] },
  '$': { rows: ['.###', '##..', '.##.', '..##', '###.'] },
  '|': { rows: ['#', '#', '#', '#', '#'] },
  '\\': { rows: ['#..', '#..', '.#.', '..#', '..#'] },
  '~': { rows: ['...', '.##', '##.', '...', '...'] },
  '^': { rows: ['.#.', '#.#', '...', '...', '...'] },
  '`': { rows: ['#', '.', '..', '..', '..'] },
}

/** The glyph used for a character the font does not have. */
const FALLBACK: Glyph = { rows: ['####', '#..#', '#..#', '#..#', '####'] }

export const BANNER_HEIGHT = 5

export interface BannerOptions {
  style: BannerStyle
  /** The character used for a lit pixel. */
  onChar: string
  /** The character used for an unlit pixel. */
  offChar: string
  /** The character used for the shadow pixels (shadow style). */
  shadowChar: string
  /** Insert a blank column between letters. */
  letterSpacing: number
}

/** The default options. */
export const DEFAULT_BANNER_OPTIONS: BannerOptions = {
  style: 'block',
  onChar: '#',
  offChar: ' ',
  shadowChar: '.',
  letterSpacing: 1,
}

/** The glyph for a character (upper-cased, with a fallback). */
export function glyphFor(char: string): Glyph {
  return GLYPHS[char.toUpperCase()] ?? FALLBACK
}

/** The width in characters of a rendered banner. */
export function bannerWidth(text: string, options: BannerOptions = DEFAULT_BANNER_OPTIONS): number {
  const letters = [...text]
  if (!letters.length) return 0
  let width = 0
  for (const [index, letter] of letters.entries()) {
    const glyph = glyphFor(letter)
    width += glyph.rows[0].length
    if (index < letters.length - 1) width += options.letterSpacing
  }
  if (options.style === 'shadow') width += 1
  return width
}

/**
 * Draw a banner.
 *
 * The result is an array of lines, all the same width, ready to be copied or
 * downloaded as a `.txt` file.
 */
export function renderBanner(
  text: string,
  options: BannerOptions = DEFAULT_BANNER_OPTIONS,
): string[] {
  const letters = [...text]
  if (!letters.length) return []

  const glyphs = letters.map(glyphFor)
  const width = bannerWidth(text, options)
  const canvas: string[][] = Array.from({ length: BANNER_HEIGHT }, () =>
    Array.from({ length: width }, () => options.offChar),
  )

  let cursor = 0
  glyphs.forEach((glyph) => {
    const glyphWidth = glyph.rows[0].length

    glyph.rows.forEach((row, rowIndex) => {
      for (let column = 0; column < row.length; column += 1) {
        if (row[column] !== '#') continue
        const x = cursor + column
        const y = rowIndex
        if (x >= width || y >= BANNER_HEIGHT) continue

        if (options.style === 'slant') {
          // Lean to the right: the higher the row, the further it shifts.
          const shift = BANNER_HEIGHT - 1 - rowIndex
          const target = x + shift
          if (target < width) canvas[y][target] = options.onChar
        } else if (options.style === 'shadow') {
          canvas[y][x] = options.onChar
          if (y + 1 < BANNER_HEIGHT && x + 1 < width) {
            canvas[y + 1][x + 1] = options.shadowChar
          }
        } else {
          canvas[y][x] = options.onChar
        }
      }
    })

    cursor += glyphWidth + options.letterSpacing
  })

  return canvas.map((row) => row.join('').replace(/\s+$/, ''))
}

/** The characters this font can draw. */
export function supportedCharacters(): string {
  return Object.keys(GLYPHS).join('')
}
