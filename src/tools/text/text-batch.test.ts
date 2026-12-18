import { describe, expect, it } from 'vitest'
import {
  UNICODE_STYLES,
  applyUnicodeStyle,
  countChanged,
  removeUnicodeStyle,
  stripToPlain,
  type UnicodeStyle,
} from './lib/unicode-styles'
import {
  BANNER_STYLES,
  DEFAULT_BANNER_OPTIONS,
  bannerWidth,
  renderBanner,
  supportedCharacters,
} from './lib/ascii-fonts'

describe('the Unicode text styles', () => {
  it('offers eighteen styles', () => {
    expect(UNICODE_STYLES).toHaveLength(18)
  })

  it('gives every style a value, a label and a hint', () => {
    for (const style of UNICODE_STYLES) {
      expect(style.value).toBeTruthy()
      expect(style.label).toBeTruthy()
      expect(style.hint).toBeTruthy()
    }
  })

  it('boldens text with real Unicode characters', () => {
    const bold = applyUnicodeStyle('Hi', 'bold')
    expect(bold).not.toBe('Hi')
    expect(bold.length).toBeGreaterThan(2)
    // The bold mathematical characters, not a markup tag.
    expect(bold).not.toContain('**')
  })

  it('turns text upside down and reverses it', () => {
    const flipped = applyUnicodeStyle('abc', 'upsideDown')
    expect(flipped).not.toBe('abc')
    expect(flipped.length).toBe(3)
  })

  it('leaves characters it has no glyph for alone', () => {
    // The bold table has no glyph for the euro sign, so it passes through.
    expect(applyUnicodeStyle('€', 'bold')).toBe('€')
  })

  it('removes the styling again', () => {
    for (const style of ['bold', 'italic', 'monospace', 'circled'] as UnicodeStyle[]) {
      const styled = applyUnicodeStyle('Hello', style)
      const plain = removeUnicodeStyle(styled, style)
      expect(plain.replace(/\s/g, ''), `style "${style}" did not round-trip`).toBe('Hello')
    }
  })

  it('counts how many characters the style changed', () => {
    expect(countChanged('abc', 'bold')).toBe(3)
    expect(countChanged('', 'bold')).toBe(0)
  })

  it('strips styling down to plain characters', () => {
    const plain = stripToPlain(applyUnicodeStyle('Hi there', 'bold'))
    expect(plain).toBe('Hi there')
  })

  it('strips the other styles back to plain as well', () => {
    expect(stripToPlain(applyUnicodeStyle('Hello', 'italic'))).toBe('Hello')
    expect(stripToPlain(applyUnicodeStyle('Hello', 'monospace'))).toBe('Hello')
    expect(stripToPlain(applyUnicodeStyle('Hello', 'circled'))).toBe('Hello')
    expect(stripToPlain(applyUnicodeStyle('Hello', 'strikethrough'))).toBe('Hello')
    expect(stripToPlain(applyUnicodeStyle('Hello', 'underline'))).toBe('Hello')
  })

  it('leaves ordinary text untouched', () => {
    expect(stripToPlain('plain text 123')).toBe('plain text 123')
  })

  it('styles the text but keeps the spacing', () => {
    const styled = applyUnicodeStyle('plain text 123', 'bold')
    expect(styled).not.toContain('plain text 123')
    expect(styled).toContain(' ')
    // The mathematical characters are astral, so count code points.
    expect([...styled].length).toBe('plain text 123'.length)
  })
})

describe('the ASCII banner', () => {
  it('draws a banner with the right number of rows', () => {
    const banner = renderBanner('HI', DEFAULT_BANNER_OPTIONS)
    expect(banner.length).toBeGreaterThan(3)
    expect(banner[0].length).toBe(bannerWidth('HI', DEFAULT_BANNER_OPTIONS))
  })

  it('returns nothing for an empty string', () => {
    expect(renderBanner('', DEFAULT_BANNER_OPTIONS)).toEqual([])
  })

  it('keeps the width growing with the text', () => {
    expect(bannerWidth('ABC', DEFAULT_BANNER_OPTIONS)).toBeGreaterThan(
      bannerWidth('A', DEFAULT_BANNER_OPTIONS),
    )
  })

  it('leaves room for the letter spacing', () => {
    const tight = bannerWidth('AB', { ...DEFAULT_BANNER_OPTIONS, letterSpacing: 0 })
    const loose = bannerWidth('AB', { ...DEFAULT_BANNER_OPTIONS, letterSpacing: 3 })
    expect(loose).toBeGreaterThan(tight)
  })

  it('draws a different picture for each style', () => {
    const styles = BANNER_STYLES.map((style) => style.value)
    const pictures = styles.map((style) =>
      renderBanner('AB', { ...DEFAULT_BANNER_OPTIONS, style }).join('\n'),
    )
    expect(new Set(pictures).size).toBe(styles.length)
  })

  it('uses a different character for the blocks', () => {
    const banner = renderBanner('A', { ...DEFAULT_BANNER_OPTIONS, onChar: '*' })
    expect(banner.join('')).toContain('*')
    expect(banner.join('')).not.toContain('#')
  })

  it('lists the characters it has a glyph for', () => {
    const known = supportedCharacters()
    expect(known).toContain('A')
    expect(known).toContain('0')
  })
})
