import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { imageTools } from './index'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('image tools smoke test', () => {
  it('renders every tool without crashing and without console errors', async () => {
    for (const tool of imageTools) {
      const errors: unknown[][] = []
      const spy = vi.spyOn(console, 'error').mockImplementation((...args) => {
        // jsdom has no canvas implementation; it logs a "Not implemented"
        // notice for every getContext call. The code handles that itself.
        if (String(args[0]).includes('Not implemented:')) return
        errors.push(args)
      })

      const module = await tool.load()
      const Component = module.default
      const view = render(<Component tool={tool} params={new URLSearchParams()} />)

      expect(view.container.firstChild, `nothing rendered for ${tool.id}`).toBeTruthy()
      expect(
        errors,
        `console errors while rendering ${tool.id}: ${errors.map((e) => String(e[0])).join(' | ')}`,
      ).toHaveLength(0)

      view.unmount()
      spy.mockRestore()
    }
  }, 30000)

  it('gives every tool a usable input and at least one control', async () => {
    for (const tool of imageTools) {
      const module = await tool.load()
      const Component = module.default
      const view = render(<Component tool={tool} params={new URLSearchParams()} />)

      const fileInputs = view.container.querySelectorAll('input[type="file"]')
      const textareas = view.container.querySelectorAll('textarea')
      const buttons = view.container.querySelectorAll('button')

      expect(
        fileInputs.length + textareas.length,
        `no file drop or text input for ${tool.id}`,
      ).toBeGreaterThan(0)
      expect(buttons.length, `no buttons for ${tool.id}`).toBeGreaterThan(0)

      view.unmount()
    }
  }, 30000)

  it('renders a panel heading for the input and output of every tool', async () => {
    for (const tool of imageTools) {
      const module = await tool.load()
      const Component = module.default
      const view = render(<Component tool={tool} params={new URLSearchParams()} />)

      const headings = Array.from(view.container.querySelectorAll('h2, h3')).map((node) =>
        node.textContent?.trim(),
      )
      expect(headings.length, `no panel headings for ${tool.id}`).toBeGreaterThanOrEqual(2)

      view.unmount()
    }
  }, 30000)
})
