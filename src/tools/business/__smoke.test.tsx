import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { businessTools } from './index'

const params = new URLSearchParams()

const SAMPLE = 'Acme Studio https://example.com/page 12.5 2024-01-15 sample text for parsing'

describe('business tools', () => {
  it('registers 13 tools', () => {
    expect(businessTools.length).toBe(13)
  })

  for (const entry of businessTools) {
    it(`${entry.id} renders, accepts input and survives button clicks`, async () => {
      const mod = await entry.load()
      const Component = mod.default
      window.print = vi.fn()

      const { container, unmount } = render(<Component tool={entry} params={params} />)

      expect(container).toBeTruthy()

      // Fill every text control with a realistic value.
      const controls = Array.from(
        container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
          'input:not([type=file]):not([type=radio]):not([type=checkbox]), textarea, select',
        ),
      )
      for (const control of controls) {
        if (control instanceof HTMLSelectElement) {
          const option = Array.from(control.options).find((o) => o.value !== '')
          if (option) fireEvent.change(control, { target: { value: option.value } })
          continue
        }
        fireEvent.change(control, { target: { value: SAMPLE } })
      }

      // Tick every checkbox and radio so every code path is reached.
      for (const box of Array.from(container.querySelectorAll<HTMLInputElement>('input[type=checkbox]'))) {
        if (!box.checked) fireEvent.click(box)
      }
      for (const radio of Array.from(container.querySelectorAll<HTMLInputElement>('input[type=radio]'))) {
        if (!radio.checked) fireEvent.click(radio)
      }

      // Click every button — downloads and prints must not throw.
      for (const button of Array.from(container.querySelectorAll<HTMLButtonElement>('button'))) {
        fireEvent.click(button)
      }

      expect(container).toBeTruthy()
      unmount()
    })
  }
})
