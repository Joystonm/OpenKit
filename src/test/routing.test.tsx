import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/App'
import { LIVE_TOOLS, TOOLS_BY_SLUG } from '@/tools/registry'
import { CATEGORIES } from '@/data/categories'

/**
 * Route and link checks.
 *
 * The catalogue is large, so this suite walks the site's *own* navigation
 * rather than every tool page: the tool implementations are covered by
 * `allToolsRender.test.tsx`, and this file proves that the paths a visitor can
 * actually click all lead somewhere real.
 */

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

/** Every route the app declares. */
const STATIC_ROUTES = [
  '/',
  '/tools',
  '/categories',
  '/favorites',
  '/recent',
  '/about',
  '/privacy',
  '/contact',
]

/** Collect the hrefs of every link on the page. */
function linkPaths(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('a[href]'))
    .map((anchor) => anchor.getAttribute('href') ?? '')
    .filter((href) => href.startsWith('/'))
}

describe('site routes', () => {
  it('renders every top-level page', async () => {
    for (const path of STATIC_ROUTES) {
      const view = renderAt(path)
      // The pages are lazy, so wait for the route to resolve.
      await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })
      expect(view.container.querySelector('h1'), `no heading on ${path}`).not.toBeNull()
      view.unmount()
    }
  }, 60_000)

  it('renders a tool page for a known slug', async () => {
    renderAt('/tools/json-formatter')
    const heading = await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })
    expect(heading.textContent).toContain('JSON Formatter')
  })

  it('renders a tool page for every tool added in the last batch', async () => {
    const added = [
      'meme-generator',
      'youtube-thumbnail-maker',
      'sprite-sheet-maker',
      'social-post-maker',
      'infographic-maker',
      'epub-maker',
      'epub-extractor',
      'resume-builder',
    ]

    for (const slug of added) {
      const tool = TOOLS_BY_SLUG[slug]
      expect(tool, `no tool with the slug "${slug}"`).toBeDefined()

      const view = renderAt(`/tools/${slug}`)
      const heading = await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })
      expect(heading.textContent).toContain(tool.name)
      view.unmount()
    }
  }, 60_000)

  it('shows the not-found page for an unknown tool slug', async () => {
    renderAt('/tools/this-tool-does-not-exist')
    const heading = await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })
    expect(heading.textContent).toContain('Nothing here')
  })

  it('renders a category page for every category', async () => {
    for (const category of CATEGORIES) {
      const view = renderAt(`/categories/${category.slug}`)
      const heading = await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })
      expect(heading.textContent).toContain(category.name)
      view.unmount()
    }
  }, 60_000)
})

describe('internal links', () => {
  it('only links to routes that exist', async () => {
    const view = renderAt('/')
    await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })

    const paths = linkPaths(view.container)
    expect(paths.length).toBeGreaterThan(0)

    for (const path of paths) {
      const clean = path.split('#')[0].split('?')[0]
      if (clean === '/' || clean === '') continue

      const toolMatch = /^\/tools\/([^/]+)$/.exec(clean)
      const categoryMatch = /^\/categories\/([^/]+)$/.exec(clean)

      if (toolMatch) {
        expect(
          TOOLS_BY_SLUG[toolMatch[1]],
          `link to unknown tool "${clean}"`,
        ).toBeDefined()
        continue
      }

      if (categoryMatch) {
        const slug = categoryMatch[1]
        expect(
          CATEGORIES.some((category) => category.slug === slug),
          `link to unknown category "${clean}"`,
        ).toBe(true)
        continue
      }

      expect(STATIC_ROUTES, `link to unknown route "${clean}"`).toContain(clean)
    }
  })

  it('links to a tool page for every tool card on the homepage', async () => {
    const view = renderAt('/')
    await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })

    const toolLinks = linkPaths(view.container).filter((path) => path.startsWith('/tools/'))
    expect(toolLinks.length).toBeGreaterThan(0)

    for (const path of toolLinks) {
      const slug = path.replace('/tools/', '')
      expect(TOOLS_BY_SLUG[slug], `link to unknown tool "${path}"`).toBeDefined()
    }
  })

  it('links only to live tools from the all-tools page', async () => {
    const view = renderAt('/tools')
    await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })

    const live = new Set(LIVE_TOOLS.map((tool) => tool.slug))
    const toolLinks = linkPaths(view.container).filter((path) => path.startsWith('/tools/'))

    for (const path of toolLinks) {
      const slug = path.replace('/tools/', '')
      expect(live.has(slug), `all-tools page links to a non-live tool "${path}"`).toBe(true)
    }
  })
})
