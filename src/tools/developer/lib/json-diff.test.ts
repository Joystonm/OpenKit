import { describe, expect, it } from 'vitest'

import { diffJson, summariseDifferences, toUnifiedDiff } from './json-diff'

describe('JSON structure diff', () => {
  it('reports an added key', () => {
    const differences = diffJson({ a: 1 }, { a: 1, b: 2 })
    expect(differences).toHaveLength(1)
    expect(differences[0].kind).toBe('added')
    expect(differences[0].path).toBe('b')
  })

  it('reports a removed key', () => {
    const differences = diffJson({ a: 1, b: 2 }, { a: 1 })
    expect(differences[0].kind).toBe('removed')
    expect(differences[0].path).toBe('b')
  })

  it('reports a changed value', () => {
    const differences = diffJson({ a: 1 }, { a: 2 })
    expect(differences[0].kind).toBe('changed')
    expect(differences[0].before).toBe(1)
    expect(differences[0].after).toBe(2)
  })

  it('reports a type change', () => {
    const differences = diffJson({ a: 1 }, { a: '1' })
    expect(differences[0].kind).toBe('type')
  })

  it('walks into nested objects', () => {
    const differences = diffJson({ a: { b: { c: 1 } } }, { a: { b: { c: 2 } } })
    expect(differences[0].path).toBe('a.b.c')
  })

  it('compares array elements by index', () => {
    const differences = diffJson({ list: [1, 2, 3] }, { list: [1, 9, 3] })
    expect(differences).toHaveLength(1)
    expect(differences[0].path).toBe('list[1]')
  })

  it('reports elements added to an array', () => {
    const differences = diffJson({ list: [1] }, { list: [1, 2] })
    expect(differences[0].kind).toBe('added')
    expect(differences[0].path).toBe('list[1]')
  })

  it('reports elements removed from an array', () => {
    const differences = diffJson({ list: [1, 2] }, { list: [1] })
    expect(differences[0].kind).toBe('removed')
  })

  it('quotes a key that is not an identifier', () => {
    const differences = diffJson({}, { 'a-b': 1 })
    expect(differences[0].path).toBe('["a-b"]')
  })

  it('finds nothing between two identical documents', () => {
    expect(diffJson({ a: [1, 2] }, { a: [1, 2] })).toEqual([])
  })

  it('counts the differences by kind', () => {
    const differences = diffJson({ a: 1, b: 2 }, { a: 9, c: 3 })
    const counts = summariseDifferences(differences)
    expect(counts.added).toBe(1)
    expect(counts.removed).toBe(1)
    expect(counts.changed).toBe(1)
  })

  it('builds a unified diff', () => {
    const diff = toUnifiedDiff('{\n  "a": 1\n}', '{\n  "a": 2\n}', 'data.json')
    expect(diff).toContain('--- a/data.json')
    expect(diff).toContain('+++ b/data.json')
    expect(diff).toContain('-  "a": 1')
    expect(diff).toContain('+  "a": 2')
  })
})
