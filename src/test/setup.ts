import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

/**
 * The Convex function suite runs in the `node` environment, where there is no
 * DOM. Everything below is a jsdom shim and is skipped there.
 */
const hasDom = typeof window !== 'undefined'

afterEach(() => {
  if (hasDom) {
    cleanup()
  }
})

if (hasDom) {
  // jsdom does not implement matchMedia, which the theme hook reads.
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    })
  }

  // jsdom lacks these APIs; the tools that use them polyfill or guard.
  if (!('randomUUID' in crypto)) {
    Object.defineProperty(crypto, 'randomUUID', {
      writable: true,
      value: () =>
        'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = (Math.random() * 16) | 0
          const v = c === 'x' ? r : (r & 0x3) | 0x8
          return v.toString(16)
        }),
    })
  }

  if (!URL.createObjectURL) {
    URL.createObjectURL = vi.fn(() => 'blob:mock')
    URL.revokeObjectURL = vi.fn()
  }

  // jsdom ships no canvas implementation. Left alone it logs a stack trace for
  // every call and then returns null, which is exactly the "this browser has
  // no canvas" path the tools already handle — so the stubs below keep that
  // behaviour and only drop the noise.
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    writable: true,
    value: () => null,
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'toDataURL', {
    writable: true,
    value: () => null,
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    writable: true,
    value: () => {
      // jsdom never calls the callback either; the tools that wait on one
      // surface their own "could not encode" message instead.
    },
  })

  // jsdom has no scrolling, so it logs a stack trace for every call.
  Object.defineProperty(window, 'scrollTo', {
    writable: true,
    value: () => {
      /* nothing to scroll in jsdom */
    },
  })

  // A download link is a navigation a browser would intercept, but jsdom
  // tries to follow it and logs "Not implemented: navigation". Catch the
  // click first and cancel it, the way a real browser does.
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target
      if (target instanceof HTMLAnchorElement && target.hasAttribute('download')) {
        event.preventDefault()
      }
    },
    true,
  )
}
