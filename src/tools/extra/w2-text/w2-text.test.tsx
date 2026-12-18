import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ICONS } from '@/components/icons'
import { CATEGORY_BY_ID } from '@/data/categories'
import {
  anagramSignature,
  areAnagrams,
  base64ToBytes,
  bytesToBase64,
  characterFromCodePoint,
  comparePhrases,
  decodeBase64,
  decodeHtmlEntities,
  describeCharacter,
  encodeBase64,
  encodeHtmlEntities,
  escapeJsonString,
  findAnagramGroups,
  letterFrequency,
  parseCodePoint,
  percentDecode,
  percentEncodeComponent,
  pickRandomLines,
  rotN,
  rotNDecode,
  toJsonStringLiteral,
  unescapeJsonString,
  wrapText,
} from './lib'
import { w2TextTools } from './index'

describe('ROT-N cipher', () => {
  it('rotates letters and leaves everything else alone', () => {
    expect(rotN('Hello, World!', 13)).toBe('Uryyb, Jbeyq!')
    expect(rotN('abc XYZ 123', 1)).toBe('bcd YZA 123')
  })

  it('round-trips a rotation', () => {
    expect(rotNDecode(rotN('attack at dawn', 7), 7)).toBe('attack at dawn')
  })
})

describe('URL percent-encoding', () => {
  it('escapes reserved characters in a component', () => {
    expect(percentEncodeComponent('a b&c=d?')).toBe('a%20b%26c%3Dd%3F')
  })

  it('decodes escapes back to the original text', () => {
    expect(percentDecode('a%20b%26c%3Dd')).toBe('a b&c=d')
  })

  it('leaves malformed escapes untouched', () => {
    expect(percentDecode('100% sure %zz here')).toBe('100% sure %zz here')
  })
})

describe('HTML entities', () => {
  it('encodes the markup characters with named entities', () => {
    expect(encodeHtmlEntities('Tom & Jerry <b>', 'named')).toBe('Tom &amp; Jerry &lt;b&gt;')
  })

  it('encodes with numeric and hexadecimal references', () => {
    expect(encodeHtmlEntities('&é', 'numeric')).toBe('&#38;&#233;')
    expect(encodeHtmlEntities('&é', 'hex')).toBe('&#x26;&#xE9;')
  })

  it('decodes named, decimal and hexadecimal entities', () => {
    expect(decodeHtmlEntities('&amp; &#39; &#x26;')).toBe('& \' &')
  })
})

describe('JSON string escaping', () => {
  it('escapes quotes, backslashes and control characters', () => {
    expect(escapeJsonString('a "b"\\c\nd')).toBe('a \\"b\\"\\\\c\\nd')
  })

  it('wraps the escaped text in quotes', () => {
    expect(toJsonStringLiteral('hi')).toBe('"hi"')
  })

  it('unescapes a quoted literal, including surrogate pairs', () => {
    expect(unescapeJsonString('"line\\nbreak"')).toBe('line\nbreak')
    expect(unescapeJsonString('"\\ud83d\\ude00"')).toBe('😀')
  })
})

describe('Base64', () => {
  it('encodes and decodes ASCII', () => {
    expect(encodeBase64('Hello, world!')).toBe('SGVsbG8sIHdvcmxkIQ==')
    expect(decodeBase64('SGVsbG8sIHdvcmxkIQ==')).toBe('Hello, world!')
  })

  it('is Unicode safe', () => {
    const encoded = encodeBase64('héllo 😀')
    expect(decodeBase64(encoded)).toBe('héllo 😀')
  })

  it('produces the URL-safe alphabet', () => {
    const bytes = new Uint8Array([251, 255, 190])
    expect(bytesToBase64(bytes, true)).not.toContain('+')
    expect(bytesToBase64(bytes, true)).not.toContain('/')
  })

  it('rejects invalid Base64', () => {
    expect(() => base64ToBytes('not base64!!')).toThrow()
  })
})

describe('random line picker', () => {
  const lines = ['alpha', 'bravo', 'charlie', 'delta', 'echo']

  it('never repeats a line when replacement is off', () => {
    const picked = pickRandomLines(lines, 3, true)
    expect(picked).toHaveLength(3)
    expect(new Set(picked).size).toBe(3)
  })

  it('caps the result at the number of available lines', () => {
    expect(pickRandomLines(lines, 10, true)).toHaveLength(lines.length)
  })

  it('skips blank lines', () => {
    expect(pickRandomLines(['a', '', '  ', 'b'], 4, true).sort()).toEqual(['a', 'b'])
  })
})

describe('character code lookup', () => {
  it('describes a character in every base', () => {
    const info = describeCharacter('A')
    expect(info.codePoint).toBe(65)
    expect(info.unicode).toBe('U+0041')
    expect(info.hex).toBe('0x41')
    expect(info.decimal).toBe(65)
    expect(info.binary).toBe('01000001')
  })

  it('handles characters outside the BMP', () => {
    expect(describeCharacter('😀').codePoint).toBe(128512)
  })

  it('parses code points written in several notations', () => {
    expect(parseCodePoint('65')).toBe(65)
    expect(parseCodePoint('0x41')).toBe(65)
    expect(parseCodePoint('U+0041')).toBe(65)
    expect(parseCodePoint('&#x41;')).toBe(65)
  })

  it('reverse-looks a code point up and rejects invalid ones', () => {
    expect(characterFromCodePoint(65)).toBe('A')
    expect(characterFromCodePoint(0xd800)).toBeNull()
    expect(characterFromCodePoint(0x110000)).toBeNull()
  })
})

describe('line wrapper', () => {
  it('wraps on word boundaries', () => {
    expect(wrapText('one two three four', { width: 9 })).toBe('one two\nthree\nfour')
  })

  it('breaks mid-word when asked to', () => {
    expect(wrapText('abcdefghij', { width: 4, breakOnWords: false })).toBe('abcd\nefgh\nij')
  })

  it('keeps existing line breaks when preserving them', () => {
    expect(wrapText('one two\nthree four', { width: 7, preserveNewlines: true })).toBe(
      'one two\nthree\nfour',
    )
  })

  it('re-flows the text when preserving them is off', () => {
    expect(wrapText('one two\nthree four', { width: 7, preserveNewlines: false })).toBe(
      'one two\nthree\nfour',
    )
  })
})

describe('anagrams', () => {
  it('signs words by their sorted letters', () => {
    expect(anagramSignature('Listen!')).toBe(anagramSignature('silent'))
  })

  it('groups words that are anagrams of each other', () => {
    const groups = findAnagramGroups(['listen', 'silent', 'enlist', 'google', 'fiddle'], 3)
    expect(groups).toHaveLength(1)
    expect(groups[0].sort()).toEqual(['enlist', 'listen', 'silent'])
  })

  it('compares two phrases letter by letter', () => {
    expect(areAnagrams('Listen', 'Silent')).toBe(true)
    expect(areAnagrams('Listen', 'Enlist')).toBe(true)
    expect(areAnagrams('Listen', 'Listen!')).toBe(true)
    expect(areAnagrams('Listen', 'Quiet')).toBe(false)
  })

  it('reports the letters that differ between two phrases', () => {
    const result = comparePhrases('Listen', 'Quiet')
    expect(result.areAnagrams).toBe(false)
    expect(result.onlyInFirst.join('')).toBe('lns')
    expect(result.onlyInSecond.join('')).toBe('qu')
  })
})

describe('letter frequency', () => {
  it('counts letters case-insensitively and sorts by count', () => {
    const rows = letterFrequency('Hello hello')
    expect(rows[0]).toEqual({ letter: 'L', count: 4, percentage: 40 })
    expect(rows.find((row) => row.letter === 'H')?.count).toBe(2)
    expect(rows).toHaveLength(26)
  })

  it('ignores characters outside A-Z', () => {
    const rows = letterFrequency('a1 b2!')
    const total = rows.reduce((sum, row) => sum + row.count, 0)
    expect(total).toBe(2)
  })
})

describe('the controls are wired to the state', () => {
  async function mount(id: string) {
    const tool = w2TextTools.find((entry) => entry.id === id)
    expect(tool, id).toBeDefined()
    const { default: Component } = await tool!.load()
    const view = render(<Component tool={tool!} params={new URLSearchParams()} />)
    const output = () => view.container.querySelector('pre')?.textContent
    return { tool: tool!, output }
  }

  it('re-rotates when the rotation field changes', async () => {
    const { output } = await mount('text-rot13')
    fireEvent.change(screen.getByLabelText('Input'), { target: { value: 'abc' } })
    expect(output()).toBe('nop')

    fireEvent.change(screen.getByLabelText(/Rotation/), { target: { value: '1' } })
    expect(output()).toBe('bcd')
  })

  it('re-wraps when the column width changes', async () => {
    const { output } = await mount('text-line-wrapper')
    fireEvent.change(screen.getByLabelText('Text to wrap'), {
      target: { value: 'one two three four' },
    })
    expect(output()).toBe('one two three four')

    fireEvent.change(screen.getByLabelText(/Column width/), { target: { value: '9' } })
    expect(output()).toBe('one two\nthree\nfour')
  })

  it('picks as many lines as the count field asks for', async () => {
    const { output } = await mount('text-random-line-picker')
    fireEvent.change(screen.getByLabelText('One item per line'), {
      target: { value: 'alpha\nbravo\ncharlie' },
    })
    expect(output()?.split('\n')).toHaveLength(3)

    fireEvent.change(screen.getByLabelText(/How many lines/), { target: { value: '1' } })
    expect(output()?.split('\n')).toHaveLength(1)
  })

  it('drops short words when the minimum word length grows', async () => {
    await mount('text-anagram-finder')
    fireEvent.change(screen.getByLabelText('Text to search for anagrams'), {
      target: { value: 'listen silent to' },
    })
    expect(screen.getAllByText(/listen · silent/).length).toBeGreaterThan(0)

    fireEvent.change(screen.getByLabelText(/Minimum word length/), { target: { value: '7' } })
    expect(screen.queryAllByText(/listen · silent/)).toHaveLength(0)
  })
})

describe('the catalogue', () => {
  it('exposes exactly eight text tools with unique text- slugs', () => {
    expect(w2TextTools).toHaveLength(8)
    const slugs = w2TextTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(8)
    for (const slug of slugs) expect(slug).toMatch(/^text-[a-z0-9-]+$/)
  })

  it('gives every tool a category, keywords and aliases', () => {
    for (const tool of w2TextTools) {
      expect(tool.categoryId).toBe('text')
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.description.length).toBeLessThanOrEqual(160)
    }
  })

  it('marks at most two tools as popular and none as featured', () => {
    expect(w2TextTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
    expect(w2TextTools.every((tool) => tool.featured === false)).toBe(true)
  })

  it('gives every tool a real category, icon and URL-safe slug', () => {
    for (const tool of w2TextTools) {
      expect(CATEGORY_BY_ID[tool.categoryId], tool.id).toBeDefined()
      expect(ICONS[tool.icon], tool.id).toBeDefined()
      expect(tool.slug, tool.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      expect(tool.description.length, tool.id).toBeLessThanOrEqual(160)
      expect(tool.description.trim(), tool.id).not.toBe('')
    }
  })

  it('mounts every tool without throwing', async () => {
    for (const tool of w2TextTools) {
      const { default: Component } = await tool.load()
      const { unmount } = render(<Component tool={tool} params={new URLSearchParams()} />)
      unmount()
    }
  })
})
