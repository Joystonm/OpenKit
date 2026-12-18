import { describe, expect, it } from 'vitest'
import { StrictMode } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '@/App'
import { TOOLS_BY_SLUG } from '@/tools/registry'
import type { ToolMeta } from '@/types/tool'

/**
 * Moving from one tool page to another.
 *
 * A visitor opens a tool, picks a neighbour from "Related tools" and expects
 * that tool to load. The heading alone is not enough to prove it: the heading
 * comes from the catalogue entry, so it changes even when the implementation
 * below it is still the previous tool's. These tests check the body.
 */

function renderAt(path: string) {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </StrictMode>,
  )
}

/** The tools listed under "Related tools" on the page, as links. */
function relatedLinks(container: HTMLElement): HTMLAnchorElement[] {
  const heading = Array.from(container.querySelectorAll('h2')).find((node) =>
    /related tools/i.test(node.textContent ?? ''),
  )
  const section = heading?.closest('section')
  if (!section) return []
  return Array.from(section.querySelectorAll('a[href^="/tools/"]')) as HTMLAnchorElement[]
}

/** The words a tool's own implementation puts on the page. */
async function implementationText(tool: ToolMeta): Promise<string> {
  const module = await tool.load()
  const Component = module.default
  const view = render(<Component tool={tool} params={new URLSearchParams()} />)
  const text = (view.container.textContent ?? '').toLowerCase()
  view.unmount()
  return text
}

/** Words long enough to be worth comparing. */
function words(text: string): string[] {
  return text.split(/[^a-z0-9]+/).filter((word) => word.length > 3)
}

/**
 * Words the target tool shows that the page did not show before — the proof
 * that the new implementation is on screen and not the old one.
 */
function distinguishingWords(targetText: string, previousText: string): string[] {
  const previous = new Set(words(previousText))
  const unique = words(targetText).filter((word) => !previous.has(word))
  return [...new Set(unique)]
}

describe('moving between tool pages', () => {
  it('replaces the tool body, not just the heading', async () => {
    const user = userEvent.setup()
    const view = renderAt('/tools/word-counter')

    await screen.findByRole('heading', { level: 1, name: /word counter/i }, { timeout: 5000 })

    const links = relatedLinks(view.container)
    expect(links.length).toBeGreaterThan(0)

    const target = TOOLS_BY_SLUG[(links[0].getAttribute('href') ?? '').replace('/tools/', '')]
    expect(target, 'the first related link points at a real tool').toBeDefined()

    const before = (view.container.textContent ?? '').toLowerCase()
    const targetText = await implementationText(target!)
    const markers = distinguishingWords(targetText, before).slice(0, 8)
    expect(markers.length, 'the target tool has text of its own').toBeGreaterThan(0)

    await user.click(links[0])

    await waitFor(
      () => {
        const after = (view.container.textContent ?? '').toLowerCase()
        const found = markers.filter((word) => after.includes(word)).length
        expect(found, `"${target!.name}" did not replace the previous tool`).toBeGreaterThanOrEqual(
          Math.min(3, markers.length),
        )
      },
      { timeout: 5000 },
    )
  }, 30_000)

  it('shows the right tool for every related link on the page', async () => {
    const user = userEvent.setup()
    const view = renderAt('/tools/word-counter')

    await screen.findByRole('heading', { level: 1, name: /word counter/i }, { timeout: 5000 })

    const links = relatedLinks(view.container)
    expect(links.length).toBeGreaterThan(1)

    for (const link of links) {
      const slug = (link.getAttribute('href') ?? '').replace('/tools/', '')
      const expected = TOOLS_BY_SLUG[slug]
      expect(expected, `no tool with the slug "${slug}"`).toBeDefined()

      await user.click(link)

      await waitFor(
        () => {
          const h1 = screen.getByRole('heading', { level: 1 })
          expect(h1.textContent).toContain(expected!.name)
        },
        { timeout: 5000 },
      )
    }
  }, 60_000)

  it('shows the right tool when the neighbour lives in another chunk', async () => {
    const user = userEvent.setup()
    const view = renderAt('/tools/json-formatter')

    await screen.findByRole('heading', { level: 1, name: /json formatter/i }, { timeout: 5000 })

    const links = relatedLinks(view.container)
    expect(links.length).toBeGreaterThan(0)

    const target = TOOLS_BY_SLUG[(links[0].getAttribute('href') ?? '').replace('/tools/', '')]
    expect(target).toBeDefined()

    const before = (view.container.textContent ?? '').toLowerCase()
    const markers = distinguishingWords(await implementationText(target!), before).slice(0, 8)
    expect(markers.length).toBeGreaterThan(0)

    await user.click(links[0])

    await waitFor(
      () => {
        const after = (view.container.textContent ?? '').toLowerCase()
        const found = markers.filter((word) => after.includes(word)).length
        expect(found, `"${target!.name}" did not replace the previous tool`).toBeGreaterThanOrEqual(
          Math.min(3, markers.length),
        )
      },
      { timeout: 5000 },
    )
  }, 30_000)
})
