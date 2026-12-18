import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'
import type { ToolComponentProps, ToolMeta } from '@/types/tool'

/**
 * The lazy components for the tool implementations, keyed by their loader.
 *
 * The identity of a lazy component has to survive a render. Building one
 * inside a component — `useMemo(() => lazy(tool.load), [tool])` — gives every
 * tool a brand new component, and React throws a memoised value away as soon
 * as the render it belongs to suspends. React Router wraps navigations in a
 * transition, so the new tool suspends, the memo is discarded, the retry
 * builds another new component, and the page never finishes switching: the
 * URL moves on but the body keeps the previous tool.
 *
 * A module-level cache keeps the identity stable, so the implementation is
 * fetched at most once and changing tools is an ordinary re-render.
 */
const lazyTools = new Map<
  ToolMeta['load'],
  LazyExoticComponent<ComponentType<ToolComponentProps>>
>()

/**
 * The lazy component for a tool's implementation.
 *
 * The same loader always returns the same component, so a tool page can
 * switch between tools without the implementation being thrown away and
 * fetched again.
 */
export function lazyTool(load: ToolMeta['load']) {
  const cached = lazyTools.get(load)
  if (cached) return cached

  const component = lazy(() =>
    // A chunk that failed to load must not be cached, or the tool would stay
    // broken for the rest of the session however many times it is opened.
    load().catch((error: unknown) => {
      lazyTools.delete(load)
      throw error
    }),
  )

  lazyTools.set(load, component)
  return component
}

/**
 * Fetch a tool's implementation before it is needed.
 *
 * The implementation is a separate chunk, and a navigation that has to wait
 * for it keeps the previous tool on screen while the browser fetches it.
 * Hovering or focusing a card is a clear sign the visitor is about to open
 * it, so the chunk is fetched then and the switch is instant.
 */
export function prefetchTool(tool: ToolMeta) {
  void tool.load().catch(() => {
    // A failed fetch is reported on the tool's own page, if it is opened.
  })
}
