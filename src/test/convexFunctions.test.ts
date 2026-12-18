// @vitest-environment node
/**
 * The Convex functions, exercised against an in-memory database.
 *
 * `convex-test` runs the real handlers against the real schema, so these
 * tests check the rules the backend actually enforces: what the anonymous
 * forms accept, what they store, and that the published catalogue cannot be
 * rewritten without the deployment's seed key.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineTestApp } from 'convex-test'

import schema from '../../convex/schema'
import * as catalogue from '../../convex/catalogue'
import * as categories from '../../convex/categories'
import * as feedback from '../../convex/feedback'
import * as suggestions from '../../convex/suggestions'
import * as tools from '../../convex/tools'

const app = defineTestApp({ schema })

const { api, createTest } = app.defineModules({
  catalogue,
  categories,
  feedback,
  suggestions,
  tools,
})

/** The key the deployment holds, standing in for the real one. */
const SEED_KEY = 'a-long-random-seed-key'

/** A catalogue tool row, with the fields the schema requires. */
interface ToolRow {
  toolId: string
  name: string
  slug: string
  description: string
  categoryId: string
  keywords: string[]
  tags: string[]
  aliases: string[]
  featured: boolean
  popular: boolean
  status: string
  processing: string
  icon: string
  sortOrder: number
  createdAt: string
  updatedAt: string
}

/** A catalogue category row, with the fields the schema requires. */
interface CategoryRow {
  categoryId: string
  name: string
  slug: string
  description: string
  icon: string
  accent: string
  sortOrder: number
  toolCount: number
}

function toolRow(overrides: Partial<ToolRow> = {}): ToolRow {
  return {
    toolId: 'word-counter',
    name: 'Word Counter',
    slug: 'word-counter',
    description: 'Count the words in a text.',
    categoryId: 'text',
    keywords: ['count', 'words'],
    tags: ['text'],
    aliases: ['wc'],
    featured: true,
    popular: false,
    status: 'live',
    processing: 'local',
    icon: 'Type',
    sortOrder: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function categoryRow(overrides: Partial<CategoryRow> = {}): CategoryRow {
  return {
    categoryId: 'text',
    name: 'Text & Writing',
    slug: 'text-writing',
    description: 'Tools for text.',
    icon: 'Type',
    accent: 'yellow',
    sortOrder: 1,
    toolCount: 12,
    ...overrides,
  }
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('feedback:submit', () => {
  it('stores the message and nothing else', async () => {
    const t = createTest()

    const result = await t.mutation(api.feedback.submit, {
      feedbackType: 'bug',
      message: '  The word counter counts spaces as words.  ',
      toolId: 'word-counter',
      toolName: 'Word Counter',
    })

    expect(result).toEqual({ ok: true })

    const rows = await t.run(async (ctx) => ctx.db.query('toolFeedback').collect())
    expect(rows).toHaveLength(1)

    const row = rows[0]
    expect(row.message).toBe('The word counter counts spaces as words.')
    expect(row.feedbackType).toBe('bug')
    expect(row.toolId).toBe('word-counter')
    expect(row.toolName).toBe('Word Counter')
    expect(typeof row.createdAt).toBe('number')
  })

  it('stores nothing that could identify the sender', async () => {
    const t = createTest()

    await t.mutation(api.feedback.submit, {
      feedbackType: 'praise',
      message: 'This tool is exactly what I needed.',
    })

    const rows = await t.run(async (ctx) => ctx.db.query('toolFeedback').collect())
    const fields = Object.keys(rows[0])
      .filter((key) => !key.startsWith('_'))
      .sort()

    // No address, no user id, no IP: the message is anonymous by construction.
    expect(fields).toEqual(['createdAt', 'feedbackType', 'message'])
  })

  it('refuses a message too short to be worth reading', async () => {
    const t = createTest()

    await expect(
      t.mutation(api.feedback.submit, { feedbackType: 'bug', message: 'hi' }),
    ).rejects.toThrow(/at least 5 characters/)
  })

  it('stores nothing when the message is refused', async () => {
    const t = createTest()

    await expect(
      t.mutation(api.feedback.submit, { feedbackType: 'bug', message: 'no' }),
    ).rejects.toThrow()

    const rows = await t.run(async (ctx) => ctx.db.query('toolFeedback').collect())
    expect(rows).toHaveLength(0)
  })

  it('refuses a message longer than the limit', async () => {
    const t = createTest()

    await expect(
      t.mutation(api.feedback.submit, {
        feedbackType: 'bug',
        message: 'x'.repeat(2001),
      }),
    ).rejects.toThrow(/longer than 2000 characters/)
  })

  it('falls back to a known kind when the type is not one', async () => {
    const t = createTest()

    await t.mutation(api.feedback.submit, {
      feedbackType: 'invented-kind',
      message: 'A message that says something.',
    })

    const rows = await t.run(async (ctx) => ctx.db.query('toolFeedback').collect())
    expect(rows[0].feedbackType).toBe('other')
  })
})

describe('suggestions:submit', () => {
  it('stores a suggestion as pending', async () => {
    const t = createTest()

    const result = await t.mutation(api.suggestions.submit, {
      name: '  Dark mode toggle  ',
      description: 'A switch that turns the whole site dark.',
      category: '  utilities  ',
    })

    expect(result).toEqual({ ok: true })

    const rows = await t.run(async (ctx) => ctx.db.query('toolSuggestions').collect())
    expect(rows).toHaveLength(1)
    expect(rows[0].name).toBe('Dark mode toggle')
    expect(rows[0].description).toBe('A switch that turns the whole site dark.')
    expect(rows[0].category).toBe('utilities')
    expect(rows[0].status).toBe('pending')
  })

  it('asks for a name', async () => {
    const t = createTest()

    await expect(
      t.mutation(api.suggestions.submit, {
        name: '   ',
        description: 'A description long enough to be worth reading.',
        category: 'utilities',
      }),
    ).rejects.toThrow(/give the tool a name/)
  })

  it('stores nothing when the name is refused', async () => {
    const t = createTest()

    await expect(
      t.mutation(api.suggestions.submit, {
        name: '',
        description: 'A description long enough to be worth reading.',
        category: 'utilities',
      }),
    ).rejects.toThrow()

    const rows = await t.run(async (ctx) => ctx.db.query('toolSuggestions').collect())
    expect(rows).toHaveLength(0)
  })

  it('falls back to a category when none is given', async () => {
    const t = createTest()

    await t.mutation(api.suggestions.submit, {
      name: 'A suggested tool',
      description: 'A description long enough to be worth reading.',
      category: '  ',
    })

    const rows = await t.run(async (ctx) => ctx.db.query('toolSuggestions').collect())
    expect(rows[0].category).toBe('utilities')
  })
})

describe('catalogue', () => {
  it('refuses to write when the deployment has no seed key', async () => {
    const t = createTest()
    vi.stubEnv('CONVEX_SEED_KEY', undefined)

    await expect(
      t.mutation(api.catalogue.replaceTools, { seedKey: SEED_KEY, tools: [toolRow()] }),
    ).rejects.toThrow(/no CONVEX_SEED_KEY/)
  })

  it('refuses to write with the wrong seed key', async () => {
    const t = createTest()
    vi.stubEnv('CONVEX_SEED_KEY', SEED_KEY)

    await expect(
      t.mutation(api.catalogue.replaceTools, {
        seedKey: 'not-the-key',
        tools: [toolRow()],
      }),
    ).rejects.toThrow(/seed key is not correct/)
  })

  it('writes the tools it is given', async () => {
    const t = createTest()
    vi.stubEnv('CONVEX_SEED_KEY', SEED_KEY)

    const result = await t.mutation(api.catalogue.replaceTools, {
      seedKey: SEED_KEY,
      tools: [toolRow(), toolRow({ toolId: 'json-formatter', slug: 'json-formatter', name: 'JSON Formatter', sortOrder: 1 })],
    })

    expect(result).toEqual({ written: 2 })

    const rows = await t.run(async (ctx) => ctx.db.query('tools').collect())
    expect(rows).toHaveLength(2)
  })

  it('updates a tool that is already there instead of adding a copy', async () => {
    const t = createTest()
    vi.stubEnv('CONVEX_SEED_KEY', SEED_KEY)

    await t.mutation(api.catalogue.replaceTools, { seedKey: SEED_KEY, tools: [toolRow()] })
    await t.mutation(api.catalogue.replaceTools, {
      seedKey: SEED_KEY,
      tools: [toolRow({ name: 'Word Counter v2' })],
    })

    const rows = await t.run(async (ctx) => ctx.db.query('tools').collect())
    expect(rows).toHaveLength(1)
    expect(rows[0].name).toBe('Word Counter v2')
  })

  it('writes the categories it is given', async () => {
    const t = createTest()
    vi.stubEnv('CONVEX_SEED_KEY', SEED_KEY)

    const result = await t.mutation(api.catalogue.replaceCategories, {
      seedKey: SEED_KEY,
      categories: [categoryRow(), categoryRow({ categoryId: 'images', slug: 'images', name: 'Images', accent: 'blue', sortOrder: 2, toolCount: 7 })],
    })

    expect(result).toEqual({ written: 2 })

    const rows = await t.run(async (ctx) => ctx.db.query('categories').collect())
    expect(rows).toHaveLength(2)
  })

  it('removes the tools that are no longer in the registry', async () => {
    const t = createTest()
    vi.stubEnv('CONVEX_SEED_KEY', SEED_KEY)

    await t.mutation(api.catalogue.replaceTools, {
      seedKey: SEED_KEY,
      tools: [
        toolRow(),
        toolRow({ toolId: 'old-tool', slug: 'old-tool', name: 'Old Tool', sortOrder: 1 }),
      ],
    })

    const result = await t.mutation(api.catalogue.pruneTools, {
      seedKey: SEED_KEY,
      keepToolIds: ['word-counter'],
    })

    expect(result).toEqual({ removed: 1, kept: 1 })

    const rows = await t.run(async (ctx) => ctx.db.query('tools').collect())
    expect(rows.map((row) => row.toolId)).toEqual(['word-counter'])
  })

  it('refuses to prune without the seed key', async () => {
    const t = createTest()
    vi.stubEnv('CONVEX_SEED_KEY', SEED_KEY)

    await expect(
      t.mutation(api.catalogue.pruneTools, { seedKey: 'not-the-key', keepToolIds: [] }),
    ).rejects.toThrow(/seed key is not correct/)
  })
})

describe('tools:listTools', () => {
  it('lists the catalogue in sort order', async () => {
    const t = createTest()

    await t.run(async (ctx) => {
      await ctx.db.insert('tools', toolRow({ toolId: 'b', slug: 'b', name: 'B', sortOrder: 1 }))
      await ctx.db.insert('tools', toolRow({ toolId: 'a', slug: 'a', name: 'A', sortOrder: 0 }))
    })

    const rows = await t.query(api.tools.listTools, {})
    expect(rows.map((row) => row.id)).toEqual(['a', 'b'])
  })

  it('returns the registry id as the id', async () => {
    const t = createTest()

    await t.run(async (ctx) => {
      await ctx.db.insert('tools', toolRow())
    })

    const rows = await t.query(api.tools.listTools, {})
    expect(rows[0].id).toBe('word-counter')
    expect(rows[0].slug).toBe('word-counter')
    expect(rows[0].keywords).toEqual(['count', 'words'])
  })

  it('restricts the list to one category', async () => {
    const t = createTest()

    await t.run(async (ctx) => {
      await ctx.db.insert('tools', toolRow())
      await ctx.db.insert('tools', toolRow({ toolId: 'image-resizer', slug: 'image-resizer', name: 'Image Resizer', categoryId: 'images', sortOrder: 1 }))
    })

    const rows = await t.query(api.tools.listTools, { category: 'images' })
    expect(rows.map((row) => row.id)).toEqual(['image-resizer'])
  })

  it('returns only the featured tools when asked', async () => {
    const t = createTest()

    await t.run(async (ctx) => {
      await ctx.db.insert('tools', toolRow())
      await ctx.db.insert('tools', toolRow({ toolId: 'plain-tool', slug: 'plain-tool', name: 'Plain Tool', featured: false, sortOrder: 1 }))
    })

    const rows = await t.query(api.tools.listTools, { featuredOnly: true })
    expect(rows.map((row) => row.id)).toEqual(['word-counter'])
  })

  it('returns an empty list when nothing is published', async () => {
    const t = createTest()

    const rows = await t.query(api.tools.listTools, {})
    expect(rows).toEqual([])
  })
})

describe('categories:listCategories', () => {
  it('returns the categories with their tool counts', async () => {
    const t = createTest()

    await t.run(async (ctx) => {
      await ctx.db.insert('categories', categoryRow())
      await ctx.db.insert('categories', categoryRow({ categoryId: 'images', slug: 'images', name: 'Images', accent: 'blue', sortOrder: 2, toolCount: 7 }))
    })

    const rows = await t.query(api.categories.listCategories, {})
    expect(rows.map((row) => row.id)).toEqual(['text', 'images'])
    expect(rows[0].toolCount).toBe(12)
    expect(rows[1].accent).toBe('blue')
    expect(rows[1].toolCount).toBe(7)
  })

  it('returns an empty list when nothing is published', async () => {
    const t = createTest()

    const rows = await t.query(api.categories.listCategories, {})
    expect(rows).toEqual([])
  })
})
