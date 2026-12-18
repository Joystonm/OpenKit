import { describe, expect, it } from 'vitest'
import { detectFileKind, suggestToolsForFile } from './fileSuggest'
import { LIVE_TOOLS } from '@/tools/registry'

function makeFile(name: string, type = ''): File {
  return new File(['content'], name, { type })
}

describe('detectFileKind', () => {
  it('detects images by extension', () => {
    expect(detectFileKind(makeFile('photo.png'))).toBe('image')
    expect(detectFileKind(makeFile('photo.JPEG'))).toBe('image')
  })

  it('detects PDFs', () => {
    expect(detectFileKind(makeFile('report.pdf', 'application/pdf'))).toBe('pdf')
  })

  it('falls back to the MIME type', () => {
    expect(detectFileKind(makeFile('mystery', 'image/png'))).toBe('image')
    expect(detectFileKind(makeFile('mystery', 'audio/mpeg'))).toBe('audio')
  })

  it('returns unknown when it cannot tell', () => {
    expect(detectFileKind(makeFile('mystery'))).toBe('unknown')
  })
})

describe('suggestToolsForFile', () => {
  it('suggests real tools for an image', () => {
    const suggestions = suggestToolsForFile(makeFile('photo.png'), LIVE_TOOLS)
    expect(suggestions.length).toBeGreaterThan(0)

    const slugs = new Set(LIVE_TOOLS.map((tool) => tool.slug))
    for (const tool of suggestions) {
      expect(slugs.has(tool.slug)).toBe(true)
      expect(tool.status).toBe('live')
    }
  })

  it('never suggests the same tool twice', () => {
    const suggestions = suggestToolsForFile(makeFile('photo.png'), LIVE_TOOLS)
    const ids = suggestions.map((tool) => tool.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('suggests tools for a PDF', () => {
    const suggestions = suggestToolsForFile(makeFile('report.pdf'), LIVE_TOOLS)
    expect(suggestions.length).toBeGreaterThan(0)
  })

  it('suggests tools for a CSV', () => {
    const suggestions = suggestToolsForFile(makeFile('data.csv', 'text/csv'), LIVE_TOOLS)
    expect(suggestions.length).toBeGreaterThan(0)
  })
})
