import { describe, expect, it } from 'vitest'

import {
  compareSpecificity,
  computeSpecificity,
  explainWinner,
  formatSpecificity,
  specificityValue,
} from './css-specificity'

describe('CSS specificity', () => {
  it('counts an id selector', () => {
    const result = computeSpecificity('#header')
    expect(result.specificity).toEqual({ a: 1, b: 0, c: 0 })
    expect(formatSpecificity(result.specificity)).toBe('1 0 0')
  })

  it('counts a class selector', () => {
    expect(computeSpecificity('.card').specificity).toEqual({ a: 0, b: 1, c: 0 })
  })

  it('counts an attribute selector as a class', () => {
    expect(computeSpecificity('[data-open]').specificity).toEqual({ a: 0, b: 1, c: 0 })
  })

  it('counts a type selector as an element', () => {
    expect(computeSpecificity('article').specificity).toEqual({ a: 0, b: 0, c: 1 })
  })

  it('counts a pseudo-class as a class', () => {
    expect(computeSpecificity('a:hover').specificity).toEqual({ a: 0, b: 1, c: 1 })
  })

  it('counts a pseudo-element as an element', () => {
    expect(computeSpecificity('p::before').specificity).toEqual({ a: 0, b: 0, c: 2 })
  })

  it('ignores the universal selector', () => {
    expect(computeSpecificity('*').specificity).toEqual({ a: 0, b: 0, c: 0 })
  })

  it('counts a descendant selector', () => {
    expect(computeSpecificity('div p a').specificity).toEqual({ a: 0, b: 0, c: 3 })
  })

  it('ignores combinators', () => {
    expect(computeSpecificity('div > p + span ~ a').specificity).toEqual({ a: 0, b: 0, c: 4 })
  })

  it('takes the specificity of the most specific argument of :is()', () => {
    expect(computeSpecificity(':is(#a, .b)').specificity).toEqual({ a: 1, b: 0, c: 0 })
  })

  it('gives :not() the specificity of its argument', () => {
    expect(computeSpecificity('a:not(.b)').specificity).toEqual({ a: 0, b: 1, c: 1 })
  })

  it('gives :where() no specificity at all', () => {
    expect(computeSpecificity(':where(#a)').specificity).toEqual({ a: 0, b: 0, c: 0 })
  })

  it('combines the parts of a compound selector', () => {
    expect(computeSpecificity('#main .card h2').specificity).toEqual({ a: 1, b: 1, c: 1 })
    expect(specificityValue({ a: 1, b: 1, c: 1 })).toBe(10101)
  })

  it('takes the most specific part of a selector list', () => {
    expect(computeSpecificity('p, #main, .card').specificity).toEqual({ a: 1, b: 0, c: 0 })
  })

  it('reports an empty selector', () => {
    expect(computeSpecificity('   ').error).toBe('The selector is empty.')
  })

  it('compares two specificities', () => {
    const first = computeSpecificity('#a')
    const second = computeSpecificity('.b')
    expect(compareSpecificity(first.specificity, second.specificity)).toBe(1)
    expect(explainWinner(first, second)).toContain('first selector wins')
    expect(explainWinner(second, first)).toContain('second selector wins')
  })

  it('says that the later rule wins on a tie', () => {
    const first = computeSpecificity('.a')
    const second = computeSpecificity('.b')
    expect(explainWinner(first, second)).toContain('later in the stylesheet')
  })

  it('lists what each part contributed', () => {
    const result = computeSpecificity('#main .card h2')
    expect(result.contributions.map((entry) => entry.text)).toEqual(['#main', '.card', 'h2'])
  })
})
