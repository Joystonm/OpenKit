import { describe, expect, it } from 'vitest'
import { searchTools, normalise, editDistance, noResultSuggestions } from './search'
import { LIVE_TOOLS, TOOLS_BY_SLUG } from '@/tools/registry'

describe('normalise', () => {
  it('lowercases and strips punctuation', () => {
    expect(normalise('JSON Formatter!')).toBe('json formatter')
  })

  it('collapses whitespace', () => {
    expect(normalise('  a   b  ')).toBe('a b')
  })
})

describe('editDistance', () => {
  it('counts single-character edits', () => {
    expect(editDistance('cat', 'cut')).toBe(1)
    expect(editDistance('kitten', 'sitting')).toBe(3)
  })

  it('gives up beyond the cap', () => {
    expect(editDistance('abcdefgh', 'zzzzzzzz', 2)).toBeGreaterThan(2)
  })
})

describe('searchTools', () => {
  it('returns nothing for an empty query', () => {
    expect(searchTools(LIVE_TOOLS, '')).toEqual([])
    expect(searchTools(LIVE_TOOLS, '   ')).toEqual([])
  })

  it('finds a tool by its exact name', () => {
    const results = searchTools(LIVE_TOOLS, 'Word Counter')
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].tool.slug).toBe('word-counter')
    expect(results[0].matchedOn).toBe('exact')
  })

  it('finds a tool by a keyword', () => {
    const results = searchTools(LIVE_TOOLS, 'json formatter')
    expect(results.map((result) => result.tool.slug)).toContain('json-formatter')
  })

  it('finds a tool by a natural phrase', () => {
    const results = searchTools(LIVE_TOOLS, 'make image smaller')
    expect(results.length).toBeGreaterThan(0)
  })

  it('tolerates a typo', () => {
    const results = searchTools(LIVE_TOOLS, 'word countar')
    expect(results.map((result) => result.tool.slug)).toContain('word-counter')
  })

  it('returns an empty list for nonsense', () => {
    expect(searchTools(LIVE_TOOLS, 'zzzqqqxxyy')).toEqual([])
  })

  it('never returns a non-live tool', () => {
    for (const result of searchTools(LIVE_TOOLS, 'a')) {
      expect(result.tool.status).toBe('live')
    }
  })

  it('respects the result limit', () => {
    expect(searchTools(LIVE_TOOLS, 'tool', 5).length).toBeLessThanOrEqual(5)
  })
})

describe('noResultSuggestions', () => {
  it('suggests tools that exist', () => {
    for (const tool of noResultSuggestions(LIVE_TOOLS)) {
      expect(TOOLS_BY_SLUG[tool.slug]).toBeDefined()
    }
  })
})
