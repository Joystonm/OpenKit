/**
 * Every tool in the catalogue has to render its own implementation.
 *
 * Most tool components serve several catalogue entries from one file and
 * switch on `tool.id`, falling back to an "unknown tool" empty state for an
 * id they do not know. That fallback is fine as a safety net, but it must
 * never be what a visitor actually sees — a tool that is listed in the
 * catalogue and routed to is a tool that has to work.
 *
 * This suite renders all of them and fails if any of them lands on a
 * fallback, or renders nothing at all.
 */
import { cleanup, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ComponentType } from 'react'
import { TOOLS } from '@/tools/registry'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Text that only ever appears when a component has no implementation.
 *
 * "Unknown tool" is the title every fallback empty state uses. The phrase
 * "not implemented" is deliberately not used: it is also HTTP status 501, and
 * the HTTP status lookup tool correctly lists it.
 */
const FALLBACK_MARKERS = ['unknown tool', 'coming soon', 'under construction']

describe('every catalogue tool renders a real implementation', () => {
  it.each(TOOLS.map((tool) => [tool.id, tool] as const))(
    'renders %s',
    async (_id, tool) => {
      const module = await tool.load()
      const Component = module.default as ComponentType<ToolComponentProps>

      const { container } = render(
        <Component tool={tool} params={new URLSearchParams()} />,
      )

      const output = (container.textContent ?? '').toLowerCase()

      for (const marker of FALLBACK_MARKERS) {
        expect(
          output.includes(marker),
          `"${tool.id}" rendered the fallback "${marker}"`,
        ).toBe(false)
      }

      // A working tool shows something. An empty shell is as broken as a
      // fallback, just less obviously.
      expect(
        (container.textContent ?? '').trim().length,
        `"${tool.id}" rendered nothing`,
      ).toBeGreaterThan(0)

      cleanup()
    },
  )
})
