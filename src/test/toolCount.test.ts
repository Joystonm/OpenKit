// @vitest-environment node
/**
 * Guards the tool count that the site publishes.
 *
 * The number appears in the title, the Open Graph tags, the JSON-LD block and
 * the copy on the homepage. A stale figure is a small lie that a crawler sees
 * before the app ever loads, so it is checked against the registry here.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { LIVE_TOOLS, TOOL_COUNT } from '@/tools/registry'

const root = process.cwd()

describe('the published tool count', () => {
  it('matches the number of live tools in the registry', () => {
    expect(TOOL_COUNT).toBe(LIVE_TOOLS.length)
    expect(TOOL_COUNT).toBeGreaterThan(500)
  })

  it('matches the generated catalogue seed', async () => {
    const seed = JSON.parse(
      await readFile(path.join(root, 'convex/_seed/catalogue.json'), 'utf8'),
    ) as { toolCount: number; tools: unknown[] }

    expect(seed.toolCount).toBe(TOOL_COUNT)
    expect(seed.tools).toHaveLength(TOOL_COUNT)
  })

  it('is filled into the static HTML shell rather than left as a placeholder', async () => {
    const html = await readFile(path.join(root, 'index.html'), 'utf8')

    // The build substitutes the placeholder with the real number, so the
    // source file must still carry the token rather than a frozen figure.
    expect(html).toContain('%TOOL_COUNT%')
    expect(html).not.toContain('500+')
  })
})
