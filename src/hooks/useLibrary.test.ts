import { describe, expect, it, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useFavorites, useRecentTools, useRecentSearches, useRecentFiles } from './useLibrary'

beforeEach(() => {
  window.localStorage.clear()
})

describe('useFavorites', () => {
  it('starts empty', () => {
    const { result } = renderHook(() => useFavorites())
    expect(result.current.count).toBe(0)
    expect(result.current.tools).toEqual([])
  })

  it('adds and removes a tool', () => {
    const { result } = renderHook(() => useFavorites())

    act(() => result.current.toggle('word-counter'))
    expect(result.current.isFavorite('word-counter')).toBe(true)
    expect(result.current.count).toBe(1)

    act(() => result.current.toggle('word-counter'))
    expect(result.current.isFavorite('word-counter')).toBe(false)
  })

  it('persists to localStorage', () => {
    const { result } = renderHook(() => useFavorites())
    act(() => result.current.add('word-counter'))

    const stored = window.localStorage.getItem('openkit.favorites')
    expect(stored).toBeTruthy()
    expect(JSON.parse(stored ?? '[]')).toContain('word-counter')
  })

  it('resolves stored ids to real tools', () => {
    const { result } = renderHook(() => useFavorites())
    act(() => result.current.add('word-counter'))
    expect(result.current.tools[0]?.slug).toBe('word-counter')
  })

  it('clears everything', () => {
    const { result } = renderHook(() => useFavorites())
    act(() => result.current.add('word-counter'))
    act(() => result.current.clear())
    expect(result.current.count).toBe(0)
  })
})

describe('useRecentTools', () => {
  it('records tools, newest first, without duplicates', () => {
    const { result } = renderHook(() => useRecentTools())

    act(() => result.current.record('a'))
    act(() => result.current.record('b'))
    act(() => result.current.record('a'))

    expect(result.current.ids).toEqual(['a', 'b'])
  })
})

describe('useRecentSearches', () => {
  it('ignores blank searches and de-duplicates case-insensitively', () => {
    const { result } = renderHook(() => useRecentSearches())

    act(() => result.current.record('   '))
    act(() => result.current.record('json'))
    act(() => result.current.record('JSON'))

    expect(result.current.terms).toEqual(['JSON'])
  })
})

describe('useRecentFiles', () => {
  it('stores metadata only, never contents', () => {
    const { result } = renderHook(() => useRecentFiles())

    act(() => result.current.record(new File(['secret contents'], 'notes.txt', { type: 'text/plain' })))

    const entry = result.current.files[0]
    expect(entry.name).toBe('notes.txt')
    expect(entry.type).toBe('text/plain')
    expect(JSON.stringify(entry)).not.toContain('secret contents')
  })
})
