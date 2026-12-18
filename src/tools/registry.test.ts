import { describe, expect, it } from 'vitest'
import {
  TOOLS,
  TOOLS_BY_SLUG,
  TOOLS_BY_ID,
  LIVE_TOOLS,
  validateRegistry,
  getHomepagePopular,
  getHomepageFeatured,
  HOMEPAGE_POPULAR_IDS,
  HOMEPAGE_FEATURED_IDS,
} from './registry'
import { CATEGORY_BY_ID, CATEGORIES } from '@/data/categories'
import { ICONS } from '@/components/icons'

describe('tool registry', () => {
  it('has no structural problems', () => {
    expect(validateRegistry()).toEqual([])
  })

  it('has unique slugs and ids', () => {
    const slugs = new Set<string>()
    const ids = new Set<string>()

    for (const tool of TOOLS) {
      expect(slugs.has(tool.slug)).toBe(false)
      expect(ids.has(tool.id)).toBe(false)
      slugs.add(tool.slug)
      ids.add(tool.id)
    }
  })

  it('only uses slugs that are URL safe', () => {
    for (const tool of TOOLS) {
      expect(tool.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    }
  })

  it('points every tool at a real category', () => {
    for (const tool of TOOLS) {
      expect(CATEGORY_BY_ID[tool.categoryId]).toBeDefined()
    }
  })

  it('gives every tool a name and a description', () => {
    for (const tool of TOOLS) {
      expect(tool.name.trim().length).toBeGreaterThan(0)
      expect(tool.description.trim().length).toBeGreaterThan(0)
    }
  })

  it('exposes a lazy loader for every tool', () => {
    for (const tool of TOOLS) {
      expect(typeof tool.load).toBe('function')
    }
  })

  it('only marks live tools as live', () => {
    for (const tool of LIVE_TOOLS) {
      expect(tool.status).toBe('live')
    }
  })

  it('indexes tools by slug', () => {
    for (const tool of TOOLS) {
      expect(TOOLS_BY_SLUG[tool.slug]).toBe(tool)
    }
  })

  it('has at least one tool in every category', () => {
    for (const category of CATEGORIES) {
      const count = LIVE_TOOLS.filter((tool) => tool.categoryId === category.id).length
      expect(count, `category "${category.id}" has no tools`).toBeGreaterThan(0)
    }
  })

  it('loads a tool implementation on demand', async () => {
    const tool = TOOLS_BY_SLUG['word-counter']
    expect(tool).toBeDefined()

    const module = await tool.load()
    expect(typeof module.default).toBe('function')
  })

  it('uses an icon that actually exists', () => {
    for (const tool of TOOLS) {
      expect(ICONS[tool.icon], `tool "${tool.id}" uses unknown icon "${tool.icon}"`).toBeDefined()
    }
  })

  it('gives every tool at least one keyword and one alias', () => {
    for (const tool of TOOLS) {
      expect(tool.keywords.length, `tool "${tool.id}" has no keywords`).toBeGreaterThan(0)
      expect(tool.aliases.length, `tool "${tool.id}" has no aliases`).toBeGreaterThan(0)
    }
  })
})

describe('the homepage grids', () => {
  it('resolves every curated popular tool', () => {
    for (const id of HOMEPAGE_POPULAR_IDS) {
      expect(TOOLS_BY_ID[id], `homepage popular tool "${id}" does not exist`).toBeDefined()
    }
  })

  it('resolves every curated featured tool', () => {
    for (const id of HOMEPAGE_FEATURED_IDS) {
      expect(TOOLS_BY_ID[id], `homepage featured tool "${id}" does not exist`).toBeDefined()
    }
  })

  it('shows twelve popular tools on the homepage', () => {
    expect(getHomepagePopular(12)).toHaveLength(12)
  })

  it('shows eight featured tools on the homepage', () => {
    expect(getHomepageFeatured(8)).toHaveLength(8)
  })

  it('spreads the popular grid across categories', () => {
    const categories = new Set(getHomepagePopular(12).map((tool) => tool.categoryId))
    // The curated list is the brief's own set, which spans seven areas.
    // The point of the check is that the grid is a spread rather than a
    // shelf of near-identical converters.
    expect(categories.size).toBeGreaterThanOrEqual(7)
  })

  it('spreads the featured grid across categories', () => {
    const categories = new Set(getHomepageFeatured(8).map((tool) => tool.categoryId))
    expect(categories.size).toBeGreaterThanOrEqual(8)
  })

  it('only shows live tools on the homepage', () => {
    for (const tool of [...getHomepagePopular(12), ...getHomepageFeatured(8)]) {
      expect(tool.status).toBe('live')
    }
  })
})
