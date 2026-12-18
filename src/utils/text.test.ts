import { describe, expect, it } from 'vitest'
import {
  analyseReadability,
  convertCase,
  countSentences,
  countSyllables,
  splitParagraphs,
  splitSentences,
  splitWords,
  stripHtml,
  stripMarkdown,
  toSlug,
} from './text'

describe('splitWords', () => {
  it('splits on whitespace', () => {
    expect(splitWords('one two three')).toEqual(['one', 'two', 'three'])
  })

  it('ignores empty input', () => {
    expect(splitWords('   ')).toEqual([])
  })
})

describe('splitSentences', () => {
  it('splits on sentence-ending punctuation', () => {
    expect(splitSentences('One. Two! Three?')).toEqual(['One.', 'Two!', 'Three?'])
  })

  it('keeps abbreviations together', () => {
    expect(splitSentences('Dr. Smith went home.')).toEqual(['Dr. Smith went home.'])
  })
})

describe('splitParagraphs', () => {
  it('splits on blank lines', () => {
    expect(splitParagraphs('First.\n\nSecond.')).toEqual(['First.', 'Second.'])
  })
})

describe('countSentences', () => {
  it('counts sentences', () => {
    expect(countSentences('One. Two. Three.')).toBe(3)
  })
})

describe('countSyllables', () => {
  it('counts syllables in a simple word', () => {
    expect(countSyllables('hello')).toBe(2)
    expect(countSyllables('code')).toBe(1)
  })
})

describe('analyseReadability', () => {
  it('scores easy text higher than hard text', () => {
    const easy = analyseReadability('The cat sat on the mat. It was a good day.')
    const hard = analyseReadability(
      'Notwithstanding the aforementioned considerations, the implementation of such a methodology necessitates comprehensive interdepartmental collaboration.',
    )
    expect(easy.fleschReadingEase).toBeGreaterThan(hard.fleschReadingEase)
  })
})

describe('toSlug', () => {
  it('produces a URL-safe slug', () => {
    expect(toSlug('Hello World! 123')).toBe('hello-world-123')
  })

  it('collapses repeated separators', () => {
    expect(toSlug('a -- b')).toBe('a-b')
  })
})

describe('convertCase', () => {
  it('converts to upper case', () => {
    expect(convertCase('hello world', 'upper')).toBe('HELLO WORLD')
  })

  it('converts to title case', () => {
    expect(convertCase('hello world', 'title')).toBe('Hello World')
  })

  it('converts to camel case', () => {
    expect(convertCase('hello world', 'camel')).toBe('helloWorld')
  })

  it('converts to kebab case', () => {
    expect(convertCase('Hello World', 'kebab')).toBe('hello-world')
  })
})

describe('stripHtml', () => {
  it('removes tags and keeps the text', () => {
    expect(stripHtml('<p>Hello <b>world</b></p>')).toContain('Hello')
    expect(stripHtml('<p>Hello <b>world</b></p>')).not.toContain('<')
  })
})

describe('stripMarkdown', () => {
  it('removes markdown markers', () => {
    const result = stripMarkdown('# Title\n\n**bold** and _italic_')
    expect(result).toContain('Title')
    expect(result).toContain('bold')
    expect(result).not.toContain('**')
  })
})
