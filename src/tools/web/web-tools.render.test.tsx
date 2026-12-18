import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { webTools } from './index'

describe('web tool rendering', () => {
  it('has 10 entries with unique ids and slugs', () => {
    expect(webTools).toHaveLength(10)
    expect(new Set(webTools.map((tool) => tool.id)).size).toBe(10)
    expect(new Set(webTools.map((tool) => tool.slug)).size).toBe(10)
  })

  it('gives every entry the required fields', () => {
    for (const tool of webTools) {
      expect(tool.categoryId).toBe('web')
      expect(tool.icon).toBeTruthy()
      expect(tool.description.length).toBeGreaterThan(10)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.aliases.length).toBeGreaterThan(0)
      expect(tool.keywords.length).toBeGreaterThan(0)
      expect(tool.tags.length).toBeGreaterThan(0)
      expect(typeof tool.load).toBe('function')
    }
  })

  it.each(webTools.map((tool) => [tool.id, tool] as const))(
    'renders %s without crashing',
    async (_id, tool) => {
      const module = await tool.load()
      const Component = module.default
      const { container } = render(<Component tool={tool} />)
      expect(container.textContent).toBeTruthy()
      expect(container.textContent?.length).toBeGreaterThan(20)
    },
  )

  it('labels every form control', async () => {
    for (const tool of webTools) {
      const module = await tool.load()
      const Component = module.default
      const { container, unmount } = render(<Component tool={tool} />)
      const controls = container.querySelectorAll('input, textarea, select')
      for (const control of Array.from(controls)) {
        const id = control.getAttribute('id')
        const hasLabel = id ? container.querySelector(`label[for="${id}"]`) !== null : false
        const hasAriaLabel =
          control.getAttribute('aria-label') !== null || control.getAttribute('aria-labelledby') !== null
        expect(hasLabel || hasAriaLabel, `${tool.id}: unlabelled control`).toBe(true)
      }
      unmount()
    }
  })

  it('exposes the tool name for screen readers', async () => {
    const tool = webTools.find((entry) => entry.id === 'url-analyzer')
    expect(tool).toBeDefined()
    if (!tool) return
    const module = await tool.load()
    render(<module.default tool={tool} />)
    expect(screen.getAllByText(/URL/i).length).toBeGreaterThan(0)
  })

  const outputOf = async (id: string) => {
    const tool = webTools.find((entry) => entry.id === id)
    expect(tool, `no tool "${id}"`).toBeDefined()
    if (!tool) return ''
    const module = await tool.load()
    const { container } = render(<module.default tool={tool} />)
    const output = container.querySelector('pre.output-area')
    return output?.textContent ?? ''
  }

  it('generates a real sitemap.xml', async () => {
    const text = await outputOf('sitemap-generator')
    expect(text).toContain('<?xml version="1.0" encoding="UTF-8"?>')
    expect(text).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    expect(text).toContain('<loc>https://example.com/blog/launch-post</loc>')
    expect(text).toContain('<changefreq>weekly</changefreq>')
  })

  it('generates real Open Graph tags', async () => {
    const text = await outputOf('og-preview-generator')
    expect(text).toContain('<meta property="og:title"')
    expect(text).toContain('<meta property="og:image"')
    expect(text).toContain('<meta name="twitter:card"')
  })

  it('generates a real font stack', async () => {
    const text = await outputOf('web-font-generator')
    expect(text).toContain('--font-primary:')
    expect(text).toContain('font-family:')
  })

  it('produces a real url breakdown', async () => {
    const text = await outputOf('url-analyzer')
    expect(text).toContain('Scheme:')
    expect(text).toContain('example.com')
    expect(text).toContain('Query parameters:')
  })
})
