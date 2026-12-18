import { describe, expect, it } from 'vitest'

import { applyPatch, getAtPointer, parsePatchText, parsePointer, validatePatch } from './json-patch'

describe('JSON Patch', () => {
  it('decodes a JSON Pointer', () => {
    expect(parsePointer('/a/b')).toEqual(['a', 'b'])
    expect(parsePointer('/a~1b')).toEqual(['a/b'])
    expect(parsePointer('/a~0b')).toEqual(['a~b'])
    expect(parsePointer('')).toEqual([])
  })

  it('reads a value through a pointer', () => {
    expect(getAtPointer({ a: { b: [10, 20] } }, '/a/b/1')).toBe(20)
  })

  it('refuses a pointer that does not exist', () => {
    expect(() => getAtPointer({ a: 1 }, '/b')).toThrow()
  })

  it('validates the shape of a patch', () => {
    const good = validatePatch([{ op: 'add', path: '/a', value: 1 }])
    expect(good.error).toBeNull()
    expect(good.operations).toHaveLength(1)

    expect(validatePatch({}).error).toContain('must be a JSON array')
    expect(validatePatch([{ op: 'wat', path: '/a' }]).error).toContain('unknown op')
    expect(validatePatch([{ op: 'add' }]).error).toContain('missing a path')
    expect(validatePatch([{ op: 'add', path: '/a' }]).error).toContain('missing a value')
    expect(validatePatch([{ op: 'move', path: '/a' }]).error).toContain('missing a from path')
  })

  it('adds an object member', () => {
    const result = applyPatch({ a: 1 }, [{ op: 'add', path: '/b', value: 2 }])
    expect(result.error).toBeNull()
    expect(result.document).toEqual({ a: 1, b: 2 })
  })

  it('inserts into an array', () => {
    const result = applyPatch({ list: [1, 3] }, [{ op: 'add', path: '/list/1', value: 2 }])
    expect(result.document).toEqual({ list: [1, 2, 3] })
  })

  it('replaces an array element in place', () => {
    const result = applyPatch({ list: [1, 2] }, [{ op: 'replace', path: '/list/0', value: 9 }])
    expect(result.document).toEqual({ list: [9, 2] })
  })

  it('removes a member', () => {
    const result = applyPatch({ a: 1, b: 2 }, [{ op: 'remove', path: '/b' }])
    expect(result.document).toEqual({ a: 1 })
  })

  it('moves a value', () => {
    const result = applyPatch({ a: { x: 1 }, b: {} }, [{ op: 'move', from: '/a/x', path: '/b/y' }])
    expect(result.document).toEqual({ a: {}, b: { y: 1 } })
  })

  it('copies a value', () => {
    const result = applyPatch({ a: { x: 1 } }, [{ op: 'copy', from: '/a/x', path: '/b' }])
    expect(result.document).toEqual({ a: { x: 1 }, b: 1 })
  })

  it('runs a test without changing the document', () => {
    const result = applyPatch({ a: 1 }, [{ op: 'test', path: '/a', value: 1 }])
    expect(result.error).toBeNull()
    expect(result.document).toEqual({ a: 1 })
  })

  it('fails when a test does not hold', () => {
    const result = applyPatch({ a: 1 }, [{ op: 'test', path: '/a', value: 2 }])
    expect(result.error).toContain('not 2')
    expect(result.document).toBeNull()
  })

  it('stops at the first failure and leaves the document alone', () => {
    const result = applyPatch({ a: 1 }, [
      { op: 'add', path: '/b', value: 2 },
      { op: 'replace', path: '/missing', value: 3 },
    ])
    expect(result.error).toContain('Operation 2')
    expect(result.document).toBeNull()
    expect(result.log).toHaveLength(1)
  })

  it('does not change the document it was given', () => {
    const original = { a: 1 }
    applyPatch(original, [{ op: 'add', path: '/b', value: 2 }])
    expect(original).toEqual({ a: 1 })
  })

  it('reads a patch from text', () => {
    const parsed = parsePatchText('[{"op":"remove","path":"/a"}]')
    expect(parsed.error).toBeNull()
    expect(parsed.operations).toHaveLength(1)
  })

  it('reports invalid JSON', () => {
    expect(parsePatchText('not json').error).toBeTruthy()
  })
})
