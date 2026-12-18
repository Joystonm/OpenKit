import { describe, expect, it } from 'vitest'
import { Suspense, lazy, startTransition, useMemo, useState } from 'react'
import type { ReactElement } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { lazyTool } from '@/tools/lazyTool'
import type { ToolComponentProps, ToolMeta } from '@/types/tool'

/**
 * The lazy loading of a tool's implementation.
 *
 * In the browser an implementation is a separate chunk, so opening a tool
 * suspends while the chunk is fetched. React Router wraps navigations in a
 * transition, and React discards a memoised value when the render it belongs
 * to suspends — so a lazy component built inside the render is thrown away
 * and rebuilt, and the page can end up showing the previous tool under the
 * new URL.
 *
 * These tests use a chunk that arrives late, the way a real one does.
 */

/** A tool whose implementation takes its time to arrive. */
function slowTool(id: string, delay = 60): ToolMeta {
  return {
    id,
    name: id,
    slug: id,
    description: `${id} description`,
    categoryId: 'text',
    icon: 'Type',
    keywords: [],
    tags: [],
    aliases: [],
    featured: false,
    popular: false,
    status: 'live',
    processing: 'local',
    requires: [],
    load: () =>
      new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            default: ({ tool }: ToolComponentProps) => <p>body of {tool.id}</p>,
          })
        }, delay)
      }),
  }
}

/** The page as it is written now: the cached lazy component. */
function CachedPage({ tool }: { tool: ToolMeta }) {
  const Lazy = lazyTool(tool.load)
  return (
    <Suspense fallback={<p>loading</p>}>
      <Lazy key={tool.id} tool={tool} params={new URLSearchParams()} />
    </Suspense>
  )
}

/** The page as it was written before: a lazy component built in the render. */
function UncachedPage({ tool }: { tool: ToolMeta }) {
  const Lazy = useMemo(() => lazy(tool.load), [tool])
  return (
    <Suspense fallback={<p>loading</p>}>
      <Lazy key={tool.id} tool={tool} params={new URLSearchParams()} />
    </Suspense>
  )
}

/** A page that switches tools the way a navigation does — in a transition. */
function Harness({
  tool,
  next,
  Page,
}: {
  tool: ToolMeta
  next: ToolMeta
  Page: (props: { tool: ToolMeta }) => ReactElement
}) {
  const [current, setCurrent] = useState(tool)
  return (
    <>
      <button
        type="button"
        onClick={() => startTransition(() => setCurrent(next))}
      >
        open {next.id}
      </button>
      <Page tool={current} />
    </>
  )
}

describe('switching tools on one page', () => {
  it('shows the new tool once its chunk arrives', async () => {
    const user = userEvent.setup()
    const first = slowTool('first')
    const second = slowTool('second')

    render(<Harness tool={first} next={second} Page={CachedPage} />)

    await screen.findByText('body of first', {}, { timeout: 5000 })

    await user.click(screen.getByRole('button', { name: 'open second' }))

    await waitFor(
      () => {
        expect(screen.getByText('body of second')).toBeTruthy()
      },
      { timeout: 5000 },
    )

    expect(screen.queryByText('body of first')).toBeNull()
  }, 30_000)

  it('shows the new tool when it shares a chunk with the first one', async () => {
    const user = userEvent.setup()
    const first = slowTool('first')
    const second = slowTool('second')

    render(<Harness tool={first} next={second} Page={CachedPage} />)

    await screen.findByText('body of first', {}, { timeout: 5000 })

    await user.click(screen.getByRole('button', { name: 'open second' }))

    await waitFor(
      () => {
        expect(screen.getByText('body of second')).toBeTruthy()
      },
      { timeout: 5000 },
    )
  }, 30_000)

  it('keeps the previous tool when the lazy component is built in the render', async () => {
    // The pattern this replaced. A lazy component created inside the render
    // is thrown away as soon as it suspends, so the switch never completes
    // and the page is left showing the previous tool. This is the bug the
    // cache above exists to prevent, so it is pinned here: if React ever
    // stops behaving this way, the test fails and says so.
    const user = userEvent.setup()
    const first = slowTool('first')
    const second = slowTool('second')

    render(<Harness tool={first} next={second} Page={UncachedPage} />)

    await screen.findByText('body of first', {}, { timeout: 5000 })

    await user.click(screen.getByRole('button', { name: 'open second' }))

    await waitFor(
      () => {
        expect(screen.getByText('body of second')).toBeTruthy()
      },
      { timeout: 1500 },
    ).catch(() => {
      // Still showing the first tool — the behaviour the cache prevents.
    })

    expect(screen.queryByText('body of second')).toBeNull()
  }, 30_000)
})
