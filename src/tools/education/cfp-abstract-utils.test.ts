import { describe, expect, it } from 'vitest'
import {
  ABSTRACT_ELEMENTS,
  ABSTRACT_LIMITS,
  analyseAbstract,
  formatAbstract,
} from './cfp-abstract-utils'

describe('the CFP abstract checker', () => {
  it('offers the usual word limits', () => {
    expect(ABSTRACT_LIMITS.map((limit) => limit.value)).toContain(150)
    expect(ABSTRACT_LIMITS.map((limit) => limit.value)).toContain(250)
  })

  it('checks the four elements a reviewer looks for', () => {
    expect(ABSTRACT_ELEMENTS.map((element) => element.id)).toEqual([
      'problem',
      'approach',
      'results',
      'takeaway',
    ])
  })

  it('counts the words and the sentences', () => {
    const analysis = analyseAbstract('One two three. Four five six.', 250)
    expect(analysis.words).toBe(6)
    expect(analysis.sentences).toBe(2)
    expect(analysis.overBy).toBe(0)
    expect(analysis.ratio).toBeCloseTo(6 / 250)
  })

  it('flags an abstract that is over the limit', () => {
    const analysis = analyseAbstract('word '.repeat(30).trim(), 20)
    expect(analysis.overBy).toBe(10)
    expect(analysis.ratio).toBeGreaterThan(1)
    expect(analysis.notes.some((note) => note.id === 'length' && note.tone === 'bad')).toBe(true)
  })

  it('warns when the abstract is only just over the limit', () => {
    const analysis = analyseAbstract('word '.repeat(11).trim(), 10)
    expect(analysis.overBy).toBe(1)
    expect(analysis.notes.some((note) => note.id === 'length' && note.tone === 'warn')).toBe(true)
  })

  it('says when the abstract is empty', () => {
    const analysis = analyseAbstract('   ', 250)
    expect(analysis.words).toBe(0)
    expect(analysis.notes.some((note) => note.id === 'empty')).toBe(true)
  })

  it('finds the elements that are covered', () => {
    const analysis = analyseAbstract(
      'However, deployment is difficult. We built a tool that reduced build times by 40%. In summary, try it.',
      250,
    )
    expect(analysis.present).toContain('problem')
    expect(analysis.present).toContain('approach')
    expect(analysis.present).toContain('results')
    expect(analysis.present).toContain('takeaway')
    expect(analysis.missing).toHaveLength(0)
  })

  it('reports the elements that are missing', () => {
    const analysis = analyseAbstract('A short abstract with no detail at all.', 250)
    expect(analysis.missing.length).toBeGreaterThan(0)
    expect(
      analysis.notes.some((note) => note.id.startsWith('missing-') && note.tone === 'warn'),
    ).toBe(true)
  })

  it('warns about a sentence that runs long', () => {
    const long = `${'word '.repeat(40).trim()}. Short one.`
    const analysis = analyseAbstract(long, 250)
    expect(analysis.longestSentence).toBe(40)
    expect(analysis.notes.some((note) => note.id === 'long-sentence' && note.tone === 'warn')).toBe(
      true,
    )
  })

  it('warns when there is no number in the abstract', () => {
    const analysis = analyseAbstract(
      'However this is hard. We built a thing. It works well for most teams. In summary it is worth trying today in production.',
      250,
    )
    expect(analysis.notes.some((note) => note.id === 'no-number')).toBe(true)
  })

  it('warns about hedging', () => {
    const analysis = analyseAbstract(
      'We think this is probably useful. We built it. It reduced cost by 10%. In summary, try it.',
      250,
    )
    expect(analysis.notes.some((note) => note.id === 'hedging')).toBe(true)
  })

  it('praises the use of the first person', () => {
    const analysis = analyseAbstract('We built it. It reduced cost by 10%. In summary, try it.', 250)
    expect(analysis.notes.some((note) => note.id === 'voice' && note.tone === 'good')).toBe(true)
  })
})

describe('the CFP abstract formatter', () => {
  it('joins the title and the body', () => {
    expect(formatAbstract('My talk', 'The body.')).toBe('My talk\n\nThe body.')
  })

  it('leaves the title out when it is not wanted', () => {
    expect(formatAbstract('My talk', 'The body.', false)).toBe('The body.')
  })

  it('leaves the title out when it is empty', () => {
    expect(formatAbstract('   ', 'The body.')).toBe('The body.')
  })

  it('trims the body', () => {
    expect(formatAbstract('', '  The body.  ')).toBe('The body.')
  })
})
