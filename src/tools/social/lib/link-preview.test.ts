import { describe, expect, it } from 'vitest'
import {
  PREVIEW_PLATFORMS,
  defaultTitle,
  parsePreviewUrl,
  previewLines,
  truncate,
} from './link-preview'

describe('the link preview URL parser', () => {
  it('reads the host from a full link', () => {
    const result = parsePreviewUrl('https://example.com/blog/post')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.host).toBe('example.com')
    expect(result.value.siteName).toBe('Example')
  })

  it('assumes https when the scheme is missing', () => {
    const result = parsePreviewUrl('example.com/page')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.href.startsWith('https://')).toBe(true)
  })

  it('drops a leading www from the host name', () => {
    const result = parsePreviewUrl('https://www.example.com/')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.host).toBe('example.com')
  })

  it('rejects an empty link', () => {
    const result = parsePreviewUrl('   ')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toBeTruthy()
  })

  it('rejects a scheme that is not http', () => {
    const result = parsePreviewUrl('mailto:hello@example.com')
    expect(result.ok).toBe(false)
  })

  it('rejects a link that is not a URL at all', () => {
    const result = parsePreviewUrl('http://')
    expect(result.ok).toBe(false)
  })
})

describe('the link preview helpers', () => {
  it('suggests a title from the host', () => {
    expect(defaultTitle('example.com')).toBe('Example — the page title')
  })

  it('lists the host, the path and the description', () => {
    const lines = previewLines({
      host: 'example.com',
      path: '/blog/post',
      title: 'A post',
      description: '  About the thing  ',
    })
    expect(lines).toEqual(['example.com', '/blog/post', 'About the thing'])
  })

  it('leaves out the path when there is not one', () => {
    const lines = previewLines({ host: 'example.com', path: '/', title: 'T', description: '' })
    expect(lines).toEqual(['example.com'])
  })

  it('cuts a long string at a word boundary', () => {
    const cut = truncate('the quick brown fox jumps over the lazy dog', 20)
    expect(cut.length).toBeLessThanOrEqual(21)
    expect(cut.endsWith('…')).toBe(true)
    expect(cut).not.toContain('  ')
  })

  it('leaves a short string alone', () => {
    expect(truncate('short', 20)).toBe('short')
  })

  it('offers the three platforms the mockup shows', () => {
    expect(PREVIEW_PLATFORMS.map((entry) => entry.value)).toEqual(['x', 'slack', 'discord'])
  })
})
