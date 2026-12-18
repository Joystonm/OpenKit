import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchCatalog, localCatalog, toCatalogTool } from './catalog'
import { CATEGORIES } from '@/data/categories'
import { LIVE_TOOLS, TOOLS_BY_SLUG } from '@/tools/registry'

const DEPLOYMENT = 'https://openkit-test.convex.cloud'

/** A Convex query answer in the shape the catalogue client expects. */
function success<T>(value: T) {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ status: 'success', value }),
  } as unknown as Response
}

describe('toCatalogTool', () => {
  it('maps every registry field onto the catalogue shape', () => {
    const tool = TOOLS_BY_SLUG['word-counter']
    expect(tool).toBeDefined()

    const row = toCatalogTool(tool, 3)

    expect(row.id).toBe(tool.id)
    expect(row.slug).toBe(tool.slug)
    expect(row.categoryId).toBe(tool.categoryId)
    expect(row.keywords).toEqual(tool.keywords)
    expect(row.tags).toEqual(tool.tags)
    expect(row.aliases).toEqual(tool.aliases)
    expect(row.featured).toBe(tool.featured)
    expect(row.popular).toBe(tool.popular)
    expect(row.status).toBe(tool.status)
    expect(row.processing).toBe(tool.processing)
    expect(row.sortOrder).toBe(3)
  })
})

describe('localCatalog', () => {
  it('is built from the live registry', () => {
    const catalog = localCatalog()

    expect(catalog.source).toBe('local')
    expect(catalog.tools.length).toBe(LIVE_TOOLS.length)
    expect(catalog.tools.every((tool) => tool.status === 'live')).toBe(true)
  })

  it('lists every category with a real tool count', () => {
    const catalog = localCatalog()

    expect(catalog.categories.length).toBe(CATEGORIES.length)

    for (const category of catalog.categories) {
      const expected = LIVE_TOOLS.filter((tool) => tool.categoryId === category.id).length
      expect(category.toolCount, `category "${category.id}"`).toBe(expected)
    }
  })

  it('produces a total that matches the sum of the per-category counts', () => {
    const catalog = localCatalog()
    const summed = catalog.categories.reduce((total, category) => total + category.toolCount, 0)
    expect(summed).toBe(catalog.tools.length)
  })
})

describe('fetchCatalog', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('reads the catalogue from the Convex deployment', async () => {
    vi.stubEnv('VITE_CONVEX_URL', DEPLOYMENT)

    const tools = [
      {
        id: 'word-counter',
        name: 'Word Counter',
        slug: 'word-counter',
        description: 'Count words.',
        categoryId: 'text',
        keywords: ['count'],
        tags: ['text'],
        aliases: [],
        featured: true,
        popular: false,
        status: 'live',
        processing: 'local',
        icon: 'Type',
        sortOrder: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ]
    const categories = [
      {
        id: 'text',
        name: 'Text & Writing',
        slug: 'text-writing',
        description: 'Text tools.',
        icon: 'Type',
        accent: 'blue',
        sortOrder: 1,
        toolCount: 1,
      },
    ]

    const calls: { url: string; body: { path: string; args: Record<string, unknown> } }[] = []

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({
          url,
          body: JSON.parse(String(init.body)),
        })
        return calls.length === 1 ? success(tools) : success(categories)
      }),
    )

    const catalog = await fetchCatalog()

    expect(catalog.source).toBe('convex')
    expect(catalog.tools).toHaveLength(1)
    expect(catalog.tools[0].slug).toBe('word-counter')
    expect(catalog.categories[0].accent).toBe('blue')
    expect(catalog.categories[0].toolCount).toBe(1)

    // Both calls go to the documented Convex HTTP endpoint.
    expect(calls[0].url).toBe(`${DEPLOYMENT}/api/query`)
    expect(calls[1].url).toBe(`${DEPLOYMENT}/api/query`)
    expect(calls.map((call) => call.body.path).sort()).toEqual([
      'categories:listCategories',
      'tools:listTools',
    ])
  })

  it('falls back to the bundled registry when no deployment is configured', async () => {
    vi.stubEnv('VITE_CONVEX_URL', '')

    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const catalog = await fetchCatalog()

    expect(catalog.source).toBe('local')
    expect(catalog.tools.length).toBe(LIVE_TOOLS.length)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('falls back to the bundled registry when the deployment is unreachable', async () => {
    vi.stubEnv('VITE_CONVEX_URL', DEPLOYMENT)

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline')
      }),
    )

    const catalog = await fetchCatalog()

    expect(catalog.source).toBe('local')
    expect(catalog.tools.length).toBe(LIVE_TOOLS.length)
  })

  it('falls back to the bundled registry when the deployment reports an error', async () => {
    vi.stubEnv('VITE_CONVEX_URL', DEPLOYMENT)

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          ({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({ status: 'error', errorMessage: 'Function not found' }),
          }) as unknown as Response,
      ),
    )

    const catalog = await fetchCatalog()

    expect(catalog.source).toBe('local')
  })

  it('keeps only the statuses and accents it knows about', async () => {
    vi.stubEnv('VITE_CONVEX_URL', DEPLOYMENT)

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        success([
          {
            id: 'odd-tool',
            name: 'Odd Tool',
            slug: 'odd-tool',
            description: 'A tool.',
            categoryId: 'text',
            keywords: [],
            tags: [],
            aliases: [],
            featured: false,
            popular: false,
            status: 'invented-status',
            processing: 'quantum',
            icon: 'Wrench',
            sortOrder: 0,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ]),
      ),
    )

    const catalog = await fetchCatalog()

    expect(catalog.tools[0].status).toBe('live')
    expect(catalog.tools[0].processing).toBe('local')
    expect(catalog.categories[0].accent).toBe('yellow')
  })
})
