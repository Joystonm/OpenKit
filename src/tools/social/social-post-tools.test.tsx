import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { socialTools } from './index'
import { POST_FORMATS, captionUsage } from './lib/post-sizes'
import { extractHashtags } from './shared'

describe('the social post formats', () => {
  it('offers a format for each platform', () => {
    const platforms = new Set(POST_FORMATS.map((format) => format.platform))
    for (const platform of [
      'Instagram',
      'Facebook',
      'LinkedIn',
      'X',
      'TikTok',
      'Pinterest',
      'YouTube',
    ]) {
      expect(platforms.has(platform), `${platform} is missing`).toBe(true)
    }
  })

  it('gives every format a size, a caption limit and a hashtag limit', () => {
    for (const format of POST_FORMATS) {
      expect(format.width).toBeGreaterThan(0)
      expect(format.height).toBeGreaterThan(0)
      expect(format.captionLimit).toBeGreaterThan(0)
      expect(format.hashtagLimit).toBeGreaterThan(0)
      expect(format.note.length).toBeGreaterThan(10)
      expect(format.label).toContain('×')
    }
  })

  it('uses the sizes the platforms publish', () => {
    const find = (platform: string, width: number, height: number) =>
      POST_FORMATS.find(
        (format) =>
          format.platform === platform && format.width === width && format.height === height,
      )
    expect(find('Instagram', 1080, 1080)).toBeTruthy()
    expect(find('Instagram', 1080, 1920)).toBeTruthy()
    expect(find('LinkedIn', 1200, 627)).toBeTruthy()
    expect(find('X', 1600, 900)).toBeTruthy()
    expect(find('Pinterest', 1000, 1500)).toBeTruthy()
  })

  it('uses the caption limits the apps enforce', () => {
    const limit = (platform: string) =>
      POST_FORMATS.find((format) => format.platform === platform)?.captionLimit
    expect(limit('X')).toBe(280)
    expect(limit('Instagram')).toBe(2200)
    expect(limit('LinkedIn')).toBe(3000)
    expect(limit('TikTok')).toBe(2200)
    expect(limit('Pinterest')).toBe(500)
  })
})

describe('caption measurement', () => {
  it('counts the hashtags in a caption', () => {
    expect(extractHashtags('a post about #design and #code')).toHaveLength(2)
    expect(extractHashtags('no tags here')).toHaveLength(0)
    expect(extractHashtags('#one')).toHaveLength(1)
  })

  it('does not count a hash that is not a tag', () => {
    expect(extractHashtags('a # b')).toHaveLength(0)
  })

  it('measures a caption against the limit', () => {
    const usage = captionUsage('hello', 280)
    expect(usage.used).toBe(5)
    expect(usage.remaining).toBe(275)
    expect(usage.over).toBe(false)
  })

  it('reports a caption that is too long', () => {
    const usage = captionUsage('x'.repeat(300), 280)
    expect(usage.over).toBe(true)
    expect(usage.remaining).toBe(-20)
  })

  it('counts every character, including spaces and emoji', () => {
    expect(captionUsage('a b', 280).used).toBe(3)
    expect(captionUsage('🎉🎉', 280).used).toBe(2)
  })
})

describe('the social post maker', () => {
  it('is registered in the social category', () => {
    const tool = socialTools.find((entry) => entry.id === 'social-post-maker')
    expect(tool).toBeTruthy()
    expect(tool?.name).toBe('Social Post Maker')
    expect(tool?.categoryId).toBe('social')
  })

  it('gives the tool a description, keywords and aliases', () => {
    const tool = socialTools.find((entry) => entry.id === 'social-post-maker')!
    expect(tool.description.length).toBeGreaterThan(30)
    expect(tool.keywords.length).toBeGreaterThan(2)
    expect(tool.aliases.length).toBeGreaterThan(2)
  })

  it('loads and renders', async () => {
    const tool = socialTools.find((entry) => entry.id === 'social-post-maker')!
    const module = await tool.load()
    const view = render(<module.default tool={tool} params={new URLSearchParams()} />)
    expect(view.container.firstChild).toBeTruthy()
    view.unmount()
  })
})
