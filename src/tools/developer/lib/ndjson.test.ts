import { describe, expect, it } from 'vitest'

import { jsonToNdJson, ndJsonToJson, parseNdJson, stringifyNdJson, summariseRecords } from './ndjson'

describe('NDJSON', () => {
  it('reads one record per line', () => {
    const result = parseNdJson('{"a":1}\n{"a":2}\n')
    expect(result.records).toEqual([{ a: 1 }, { a: 2 }])
    expect(result.issues).toEqual([])
    expect(result.parsed).toBe(2)
  })

  it('ignores blank lines but counts them', () => {
    const result = parseNdJson('{"a":1}\n\n   \n{"a":2}')
    expect(result.records).toHaveLength(2)
    expect(result.blank).toBe(2)
  })

  it('reports the line of a broken record', () => {
    const result = parseNdJson('{"a":1}\nnot json\n')
    expect(result.records).toHaveLength(1)
    expect(result.issues).toHaveLength(1)
    expect(result.issues[0].line).toBe(2)
  })

  it('reads a top-level scalar on each line', () => {
    const result = parseNdJson('1\n"two"\ntrue')
    expect(result.records).toEqual([1, 'two', true])
  })

  it('writes one record per line', () => {
    const { text } = stringifyNdJson([{ a: 1 }, { b: 2 }])
    expect(text).toBe('{"a":1}\n{"b":2}')
  })

  it('reports a value that cannot be serialised without losing the rest', () => {
    const circular: Record<string, unknown> = {}
    circular.self = circular
    const { text, issues } = stringifyNdJson([{ a: 1 }, circular])
    expect(text).toBe('{"a":1}')
    expect(issues).toHaveLength(1)
  })

  it('converts a JSON array to NDJSON', () => {
    const { text, error } = jsonToNdJson('[{"a":1},{"a":2}]')
    expect(error).toBeUndefined()
    expect(text).toBe('{"a":1}\n{"a":2}')
  })

  it('wraps a single JSON value in one line', () => {
    const { text } = jsonToNdJson('{"a":1}')
    expect(text).toBe('{"a":1}')
  })

  it('converts NDJSON back to a JSON array', () => {
    const { text, count } = ndJsonToJson('{"a":1}\n{"a":2}')
    expect(count).toBe(2)
    expect(JSON.parse(text)).toEqual([{ a: 1 }, { a: 2 }])
  })

  it('reports the first broken line when converting back', () => {
    const { text, error } = ndJsonToJson('{"a":1}\nbroken')
    expect(text).toBe('')
    expect(error).toContain('Line 2')
  })

  it('summarises the records', () => {
    const stats = summariseRecords([{ a: 1, b: 'x' }, { a: 2, b: 'y' }])
    expect(stats.records).toBe(2)
    expect(stats.fields).toEqual(['a', 'b'])
    expect(stats.keysPerRecord).toBe(2)
  })
})
